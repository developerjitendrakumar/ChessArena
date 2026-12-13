import { useState, useEffect, useMemo, useCallback } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Flame,
  Lightbulb,
  RotateCcw,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Eye,
  Layers,
  Award,
  Calendar,
} from 'lucide-react';
import {
  TACTICAL_PUZZLES,
  getDailyPuzzle,
  type PuzzleMotif,
  type TacticalPuzzle,
} from '@/utils/puzzlesData';
import { resolveBoardTheme } from '@/utils/boardThemes';
import { playSound } from '@/utils/audio';
import { useAppStore } from '@/store';
import { Chess3DView } from '@/components/Chess3DView';
import { EvalBar } from '@/components/EvalBar';
import { toast } from 'sonner';

const STORAGE_KEY = 'chessarena-puzzles-v1';

interface PuzzleProgress {
  rating: number;
  streak: number;
  bestStreak: number;
  solvedIds: string[];
  dailyCompletedDate: string | null;
}

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function loadProgress(): PuzzleProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        rating: typeof parsed.rating === 'number' ? parsed.rating : 1200,
        streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
        bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
        solvedIds: Array.isArray(parsed.solvedIds) ? parsed.solvedIds : [],
        dailyCompletedDate: typeof parsed.dailyCompletedDate === 'string' ? parsed.dailyCompletedDate : null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    rating: 1200,
    streak: 0,
    bestStreak: 0,
    solvedIds: [],
    dailyCompletedDate: null,
  };
}

const MOTIF_FILTERS: ('All' | PuzzleMotif)[] = [
  'All',
  'Mate in 1',
  'Mate in 2',
  'Fork',
  'Pin & Skewer',
  'Sacrifice',
  'Endgame',
];

export function Puzzles() {
  const { boardStyle, board3D, setCustomization } = useAppStore();
  const dailyPuzzle = useMemo(() => getDailyPuzzle(), []);
  const todayKey = useMemo(() => getTodayKey(), []);

  const [progress, setProgress] = useState<PuzzleProgress>(() => loadProgress());
  const [motifFilter, setMotifFilter] = useState<'All' | PuzzleMotif>('All');
  const [activePuzzle, setActivePuzzle] = useState<TacticalPuzzle>(dailyPuzzle);
  const [chess, setChess] = useState<Chess>(() => new Chess(dailyPuzzle.fen));
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [status, setStatus] = useState<'solving' | 'wrong' | 'solved'>('solving');
  const [usedHintOrMissed, setUsedHintOrMissed] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [showEval, setShowEval] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  const boardTheme = resolveBoardTheme(boardStyle);
  const filteredPuzzles = useMemo(
    () =>
      motifFilter === 'All'
        ? TACTICAL_PUZZLES
        : TACTICAL_PUZZLES.filter((p) => p.motif === motifFilter),
    [motifFilter]
  );

  const saveProgress = useCallback((next: PuzzleProgress) => {
    setProgress(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const loadPuzzle = useCallback((puzzle: TacticalPuzzle) => {
    setActivePuzzle(puzzle);
    setChess(new Chess(puzzle.fen));
    setStepIndex(0);
    setStatus('solving');
    setUsedHintOrMissed(false);
    setHintLevel(0);
    setSelectedSquare(null);
    setLastMove(null);
  }, []);

  const playerOrientation: 'white' | 'black' = useMemo(() => {
    const startTurn = activePuzzle.fen.split(' ')[1];
    return startTurn === 'b' ? 'black' : 'white';
  }, [activePuzzle.fen]);

  const expectedUci = activePuzzle.solution[stepIndex] || '';

  const hintSquares = useMemo(() => {
    if (hintLevel === 0 || !expectedUci || status === 'solved') return null;
    const from = expectedUci.slice(0, 2);
    const to = expectedUci.slice(2, 4);
    if (hintLevel === 1) return { from };
    return { from, to };
  }, [hintLevel, expectedUci, status]);

  const completePuzzle = useCallback(
    (cleanSolve: boolean) => {
      setStatus('solved');
      setHintLevel(0);
      playSound('puzzle_correct');

      const alreadySolved = progress.solvedIds.includes(activePuzzle.id);
      const isDaily = activePuzzle.id === dailyPuzzle.id;
      const ratingDelta = cleanSolve ? (alreadySolved ? 4 : 18) : 0;
      const nextStreak = cleanSolve ? progress.streak + 1 : progress.streak;
      const nextProgress: PuzzleProgress = {
        rating: progress.rating + ratingDelta,
        streak: nextStreak,
        bestStreak: Math.max(progress.bestStreak, nextStreak),
        solvedIds: alreadySolved ? progress.solvedIds : [...progress.solvedIds, activePuzzle.id],
        dailyCompletedDate: isDaily ? todayKey : progress.dailyCompletedDate,
      };
      saveProgress(nextProgress);
      toast.success(
        cleanSolve
          ? `Solved! +${ratingDelta} puzzle rating`
          : 'Puzzle completed! Try solving cleanly next round for full rating points.'
      );
    },
    [progress, activePuzzle.id, dailyPuzzle.id, todayKey, saveProgress]
  );

  const attemptMove = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (status === 'solved') return false;
      const expected = activePuzzle.solution[stepIndex];
      if (!expected) return false;

      const expectedFrom = expected.slice(0, 2);
      const expectedTo = expected.slice(2, 4);
      const expectedPromo = expected[4];

      // Validate legality first
      const testGame = new Chess(chess.fen());
      let moveResult: any = null;
      try {
        moveResult = testGame.move({
          from,
          to,
          promotion: (promotion || expectedPromo || 'q') as any,
        });
      } catch {
        return false;
      }
      if (!moveResult) return false;

      const isExactMatch =
        from === expectedFrom &&
        to === expectedTo &&
        (!expectedPromo || (moveResult.promotion || 'q') === expectedPromo);

      // Also accept alternative immediate checkmate if puzzle ends in mate
      const isAlternateCheckmate =
        stepIndex === activePuzzle.solution.length - 1 && testGame.isCheckmate();

      if (isExactMatch || isAlternateCheckmate) {
        setChess(testGame);
        setLastMove({ from: moveResult.from, to: moveResult.to });
        setSelectedSquare(null);
        setHintLevel(0);
        setStatus('solving');

        if (testGame.inCheck()) playSound('check');
        else if (moveResult.captured) playSound('capture');
        else if (moveResult.promotion) playSound('promotion');
        else playSound('move');

        const nextStep = stepIndex + 1;
        if (nextStep >= activePuzzle.solution.length || testGame.isCheckmate()) {
          completePuzzle(!usedHintOrMissed);
          return true;
        }

        // Play forced opponent reply after a crisp 360ms beat
        const replyUci = activePuzzle.solution[nextStep];
        setStepIndex(nextStep);
        window.setTimeout(() => {
          const replyGame = new Chess(testGame.fen());
          try {
            const replyRes = replyGame.move({
              from: replyUci.slice(0, 2),
              to: replyUci.slice(2, 4),
              promotion: (replyUci[4] || undefined) as any,
            });
            if (replyRes) {
              setChess(replyGame);
              setLastMove({ from: replyRes.from, to: replyRes.to });
              setStepIndex(nextStep + 1);
              if (replyRes.captured) playSound('capture');
              else if (replyGame.inCheck()) playSound('check');
              else playSound('move');
            }
          } catch {
            // ignore
          }
        }, 360);

        return true;
      }

      // Wrong move feedback
      playSound('puzzle_wrong');
      setStatus('wrong');
      setUsedHintOrMissed(true);
      setSelectedSquare(null);
      if (progress.streak > 0) {
        saveProgress({
          ...progress,
          streak: 0,
          rating: Math.max(800, progress.rating - 8),
        });
      }
      toast.error('Not the strongest tactic — try another candidate move.');
      return false;
    },
    [status, activePuzzle, stepIndex, chess, usedHintOrMissed, completePuzzle, progress, saveProgress]
  );

  const handleSquareClick = (square: string) => {
    if (status === 'solved') return;
    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }
    if (selectedSquare) {
      const moved = attemptMove(selectedSquare, square);
      if (moved) return;
    }
    const piece = chess.get(square as any);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleHint = () => {
    if (status === 'solved') return;
    setUsedHintOrMissed(true);
    setHintLevel((prev) => (prev === 0 ? 1 : 2));
  };

  const handleShowSolution = () => {
    if (status === 'solved') return;
    setUsedHintOrMissed(true);
    const remaining = activePuzzle.solution.slice(stepIndex);
    let runningFen = chess.fen();
    remaining.forEach((uci, idx) => {
      window.setTimeout(() => {
        const g = new Chess(runningFen);
        try {
          const r = g.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: (uci[4] || undefined) as any,
          });
          if (r) {
            runningFen = g.fen();
            setChess(g);
            setLastMove({ from: r.from, to: r.to });
            setStepIndex(stepIndex + idx + 1);
            playSound(r.captured ? 'capture' : g.inCheck() ? 'check' : 'move');
            if (idx === remaining.length - 1) {
              setStatus('solved');
            }
          }
        } catch {
          // ignore
        }
      }, idx * 520);
    });
  };

  const handleNextPuzzle = () => {
    const list = filteredPuzzles.length > 0 ? filteredPuzzles : TACTICAL_PUZZLES;
    const currentIdx = list.findIndex((p) => p.id === activePuzzle.id);
    const next = list[(currentIdx + 1) % list.length];
    loadPuzzle(next);
  };

  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (lastMove) {
      styles[lastMove.from] = { backgroundColor: 'rgba(201, 154, 73, 0.28)' };
      styles[lastMove.to] = { backgroundColor: 'rgba(201, 154, 73, 0.44)' };
    }
    if (hintSquares?.from) {
      styles[hintSquares.from] = {
        backgroundColor: 'rgba(46, 139, 87, 0.45)',
        boxShadow: 'inset 0 0 0 3px rgba(46, 139, 87, 0.9)',
      };
    }
    if (hintSquares?.to) {
      styles[hintSquares.to] = {
        backgroundColor: 'rgba(46, 139, 87, 0.55)',
        boxShadow: 'inset 0 0 0 3px rgba(46, 139, 87, 0.95)',
      };
    }
    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(226, 184, 100, 0.5)',
      };
      const moves = chess.moves({ square: selectedSquare as any, verbose: true });
      moves.forEach((m) => {
        styles[m.to] = m.captured
          ? {
              background:
                'radial-gradient(circle, transparent 55%, rgba(212, 82, 59, 0.72) 58%, rgba(212, 82, 59, 0.72) 72%, transparent 74%)',
            }
          : {
              background: 'radial-gradient(circle, rgba(201, 154, 73, 0.75) 22%, transparent 25%)',
            };
      });
    }
    return styles;
  }, [lastMove, hintSquares, selectedSquare, chess]);

  // Keep daily status clear
  const isDailySolved = progress.dailyCompletedDate === todayKey;

  useEffect(() => {
    if (motifFilter !== 'All' && activePuzzle.motif !== motifFilter && filteredPuzzles.length > 0) {
      loadPuzzle(filteredPuzzles[0]);
    }
  }, [motifFilter, activePuzzle.motif, filteredPuzzles, loadPuzzle]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Salon Tactical Banner Header */}
      <div className="relative rounded-xl overflow-hidden border border-border bg-card">
        {!bannerFailed ? (
          <img
            src="/src/assets/images/salon_puzzles_banner_1797161003018.jpg"
            alt="Carved ivory knight and dark walnut queen in a tactical chess study"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="w-full h-44 sm:h-52 object-cover object-center"
          />
        ) : (
          <div className="w-full h-44 sm:h-52 bg-gradient-to-r from-[#241A13] via-[#1B140F] to-[#2B1F16]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#120E0B]/92 via-[#120E0B]/55 to-transparent flex flex-col justify-end p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[#D8B16A] font-medium">
                <span>Daily Tactical Studio</span>
                <span aria-hidden="true">·</span>
                <span>{isDailySolved ? 'Daily Challenge Complete' : 'Daily Challenge Open'}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF5EC] tracking-tight">
                Sharpen Your Calculation
              </h1>
            </div>

            {/* Clean Tabular Progress Strip */}
            <div className="flex items-center gap-5 text-[#FAF5EC] bg-[#14100D]/85 border border-[#3A2E25] rounded-lg px-4 py-2.5 shrink-0">
              <div>
                <div className="text-[11px] text-[#A89A8B]">Rating</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#E2B864]">
                  {progress.rating}
                </div>
              </div>
              <div className="w-px h-7 bg-[#3A2E25]" />
              <div>
                <div className="text-[11px] text-[#A89A8B]">Streak</div>
                <div className="font-mono tabular-nums text-lg font-bold flex items-center gap-1">
                  <Flame className="w-4 h-4 text-[#D8AA57]" />
                  {progress.streak}
                </div>
              </div>
              <div className="w-px h-7 bg-[#3A2E25]" />
              <div>
                <div className="text-[11px] text-[#A89A8B]">Solved</div>
                <div className="font-mono tabular-nums text-lg font-bold">
                  {progress.solvedIds.length}/{TACTICAL_PUZZLES.length}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Motif Filter Bar (Interactive Buttons) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-muted rounded-lg border border-border">
          {MOTIF_FILTERS.map((motif) => {
            const active = motifFilter === motif;
            return (
              <button
                key={motif}
                type="button"
                onClick={() => setMotifFilter(motif)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-card text-foreground shadow-sm border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {motif}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadPuzzle(dailyPuzzle)}
            className="gap-1.5 whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5 text-primary" />
            <span>Today’s Puzzle</span>
          </Button>
          <Button
            variant={board3D ? 'default' : 'outline'}
            size="sm"
            onClick={() => setCustomization({ board3D: !board3D })}
            className="gap-1.5 whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{board3D ? '3D Board' : '2D Board'}</span>
          </Button>
        </div>
      </div>

      {/* Main Two-Column Tactical Board & Coaching Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Board + Optional Eval Bar */}
        <div className="lg:col-span-7 flex gap-2.5 items-stretch justify-center">
          {showEval && <EvalBar fen={chess.fen()} orientation={playerOrientation} />}
          <div className="w-full max-w-[560px] aspect-square rounded-xl overflow-hidden border border-border shadow-md bg-card">
            {board3D ? (
              <Chess3DView
                chess={chess}
                onMakeMove={(m) => attemptMove(m.from, m.to, m.promotion)}
                isFlipped={playerOrientation === 'black'}
                boardStyle={boardStyle}
                interactive={status !== 'solved'}
                lastMove={lastMove}
                hintSquares={hintSquares}
              />
            ) : (
              <Chessboard
                position={chess.fen()}
                boardOrientation={playerOrientation}
                onPieceDrop={(src, dst, piece) =>
                  attemptMove(src, dst, piece[1]?.toLowerCase() === 'p' ? 'q' : undefined)
                }
                onSquareClick={handleSquareClick}
                customSquareStyles={customSquareStyles}
                customDarkSquareStyle={{ backgroundColor: boardTheme.darkSquare }}
                customLightSquareStyle={{ backgroundColor: boardTheme.lightSquare }}
                customNotationStyle={{
                  fontSize: '11px',
                  fontWeight: 600,
                  fontFamily: '"JetBrains Mono", monospace',
                }}
                animationDuration={220}
              />
            )}
          </div>
        </div>

        {/* Right: Puzzle Prompt, Controls & Library */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="border-border bg-card">
            <CardHeader className="pb-3 border-b border-border">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span>{activePuzzle.motif}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">ELO {activePuzzle.rating}</span>
                  {activePuzzle.id === dailyPuzzle.id && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-primary font-semibold">Daily Pick</span>
                    </>
                  )}
                </span>
                <span className="font-semibold text-foreground">
                  {playerOrientation === 'white' ? 'White to move' : 'Black to move'}
                </span>
              </div>
              <CardTitle className="font-display text-2xl pt-1">{activePuzzle.title}</CardTitle>
            </CardHeader>

            <CardContent className="pt-4 space-y-5">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {activePuzzle.description}
              </p>

              {/* Status Banner (Explicit text + icon, never color alone) */}
              {status === 'solved' && (
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Tactic Solved!</span>
                  </div>
                  <Button size="sm" onClick={handleNextPuzzle} className="gap-1 whitespace-nowrap">
                    <span>Next Puzzle</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}

              {status === 'wrong' && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm font-medium">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>Keep calculating — look for checks, captures, and forcing threats.</span>
                </div>
              )}

              {/* Action Controls */}
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="outline"
                  onClick={handleHint}
                  disabled={status === 'solved'}
                  className="gap-2 whitespace-nowrap"
                >
                  <Lightbulb className="w-4 h-4 text-primary" />
                  <span>{hintLevel === 0 ? 'Hint: Piece' : 'Hint: Target'}</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => loadPuzzle(activePuzzle)}
                  className="gap-2 whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={handleShowSolution}
                  disabled={status === 'solved'}
                  className="gap-2 whitespace-nowrap"
                >
                  <Eye className="w-4 h-4" />
                  <span>Solution</span>
                </Button>
                <Button onClick={handleNextPuzzle} className="gap-2 whitespace-nowrap">
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                <span>Best Streak: <strong className="font-mono tabular-nums text-foreground">{progress.bestStreak}</strong></span>
                <button
                  type="button"
                  onClick={() => setShowEval((v) => !v)}
                  className="text-primary hover:underline font-medium"
                >
                  {showEval ? 'Hide Eval Bar' : 'Show Eval Bar'}
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Compact Puzzle Selector List */}
          <Card className="border-border bg-card">
            <CardHeader className="py-3 px-4 border-b border-border">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Tactical Library</span>
                <span className="text-xs font-normal font-mono tabular-nums text-muted-foreground">
                  {filteredPuzzles.length} studies
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 max-h-64 overflow-y-auto divide-y divide-border/60">
              {filteredPuzzles.map((p) => {
                const isSelected = p.id === activePuzzle.id;
                const isDone = progress.solvedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadPuzzle(p)}
                    className={`w-full text-left px-3 py-2.5 rounded-md flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-primary/12 text-foreground' : 'hover:bg-muted/60 text-foreground/90'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate flex items-center gap-1.5">
                        {isDone && <Award className="w-3.5 h-3.5 text-primary shrink-0" />}
                        <span className="truncate">{p.title}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {p.motif}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-muted-foreground shrink-0">
                      {p.rating}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
