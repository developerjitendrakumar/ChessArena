import { useState, useEffect, useRef, useCallback } from 'react';
import { useAppStore } from '../store';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Loader2, Bot, StepForward, Activity, Save, Gauge } from 'lucide-react';
import { toast } from 'sonner';
import {
  findBestMoveLocal,
  normalizeMoveForFen,
  type EngineMoveResult,
} from '../utils/localChessEngine';

const ADMIN_EMAILS = new Set([
  'priyanshushaurya0@gmail.com',
  'jitendramth@gmail.com',
]);

function getStrengthLabel(depth: number): string {
  if (depth <= 4) return 'Beginner';
  if (depth <= 10) return 'Intermediate';
  if (depth <= 15) return 'Advanced';
  return 'Grandmaster';
}

function getSpeedLabel(seconds: number): string {
  if (seconds <= 0.3) return 'Instant';
  if (seconds <= 0.9) return 'Blitz';
  if (seconds <= 2.0) return 'Natural';
  return 'Human-Like';
}

function computeDelayMs(speedSeconds: number): number {
  const baseMs = Math.round(speedSeconds * 1000);
  if (speedSeconds <= 0.5) return Math.max(120, baseMs);
  // Subtle ±20% natural cadence variance at slower speeds
  const jitter = (Math.random() * 0.4 - 0.2) * baseMs;
  return Math.max(250, Math.round(baseMs + jitter));
}

function formatEvaluation(evalScore: number | null, mateIn: number | null): string {
  if (mateIn !== null) {
    return mateIn > 0 ? `M+${mateIn}` : `M${mateIn}`;
  }
  if (evalScore === null) return '0.00';
  return `${evalScore > 0 ? '+' : ''}${evalScore.toFixed(2)}`;
}

export function AutoPlayAdmin() {
  const { user, chess, gameState, playerColor, makeMove, timeControl } = useAppStore();

  const [autoPlayEnabled, setAutoPlayEnabled] = useState(false);
  const [depth, setDepth] = useState(12);
  const [speedSeconds, setSpeedSeconds] = useState(1.0);
  const [thinking, setThinking] = useState(false);
  const [evalScore, setEvalScore] = useState<number | null>(null);
  const [mateIn, setMateIn] = useState<number | null>(null);
  const [bestLine, setBestLine] = useState<string>('');
  const [engineSource, setEngineSource] = useState<string>('Stockfish 19 API');
  const [lastMoveText, setLastMoveText] = useState<string>('');

  const autoPlayRef = useRef(autoPlayEnabled);
  const depthRef = useRef(depth);
  const thinkingRef = useRef(thinking);
  const abortControllerRef = useRef<AbortController | null>(null);
  const scheduledTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    autoPlayRef.current = autoPlayEnabled;
  }, [autoPlayEnabled]);

  useEffect(() => {
    depthRef.current = depth;
  }, [depth]);

  useEffect(() => {
    thinkingRef.current = thinking;
  }, [thinking]);

  const cancelPending = useCallback(() => {
    if (scheduledTimerRef.current) {
      clearTimeout(scheduledTimerRef.current);
      scheduledTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  // Clean up timers and in-flight requests on unmount or when match ends
  useEffect(() => {
    if (gameState !== 'playing') {
      cancelPending();
      setThinking(false);
    }
    return () => {
      cancelPending();
    };
  }, [gameState, cancelPending]);

  const fetchEngineMove = useCallback(
    async (fen: string, targetDepth: number, signal: AbortSignal): Promise<EngineMoveResult | null> => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        const currentUser = auth.currentUser;
        if (currentUser) {
          try {
            const idToken = await currentUser.getIdToken();
            if (idToken) {
              headers.Authorization = `Bearer ${idToken}`;
            }
          } catch {
            // Proceed to fallback if token retrieval fails
          }
        }

        const res = await fetch('/api/chess/best-move', {
          method: 'POST',
          headers,
          body: JSON.stringify({ fen, depth: targetDepth }),
          signal,
        });

        if (res.ok) {
          const data = await res.json();
          const normalized = normalizeMoveForFen(fen, {
            from: data.from,
            to: data.to,
            promotion: data.promotion,
            move: data.move,
            san: data.san,
          });
          if (normalized) {
            return {
              ...normalized,
              evalScore: typeof data.evalScore === 'number' ? data.evalScore : null,
              mate: typeof data.mate === 'number' ? data.mate : null,
              continuation: Array.isArray(data.continuation) ? data.continuation : [normalized.san],
              depth: typeof data.depth === 'number' ? data.depth : targetDepth,
              engineSource: typeof data.engineSource === 'string' ? data.engineSource : 'Stockfish 19 API',
              text: typeof data.text === 'string' ? data.text : `Played ${normalized.san}`,
            };
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || signal.aborted) {
          return null;
        }
        console.warn('[AutoPlayAdmin] Backend engine unavailable, switching to local engine:', err?.message || err);
      }

      if (signal.aborted) return null;
      return findBestMoveLocal(fen, targetDepth, 320);
    },
    []
  );

  const executeMoveForPosition = useCallback(
    async (snapshotFen: string, requireAutoPlayActive: boolean) => {
      if (thinkingRef.current) return;

      // Cancel any stale in-flight request before starting a new one
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setThinking(true);
      thinkingRef.current = true;

      try {
        const result = await fetchEngineMove(snapshotFen, depthRef.current, controller.signal);

        if (controller.signal.aborted || !result) {
          return;
        }

        // Verify live board state hasn't moved on while engine was calculating
        const liveState = useAppStore.getState();
        if (
          liveState.gameState !== 'playing' ||
          !liveState.chess ||
          liveState.chess.isGameOver() ||
          liveState.chess.fen() !== snapshotFen
        ) {
          return;
        }

        if (requireAutoPlayActive && !autoPlayRef.current) {
          return;
        }

        setEvalScore(result.evalScore);
        setMateIn(result.mate);
        setBestLine(result.continuation.join(' '));
        setEngineSource(result.engineSource);
        setLastMoveText(result.text || `Played ${result.san}`);

        makeMove({
          from: result.from,
          to: result.to,
          ...(result.promotion ? { promotion: result.promotion } : {}),
        });
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error('[AutoPlayAdmin] Move execution error:', err);
          toast.error('Auto-Play could not compute a move');
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setThinking(false);
        thinkingRef.current = false;
      }
    },
    [fetchEngineMove, makeMove]
  );

  const currentFen = chess?.fen() || null;

  // Automatically schedule moves when Auto-Play is active and it is the admin's turn
  useEffect(() => {
    cancelPending();

    if (!autoPlayEnabled || !chess || !currentFen || gameState !== 'playing') {
      return;
    }

    if (chess.isGameOver()) {
      return;
    }

    const isOurTurn =
      timeControl === 'local-pass' ||
      !playerColor ||
      chess.turn() === playerColor;

    if (!isOurTurn) {
      return;
    }

    const delayMs = computeDelayMs(speedSeconds);
    scheduledTimerRef.current = setTimeout(() => {
      scheduledTimerRef.current = null;
      executeMoveForPosition(currentFen, true);
    }, delayMs);

    return () => {
      if (scheduledTimerRef.current) {
        clearTimeout(scheduledTimerRef.current);
        scheduledTimerRef.current = null;
      }
    };
  }, [
    currentFen,
    gameState,
    autoPlayEnabled,
    playerColor,
    timeControl,
    speedSeconds,
    chess,
    cancelPending,
    executeMoveForPosition,
  ]);

  const handleToggleAutoPlay = (checked: boolean) => {
    setAutoPlayEnabled(checked);
    autoPlayRef.current = checked;
    if (!checked) {
      cancelPending();
      setThinking(false);
      thinkingRef.current = false;
    }
  };

  const handleForceStep = () => {
    if (!chess || chess.isGameOver() || gameState !== 'playing' || thinkingRef.current) return;
    cancelPending();
    executeMoveForPosition(chess.fen(), false);
  };

  const handleDownloadPGN = () => {
    if (!chess) return;
    const pgn = chess.pgn();
    const blob = new Blob([pgn], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chessarena-admin-${Date.now()}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isAuthorizedAdmin = Boolean(
    user?.isAdmin || (user?.email && ADMIN_EMAILS.has(user.email.toLowerCase()))
  );

  if (!isAuthorizedAdmin) return null;

  const isPlayable = Boolean(chess && gameState === 'playing' && !chess.isGameOver());
  const evalDisplay = formatEvaluation(evalScore, mateIn);
  const evalPositive = mateIn !== null ? mateIn > 0 : (evalScore ?? 0) > 0;
  const evalNegative = mateIn !== null ? mateIn < 0 : (evalScore ?? 0) < 0;

  return (
    <Card className="mt-4 border-amber-500/40 bg-card shadow-sm">
      <CardHeader className="py-3 px-4 border-b border-border">
        <CardTitle className="text-sm font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 whitespace-nowrap">
            <Bot className="w-4 h-4 shrink-0" />
            <span>Admin Auto-Play</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-normal text-muted-foreground truncate">
            <span className="truncate">{engineSource}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap">Depth {depth}</span>
          </div>
        </CardTitle>
      </CardHeader>

      <CardContent className="p-4 space-y-4">
        {/* Primary Action Row */}
        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <Switch
              checked={autoPlayEnabled}
              onCheckedChange={handleToggleAutoPlay}
              disabled={!isPlayable && !autoPlayEnabled}
              className="data-checked:bg-amber-500"
            />
            <span className="text-sm font-semibold text-foreground whitespace-nowrap">
              {thinking
                ? 'Calculating move...'
                : autoPlayEnabled
                  ? 'Auto-Play Active'
                  : 'Auto-Play Paused'}
            </span>
          </label>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleForceStep}
              disabled={!isPlayable || thinking}
              className="gap-1.5 whitespace-nowrap"
              title="Play single best move"
            >
              {thinking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <StepForward className="w-3.5 h-3.5" />
              )}
              <span>Step</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadPGN}
              disabled={!chess}
              className="gap-1.5 whitespace-nowrap"
              title="Download game PGN"
            >
              <Save className="w-3.5 h-3.5" />
              <span>PGN</span>
            </Button>
          </div>
        </div>

        {/* Strength & Speed Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Strength · {getStrengthLabel(depth)}</span>
              <span className="font-mono tabular-nums text-foreground font-medium">
                D{depth}
              </span>
            </div>
            <Slider
              value={[depth]}
              onValueChange={(val) => {
                const next = Array.isArray(val) ? val[0] : val;
                if (typeof next === 'number') setDepth(next);
              }}
              min={1}
              max={18}
              step={1}
              className="[&_[data-slot=slider-range]]:bg-amber-500 [&_[data-slot=slider-thumb]]:border-amber-500"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Gauge className="w-3 h-3" />
                <span>Speed · {getSpeedLabel(speedSeconds)}</span>
              </span>
              <span className="font-mono tabular-nums text-foreground font-medium">
                {speedSeconds.toFixed(2)}s
              </span>
            </div>
            <Slider
              value={[speedSeconds]}
              onValueChange={(val) => {
                const next = Array.isArray(val) ? val[0] : val;
                if (typeof next === 'number') setSpeedSeconds(Number(next.toFixed(2)));
              }}
              min={0.15}
              max={4.0}
              step={0.05}
              className="[&_[data-slot=slider-range]]:bg-amber-500 [&_[data-slot=slider-thumb]]:border-amber-500"
            />
          </div>
        </div>

        {/* Engine Analysis Summary */}
        {(evalScore !== null || mateIn !== null || bestLine) && (
          <div className="pt-3 border-t border-border text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                <Activity className="w-3.5 h-3.5 text-amber-500" />
                <span>Evaluation</span>
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  evalPositive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : evalNegative
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-foreground'
                }`}
              >
                {evalDisplay}
              </span>
            </div>

            {lastMoveText && (
              <div className="text-foreground/90 font-medium truncate" title={lastMoveText}>
                {lastMoveText}
              </div>
            )}

            {bestLine && (
              <div className="text-muted-foreground font-mono truncate" title={bestLine}>
                <span className="font-sans font-medium text-foreground/70">Line: </span>
                {bestLine}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
