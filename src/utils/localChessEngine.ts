import { Chess, Move } from 'chess.js';

export interface NormalizedChessMove {
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  san: string;
}

export interface EngineMoveResult extends NormalizedChessMove {
  evalScore: number | null;
  mate: number | null;
  continuation: string[];
  depth: number;
  engineSource: string;
  text?: string;
}

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const PST_MAP: Record<string, number[][]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_PST,
};

function sanitizePromotion(p?: string): 'q' | 'r' | 'b' | 'n' | undefined {
  if (!p) return undefined;
  const lower = p.toLowerCase();
  if (lower === 'q' || lower === 'r' || lower === 'b' || lower === 'n') {
    return lower;
  }
  return undefined;
}

/**
 * Validates and normalizes any candidate move (structured, UCI/LAN, or SAN)
 * against a FEN position into a guaranteed-legal move payload.
 */
export function normalizeMoveForFen(
  fen: string,
  candidate: {
    from?: string;
    to?: string;
    promotion?: string;
    move?: string;
    lan?: string;
    san?: string;
  }
): NormalizedChessMove | null {
  try {
    const chess = new Chess(fen);
    const tryMove = (input: string | { from: string; to: string; promotion?: string }): Move | null => {
      try {
        const clone = new Chess(fen);
        const result = clone.move(input);
        return result || null;
      } catch {
        return null;
      }
    };

    // 1. Explicit from/to
    if (candidate.from && candidate.to) {
      const promo = sanitizePromotion(candidate.promotion);
      const res =
        tryMove({ from: candidate.from, to: candidate.to, ...(promo ? { promotion: promo } : {}) }) ||
        tryMove({ from: candidate.from, to: candidate.to, promotion: 'q' });
      if (res) {
        return {
          from: res.from,
          to: res.to,
          ...(res.promotion ? { promotion: sanitizePromotion(res.promotion) } : {}),
          san: res.san,
        };
      }
    }

    // 2. UCI / LAN string (e.g. "e2e4" or "b7b8q")
    const uciStr = (candidate.move || candidate.lan || '').trim();
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uciStr)) {
      const from = uciStr.slice(0, 2).toLowerCase();
      const to = uciStr.slice(2, 4).toLowerCase();
      const promo = sanitizePromotion(uciStr[4]);
      const res =
        tryMove({ from, to, ...(promo ? { promotion: promo } : {}) }) ||
        tryMove({ from, to, promotion: 'q' });
      if (res) {
        return {
          from: res.from,
          to: res.to,
          ...(res.promotion ? { promotion: sanitizePromotion(res.promotion) } : {}),
          san: res.san,
        };
      }
    }

    // 3. SAN string (e.g. "Nf3", "O-O", "b8=Q+")
    if (candidate.san && typeof candidate.san === 'string') {
      const res = tryMove(candidate.san.trim());
      if (res) {
        return {
          from: res.from,
          to: res.to,
          ...(res.promotion ? { promotion: sanitizePromotion(res.promotion) } : {}),
          san: res.san,
        };
      }
    }

    // Verify chess loaded validly
    void chess;
    return null;
  } catch {
    return null;
  }
}

/**
 * Evaluates board position in centipawns from White's perspective.
 */
function evaluateBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -100000 : 100000;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0;
  }

  let total = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const base = PIECE_VALUES[sq.type] || 0;
      const pst = PST_MAP[sq.type];
      const positional = pst ? (sq.color === 'w' ? pst[r][c] : pst[7 - r][c]) : 0;
      const score = base + positional;
      total += sq.color === 'w' ? score : -score;
    }
  }
  return total;
}

function scoreMoveOrder(m: Move): number {
  let score = 0;
  if (m.captured) {
    score += 10 * (PIECE_VALUES[m.captured] || 100) - (PIECE_VALUES[m.piece] || 100);
  }
  if (m.promotion) {
    score += PIECE_VALUES[m.promotion] || 800;
  }
  if (m.san.includes('+')) score += 50;
  if (m.san.includes('#')) score += 50000;
  return score;
}

/**
 * Fast, reliable local alpha-beta minimax chess engine fallback.
 * Returns a verified legal move with centipawn evaluation and principal variation.
 */
export function findBestMoveLocal(
  fen: string,
  requestedDepth = 3,
  timeBudgetMs = 350
): EngineMoveResult | null {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }

  if (chess.isGameOver()) return null;

  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) return null;

  if (legalMoves.length === 1) {
    const only = legalMoves[0];
    chess.move(only);
    const ev = evaluateBoard(chess) / 100;
    return {
      from: only.from,
      to: only.to,
      ...(only.promotion ? { promotion: sanitizePromotion(only.promotion) } : {}),
      san: only.san,
      evalScore: Number(ev.toFixed(2)),
      mate: chess.isCheckmate() ? (only.color === 'w' ? 1 : -1) : null,
      continuation: [only.san],
      depth: 1,
      engineSource: 'Local Fallback Engine',
    };
  }

  // Clamp local search depth to keep response snappy while scaling with user depth slider
  const maxLocalDepth = requestedDepth <= 4 ? 1 : requestedDepth <= 10 ? 2 : 3;
  const deadline = Date.now() + timeBudgetMs;
  let timedOut = false;

  const orderedRoot = [...legalMoves].sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
  const isWhiteToMove = chess.turn() === 'w';

  let bestMove: Move = orderedRoot[0];
  let bestScore = isWhiteToMove ? -Infinity : Infinity;
  let completedDepth = 1;

  const alphaBeta = (depth: number, alpha: number, beta: number, maximizing: boolean): number => {
    if (Date.now() > deadline) {
      timedOut = true;
      return evaluateBoard(chess);
    }

    if (depth === 0 || chess.isGameOver()) {
      const score = evaluateBoard(chess);
      if (score >= 90000) return score + depth * 10;
      if (score <= -90000) return score - depth * 10;
      return score;
    }

    const moves = chess.moves({ verbose: true }).sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));

    if (maximizing) {
      let value = -Infinity;
      for (const m of moves) {
        chess.move(m);
        value = Math.max(value, alphaBeta(depth - 1, alpha, beta, false));
        chess.undo();
        alpha = Math.max(alpha, value);
        if (alpha >= beta || timedOut) break;
      }
      return value;
    } else {
      let value = Infinity;
      for (const m of moves) {
        chess.move(m);
        value = Math.min(value, alphaBeta(depth - 1, alpha, beta, true));
        chess.undo();
        beta = Math.min(beta, value);
        if (beta <= alpha || timedOut) break;
      }
      return value;
    }
  };

  // Iterative deepening up to maxLocalDepth within timeBudgetMs
  for (let currentDepth = 1; currentDepth <= maxLocalDepth; currentDepth++) {
    let iterBestMove = orderedRoot[0];
    let iterBestScore = isWhiteToMove ? -Infinity : Infinity;
    let alpha = -Infinity;
    let beta = Infinity;

    for (const m of orderedRoot) {
      chess.move(m);
      const score = alphaBeta(currentDepth - 1, alpha, beta, !isWhiteToMove);
      chess.undo();

      if (timedOut) break;

      if (isWhiteToMove) {
        if (score > iterBestScore) {
          iterBestScore = score;
          iterBestMove = m;
        }
        alpha = Math.max(alpha, iterBestScore);
      } else {
        if (score < iterBestScore) {
          iterBestScore = score;
          iterBestMove = m;
        }
        beta = Math.min(beta, iterBestScore);
      }
    }

    if (!timedOut) {
      bestMove = iterBestMove;
      bestScore = iterBestScore;
      completedDepth = currentDepth;
      // Put best move first for next iteration
      const idx = orderedRoot.indexOf(bestMove);
      if (idx > 0) {
        orderedRoot.splice(idx, 1);
        orderedRoot.unshift(bestMove);
      }
    } else {
      break;
    }
  }

  let mate: number | null = null;
  if (Math.abs(bestScore) >= 90000) {
    mate = bestScore > 0 ? 1 : -1;
  }

  const normalizedEval = mate !== null ? null : Number((bestScore / 100).toFixed(2));

  return {
    from: bestMove.from,
    to: bestMove.to,
    ...(bestMove.promotion ? { promotion: sanitizePromotion(bestMove.promotion) } : {}),
    san: bestMove.san,
    evalScore: normalizedEval,
    mate,
    continuation: [bestMove.san],
    depth: completedDepth,
    engineSource: 'Local Fallback Engine',
    text: `Local engine selected ${bestMove.san} (Depth ${completedDepth})`,
  };
}
