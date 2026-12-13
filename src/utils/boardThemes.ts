export type BoardThemeId = 'walnut' | 'marble' | 'emerald' | 'obsidian' | 'slate';

export interface BoardThemeDefinition {
  id: BoardThemeId;
  name: string;
  subtitle: string;
  lightSquare: string;
  darkSquare: string;
  frameHex: number;
  lightHex: number;
  darkHex: number;
  brassTrimHex: number;
  backdropHex: number;
  whitePieceHex: number;
  blackPieceHex: number;
  woodGrain: boolean;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeDefinition> = {
  walnut: {
    id: 'walnut',
    name: 'Walnut Salon',
    subtitle: 'Hand-rubbed walnut & warm ivory maple',
    lightSquare: '#ECD9BA',
    darkSquare: '#7C5133',
    frameHex: 0x3a2214,
    lightHex: 0xecd9ba,
    darkHex: 0x7a4e30,
    brassTrimHex: 0xc99a49,
    backdropHex: 0x16110e,
    whitePieceHex: 0xf4ead5,
    blackPieceHex: 0x2e1c13,
    woodGrain: true,
  },
  marble: {
    id: 'marble',
    name: 'Ivory Marble',
    subtitle: 'Carrara alabaster & brushed basalt',
    lightSquare: '#F2EFEA',
    darkSquare: '#7E7A74',
    frameHex: 0x2b2927,
    lightHex: 0xf0ece5,
    darkHex: 0x77736d,
    brassTrimHex: 0xd4b274,
    backdropHex: 0x171615,
    whitePieceHex: 0xfaf7f0,
    blackPieceHex: 0x252423,
    woodGrain: false,
  },
  emerald: {
    id: 'emerald',
    name: 'Tournament Felt',
    subtitle: 'Heritage club forest green & cream',
    lightSquare: '#EFE7D4',
    darkSquare: '#2F6644',
    frameHex: 0x3b2316,
    lightHex: 0xefe7d4,
    darkHex: 0x2f6644,
    brassTrimHex: 0xc99a49,
    backdropHex: 0x111713,
    whitePieceHex: 0xf7f1e1,
    blackPieceHex: 0x221a15,
    woodGrain: true,
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Brass',
    subtitle: 'Smoked ebony & antique champagne',
    lightSquare: '#BFA98A',
    darkSquare: '#2E2620',
    frameHex: 0x14100d,
    lightHex: 0xc2ab89,
    darkHex: 0x2c241e,
    brassTrimHex: 0xe2b864,
    backdropHex: 0x0c0a09,
    whitePieceHex: 0xf3e5c8,
    blackPieceHex: 0x1a1512,
    woodGrain: true,
  },
  slate: {
    id: 'slate',
    name: 'Club Slate',
    subtitle: 'Matte blue-slate & warm parchment',
    lightSquare: '#DCE0E5',
    darkSquare: '#475569',
    frameHex: 0x1e2530,
    lightHex: 0xdce0e5,
    darkHex: 0x475569,
    brassTrimHex: 0xb99a64,
    backdropHex: 0x10141b,
    whitePieceHex: 0xf5f5f4,
    blackPieceHex: 0x1e242d,
    woodGrain: false,
  },
};

export function resolveBoardTheme(boardStyle?: string): BoardThemeDefinition {
  if (boardStyle === 'wood') return BOARD_THEMES.walnut;
  if (boardStyle === 'glass' || boardStyle === 'neon') return BOARD_THEMES.obsidian;
  if (boardStyle && boardStyle in BOARD_THEMES) {
    return BOARD_THEMES[boardStyle as BoardThemeId];
  }
  return BOARD_THEMES.walnut;
}
