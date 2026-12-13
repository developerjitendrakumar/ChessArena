export type PuzzleMotif =
  | 'Mate in 1'
  | 'Mate in 2'
  | 'Fork'
  | 'Pin & Skewer'
  | 'Sacrifice'
  | 'Endgame';

export interface TacticalPuzzle {
  id: string;
  title: string;
  motif: PuzzleMotif;
  rating: number;
  fen: string;
  /** UCI move sequence alternating player, forced opponent reply, player... */
  solution: string[];
  description: string;
}

export const TACTICAL_PUZZLES: TacticalPuzzle[] = [
  {
    id: 'pz-01-back-rank',
    title: 'Back Rank Strike',
    motif: 'Mate in 1',
    rating: 950,
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    description: 'Black’s king is sealed behind its castled pawns. Deliver checkmate along the back rank.',
  },
  {
    id: 'pz-02-scholars-finish',
    title: 'The Royal Kiss',
    motif: 'Mate in 1',
    rating: 1020,
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['h5f7'],
    description: 'Strike the weak f7 square with queen and bishop working in tandem.',
  },
  {
    id: 'pz-03-arabian-mate',
    title: 'Arabian Corner',
    motif: 'Mate in 1',
    rating: 1140,
    fen: '7k/R7/5N2/8/8/8/6PP/6K1 w - - 0 1',
    solution: ['a7h7'],
    description: 'Knight and rook combine in one of chess’s oldest checkmate patterns.',
  },
  {
    id: 'pz-04-black-back-rank',
    title: 'Midnight Counter-Mate',
    motif: 'Mate in 1',
    rating: 1080,
    fen: '6k1/5ppp/8/8/8/4r3/5PPP/6K1 b - - 0 1',
    solution: ['e3e1'],
    description: 'Seize the undefended first rank to checkmate White in one move.',
  },
  {
    id: 'pz-05-opera-mate',
    title: 'Opera House Finale',
    motif: 'Mate in 2',
    rating: 1340,
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16',
    solution: ['b3b8', 'd7b8', 'd1d8'],
    description: 'Sacrifice the queen to clear the d-file for Paul Morphy’s immortal checkmate.',
  },
  {
    id: 'pz-06-anastasia',
    title: 'Anastasia’s Mate',
    motif: 'Mate in 2',
    rating: 1460,
    fen: '5r1k/4N1pp/8/7Q/8/3R4/6PP/6K1 w - - 0 1',
    solution: ['h5h7', 'h8h7', 'd3h3'],
    description: 'Sacrifice the queen on h7 to lure the king into a classic rook-and-knight mating net.',
  },
  {
    id: 'pz-07-battery-mate',
    title: 'Queen & Rook Battery',
    motif: 'Mate in 2',
    rating: 1290,
    fen: '3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    solution: ['e2e8', 'd8e8', 'e1e8'],
    description: 'Sacrifice the queen on the back rank to overwhelm the sole defender.',
  },
  {
    id: 'pz-08-knight-fork',
    title: 'Cavalry Ambush',
    motif: 'Fork',
    rating: 1180,
    fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4R1K1 w q - 0 1',
    solution: ['d5c7', 'e8d7', 'c7a8'],
    description: 'Leap into c7 with check to fork king and rook.',
  },
  {
    id: 'pz-09-royal-fork',
    title: 'Royal Family Fork',
    motif: 'Fork',
    rating: 1260,
    fen: '2q1k3/pp3ppp/8/5N2/8/8/PP3PPP/6K1 w - - 0 1',
    solution: ['f5d6', 'e8d7', 'd6c8'],
    description: 'Land the knight on d6 with check to fork king and queen simultaneously.',
  },
  {
    id: 'pz-10-queen-fork',
    title: 'Diagonal Queen Fork',
    motif: 'Fork',
    rating: 1220,
    fen: '6k1/5pp1/7p/r7/8/8/5PPP/3Q2K1 w - - 0 1',
    solution: ['d1d8', 'g8h7', 'd8a5'],
    description: 'Check along the eighth rank and sweep down the long diagonal to win the loose rook.',
  },
  {
    id: 'pz-11-file-pin',
    title: 'Deadly File Pin',
    motif: 'Pin & Skewer',
    rating: 1240,
    fen: '4k3/ppp2ppp/8/4q3/8/8/PPP2PPP/4R1K1 w - - 0 1',
    solution: ['e1e5'],
    description: 'Capture the pinned queen along the open central file.',
  },
  {
    id: 'pz-12-diagonal-skewer',
    title: 'Bishop’s Diagonal',
    motif: 'Pin & Skewer',
    rating: 1320,
    fen: '6k1/5ppp/8/3q4/8/1B6/5PPP/6K1 w - - 0 1',
    solution: ['b3d5'],
    description: 'Strike the pinned queen along the a2-g8 diagonal.',
  },
  {
    id: 'pz-13-rook-skewer',
    title: 'Eighth-Rank Skewer',
    motif: 'Pin & Skewer',
    rating: 1380,
    fen: '2k4r/8/8/8/8/8/6PP/R5K1 w - - 0 1',
    solution: ['a1a8', 'c8d7', 'a8h8'],
    description: 'Check the king on the eighth rank to skewer and win the rook on h8.',
  },
  {
    id: 'pz-14-smothered-mate',
    title: 'Philidor’s Legacy',
    motif: 'Sacrifice',
    rating: 1620,
    fen: '5rk1/5Npp/8/8/8/1Q6/6PP/6K1 w - - 0 1',
    solution: ['f7h6', 'g8h8', 'b3g8', 'f8g8', 'h6f7'],
    description: 'Deliver a double check, sacrifice the queen on g8, and finish with a textbook smothered mate.',
  },
  {
    id: 'pz-15-pawn-promotion',
    title: 'Coronation Check',
    motif: 'Endgame',
    rating: 1200,
    fen: '6k1/4P3/6K1/8/8/8/8/8 w - - 0 1',
    solution: ['e7e8q'],
    description: 'Promote your passed pawn directly to a queen for an immediate checkmate.',
  },
];

export function getDailyPuzzle(date = new Date()): TacticalPuzzle {
  const dayKey = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let hash = 0;
  for (let i = 0; i < dayKey.length; i++) {
    hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  return TACTICAL_PUZZLES[hash % TACTICAL_PUZZLES.length];
}
