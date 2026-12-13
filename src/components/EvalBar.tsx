import { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import { findBestMoveLocal } from '../utils/localChessEngine';

interface EvalBarProps {
  fen: string;
  orientation?: 'white' | 'black';
  className?: string;
}

function evalToWhitePercent(evalScore: number, mateIn: number | null): number {
  if (mateIn !== null) {
    return mateIn > 0 ? 100 : 0;
  }
  // Smooth logistic curve mapping centipawn score (-10..+10) to 5%..95%
  const clamped = Math.max(-12, Math.min(12, evalScore));
  const sigmoid = 1 / (1 + Math.exp(-0.48 * clamped));
  return Math.max(4, Math.min(96, Math.round(sigmoid * 100)));
}

function formatScoreLabel(evalScore: number, mateIn: number | null): string {
  if (mateIn !== null) {
    return `M${Math.abs(mateIn)}`;
  }
  const abs = Math.abs(evalScore);
  if (abs < 0.05) return '0.0';
  return `${evalScore > 0 ? '+' : '-'}${abs.toFixed(1)}`;
}

export function EvalBar({ fen, orientation = 'white', className = '' }: EvalBarProps) {
  const [evalScore, setEvalScore] = useState<number>(0);
  const [mateIn, setMateIn] = useState<number | null>(null);

  useEffect(() => {
    if (!fen) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        const chess = new Chess(fen);
        if (chess.isCheckmate()) {
          const winnerIsWhite = chess.turn() === 'b';
          setMateIn(winnerIsWhite ? 1 : -1);
          setEvalScore(winnerIsWhite ? 99 : -99);
          return;
        }
        if (chess.isDraw() || chess.isStalemate()) {
          setMateIn(null);
          setEvalScore(0);
          return;
        }
        const res = findBestMoveLocal(fen, 6, 90);
        if (!cancelled && res) {
          setMateIn(res.mate);
          setEvalScore(res.evalScore ?? 0);
        }
      } catch {
        // Keep previous eval on invalid intermediate FEN
      }
    }, 25);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fen]);

  const whitePercent = evalToWhitePercent(evalScore, mateIn);
  const label = formatScoreLabel(evalScore, mateIn);
  const whiteAhead = mateIn !== null ? mateIn > 0 : evalScore >= 0;

  // When White is at bottom, White fills from bottom up; when Black is at bottom, White fills from top down.
  const bottomIsWhite = orientation === 'white';
  const bottomPercent = bottomIsWhite ? whitePercent : 100 - whitePercent;

  return (
    <div
      className={`relative w-7 sm:w-8 shrink-0 rounded-lg overflow-hidden border border-border select-none flex flex-col justify-between ${
        bottomIsWhite ? 'bg-[#261B14]' : 'bg-[#F3E8D2]'
      } ${className}`}
      title={`Position Evaluation: ${label}`}
      aria-label={`Live evaluation ${label}`}
    >
      {/* Dynamic advantage fill */}
      <div
        className={`absolute inset-x-0 bottom-0 transition-[height] duration-300 ease-out ${
          bottomIsWhite ? 'bg-[#F3E8D2]' : 'bg-[#261B14]'
        }`}
        style={{ height: `${bottomPercent}%` }}
      />

      {/* Midpoint equilibrium hairline */}
      <div className="absolute inset-x-0 top-1/2 h-px bg-[#C99A49]/60 pointer-events-none z-10" />

      {/* Top readout (shown when top player is ahead) */}
      <div className="relative z-10 pt-1.5 text-center">
        {((bottomIsWhite && !whiteAhead) || (!bottomIsWhite && whiteAhead)) && (
          <span
            className={`font-mono tabular-nums text-[10px] font-bold leading-none ${
              bottomIsWhite ? 'text-[#F3E8D2]' : 'text-[#261B14]'
            }`}
          >
            {label}
          </span>
        )}
      </div>

      {/* Bottom readout (shown when bottom player is ahead) */}
      <div className="relative z-10 pb-1.5 text-center">
        {((bottomIsWhite && whiteAhead) || (!bottomIsWhite && !whiteAhead)) && (
          <span
            className={`font-mono tabular-nums text-[10px] font-bold leading-none ${
              bottomIsWhite ? 'text-[#261B14]' : 'text-[#F3E8D2]'
            }`}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
