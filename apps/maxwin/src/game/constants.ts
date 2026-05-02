import _ from 'lodash';

import type { RawSymbol, SymbolState } from './types';

// DEBUG: Set to true to show tile borders for sizing analysis
export const DEBUG_SHOW_TILE_BORDERS = false;

// Anime kawaii color scheme (matching new design assets)
/** Frame counts for ffmpeg-export PNG sequences (static/.../optimized/<folder>/frame_####.png). */
export const OPTIMIZED_SYMBOL_FRAMES = {
	scatter: 109,
	maxwin: 92,
} as const;

/** HUD “MAX” / “WIN” word-art PNGs — natural width ÷ height (see GameUI sprite comments). */
export const HUD_WORD_ART_MAX_NATURAL_ASPECT = 1608 / 544;
export const HUD_WORD_ART_WIN_NATURAL_ASPECT = 1264 / 548;

/**
 * Crown menu card PNGs — width ÷ height (lower value → taller panel for the same width; avoids vertically squashing baked-in body copy).
 */
export const CROWN_SELECTOR_CARD_NATURAL_ASPECT = 1.28;
/** Phone HUD: lower ratio than desktop so stacked cards can use more height without narrowing as aggressively. */
export const CROWN_SELECTOR_CARD_NATURAL_ASPECT_PHONE = 1.17;
/** Extra card height (design px → GameUI `s()`); room for headline art → body line → button without pinch. */
export const CROWN_SELECTOR_CARD_HEIGHT_BONUS_DESIGN_PX = 54;
/** Phone: slightly larger bonus so the PNG’s body line has more vertical pixels. */
export const CROWN_SELECTOR_CARD_HEIGHT_BONUS_PHONE_DESIGN_PX = 58;

/** Gold activate / deactivate row — width ÷ height (wide button art). */
export const CROWN_MENU_ACTIVATE_BTN_NATURAL_ASPECT = 4.2;
/** Shift crown-card activate buttons toward the card top (fraction of card height). */
export const CROWN_MENU_BTN_EXTRA_UP_FRAC = 0.062;

export const COLORS = {
	primary: 0xff6eb4,      // Hot pink (main brand)
	secondary: 0x7ab4ff,    // Soft sky blue
	override: 0xff9ee0,     // Light pink
	maxWin: 0xffe066,       // Soft gold
	systemStable: 0x7affb4, // Mint green
	background: 0x1a0a2e,   // Deep purple-blue
	accent: 0xff4fa8,       // Vivid pink (for SPIN button)
	textDark: 0x2d1b4e,     // Dark purple for text on light bg
	white: 0xffffff,        // White
} as const;

// System status messages
export const SYSTEM_MESSAGES = {
	STABLE: 'SYSTEM STABLE',
	OVERRIDE: 'SYSTEM OVERRIDE',
	MAX_WIN: '>>> MAX WIN <<<',
	CONNECTING: 'CONNECTING...',
	ERROR: 'SYSTEM ERROR',
} as const;

// Spin cost multiplier: total bet = baseBet × SPIN_COST_MULT
export const SPIN_COST_MULT = 750;

// Per-currency bet configuration (used as client-side safety net)
// The server should provide the authoritative bet levels via /authenticate.
// These defaults ensure correct ranges if the server data is missing or the
// betAmount gets out of sync (e.g. after currency switch).
export const CURRENCY_BET_CONFIG: Record<string, { min: number; max: number; default: number }> = {
	USD: { min: 0.10, max: 1000, default: 1 },
	JPY: { min: 10, max: 150000, default: 100 },
	MXN: { min: 1, max: 15000, default: 10 },
	MXD: { min: 1, max: 15000, default: 10 },
};

// ═══════════════════════════════════════════════════════════════════════════════
// ═══ FRAME_SCALE — Master knob for the frame + board + everything inside ═════
// ═══════════════════════════════════════════════════════════════════════════════
//  1.0  = default size
//  0.8  = 80%  — smaller frame, symbols, overlays
//  1.2  = 120% — bigger frame, fills more of the virtual space
//  Scales: symbols, board grid, frame border, error overlay, win effects
export const FRAME_SCALE = 0.86;
// ═══════════════════════════════════════════════════════════════════════════════

// Symbol size - grid cell size (smaller = tighter spacing)
export const SYMBOL_SIZE = 145 * FRAME_SCALE;

// Frame padding — space between board edge and decorative frame border
export const FRAME_PADDING = 180 * FRAME_SCALE;

// ═══════════════════════════════════════════════════════════════════════════════
// ═══ ICON_SCALE — How much of the grid cell each icon fills ══════════════════
// ═══════════════════════════════════════════════════════════════════════════════
//  1.0  = icons fill 100% of cell (no gaps, icons touch)
//  0.85 = icons at 85% — small gaps between them
//  0.70 = icons at 70% — large gaps, clear column divider lines
export const ICON_SCALE = 1.0;
// ═══════════════════════════════════════════════════════════════════════════════

// Spacing multipliers (1.0 = symbols touch edges, lower = tighter)
export const COLUMN_SPACING = 1.0;
export const ROW_SPACING = 1.0;

export const REEL_PADDING = 0.55;

// initial board (padded top and bottom - 6 symbols per reel: 1 top padding + 4 visible + 1 bottom padding)
export const INITIAL_BOARD: RawSymbol[][] = [
	// Reel 1
	[
		{ name: 'PC' },  // padding top
		{ name: 'CG' },  // visible
		{ name: 'OE' },  // visible
		{ name: 'AI' },  // visible
		{ name: 'PC' },  // visible
		{ name: 'OE' },  // padding bottom
	],
	// Reel 2
	[
		{ name: 'OS' },
		{ name: 'GC' },
		{ name: 'CG' },
		{ name: 'PC' },
		{ name: 'S' },    // visible — Scatter
		{ name: 'AI' },
	],
	// Reel 3
	[
		{ name: 'PC' },
		{ name: 'OE' },
		{ name: 'GC' },
		{ name: 'OS' },
		{ name: 'AI' },
		{ name: 'SR' },
	],
	// Reel 4
	[
		{ name: 'SR' },
		{ name: 'AI' },
		{ name: 'S' },    // visible — Scatter
		{ name: 'PC' },
		{ name: 'SR' },   // visible
		{ name: 'GC' },
	],
	// Reel 5
	[
		{ name: 'GC' },
		{ name: 'OS' },
		{ name: 'PC' },
		{ name: 'OE' },
		{ name: 'AI' },
		{ name: 'CG' },
	],
];

// 5×4 reel window; math uses ways (1024 paths); stake scaling uses 20 nominal lines in paytable.
export const BOARD_DIMENSIONS = { x: 5, y: 4 };

export const BOARD_SIZES = {
	width: SYMBOL_SIZE * BOARD_DIMENSIONS.x,
	height: SYMBOL_SIZE * BOARD_DIMENSIONS.y,
};

export const BACKGROUND_RATIO = 2039 / 1000;
export const PORTRAIT_BACKGROUND_RATIO = 1242 / 2208;
const PORTRAIT_RATIO = 800 / 1422;
const LANDSCAPE_RATIO = 1600 / 900;
const DESKTOP_RATIO = 1422 / 800;

const DESKTOP_HEIGHT = 800;
const LANDSCAPE_HEIGHT = 900;
const PORTRAIT_HEIGHT = 1422;
export const DESKTOP_MAIN_SIZES = { width: DESKTOP_HEIGHT * DESKTOP_RATIO, height: DESKTOP_HEIGHT };
export const LANDSCAPE_MAIN_SIZES = {
	width: LANDSCAPE_HEIGHT * LANDSCAPE_RATIO,
	height: LANDSCAPE_HEIGHT,
};
export const PORTRAIT_MAIN_SIZES = {
	width: PORTRAIT_HEIGHT * PORTRAIT_RATIO,
	height: PORTRAIT_HEIGHT,
};

export const HIGH_SYMBOLS = ['H1', 'H2', 'H3', 'H4', 'H5'];

export const INITIAL_SYMBOL_STATE: SymbolState = 'static';

const HIGH_SYMBOL_SIZE = 0.9;
const LOW_SYMBOL_SIZE = 0.9;
const SPECIAL_SYMBOL_SIZE = 1;

const SPIN_OPTIONS_SHARED = {
	reelFallInDelay: 60,
	reelPaddingMultiplierNormal: 2,
	reelPaddingMultiplierAnticipated: 8,
	reelFallOutDelay: 0,
};

// Max Win mode: no stagger at all — all reels and symbols land simultaneously
const SPIN_OPTIONS_MAXWIN_SHARED = {
	...SPIN_OPTIONS_SHARED,
	reelPaddingMultiplierNormal: 0,
	reelFallInDelay: 0,
};

export const SPIN_OPTIONS_DEFAULT = {
	...SPIN_OPTIONS_SHARED,
	symbolFallInSpeed: 4,
	symbolFallInInterval: 28,
	symbolFallInBounceSpeed: 0.14,
	symbolFallInBounceSizeMulti: 0.4,
	symbolFallOutSpeed: 8,
	symbolFallOutInterval: 8,
};

export const SPIN_OPTIONS_FAST = {
	...SPIN_OPTIONS_SHARED,
	symbolFallInSpeed: 12,
	symbolFallInInterval: 6,
	symbolFallInBounceSpeed: 0.30,
	symbolFallInBounceSizeMulti: 0.15,
	symbolFallOutSpeed: 15,
	symbolFallOutInterval: 3,
};

export const SPIN_OPTIONS_MAXWIN = {
	...SPIN_OPTIONS_MAXWIN_SHARED,
	symbolFallInSpeed: 24,
	symbolFallInInterval: 0,
	symbolFallInBounceSpeed: 0.40,
	symbolFallInBounceSizeMulti: 0.08,
	symbolFallOutSpeed: 24,
	symbolFallOutInterval: 0,
};

export const SPIN_OPTIONS_MAXWIN_FAST = {
	...SPIN_OPTIONS_MAXWIN_SHARED,
	symbolFallInSpeed: 30,
	symbolFallInInterval: 0,
	symbolFallInBounceSpeed: 0.50,
	symbolFallInBounceSizeMulti: 0.06,
	symbolFallOutSpeed: 30,
	symbolFallOutInterval: 0,
};

export const MOTION_BLUR_VELOCITY = 31;

export const zIndexes = {
	background: {
		backdrop: -3,
		normal: -2,
		feature: -1,
	},
};

const explosion = {
	type: 'spine',
	assetKey: 'explosion',
	animationName: 'explosion',
	sizeRatios: { width: 1, height: 1 },
};

const h1Static = { type: 'sprite', assetKey: 'h1.webp', sizeRatios: { width: 1, height: 1 } };
const h2Static = { type: 'sprite', assetKey: 'h2.webp', sizeRatios: { width: 1, height: 1 } };
const h3Static = { type: 'sprite', assetKey: 'h3.webp', sizeRatios: { width: 1, height: 1 } };
const h4Static = { type: 'sprite', assetKey: 'h4.webp', sizeRatios: { width: 1, height: 1 } };
const h5Static = { type: 'sprite', assetKey: 'h5.webp', sizeRatios: { width: 1, height: 1 } };

const l1Static = { type: 'sprite', assetKey: 'l1.webp', sizeRatios: { width: 1, height: 1 } };
const l2Static = { type: 'sprite', assetKey: 'l2.webp', sizeRatios: { width: 1, height: 1 } };
const l3Static = { type: 'sprite', assetKey: 'l3.webp', sizeRatios: { width: 1, height: 1 } };
const l4Static = { type: 'sprite', assetKey: 'l4.webp', sizeRatios: { width: 1, height: 1 } };
const l5Static = {
	type: 'spine',
	assetKey: 'M',
	animationName: 'low_multiplier_static',
	sizeRatios: { width: 0.3, height: 0.3 },
};

const sStatic = { type: 'sprite', assetKey: 's.png', sizeRatios: { width: 1.243, height: 1.243 } };
const sSizeRatios = { width: 2.5, height: SPECIAL_SYMBOL_SIZE * 2.3 };

export const SYMBOL_INFO_MAP = {
	H1: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H1',
			animationName: 'h1',
			sizeRatios: { width: 0.5 * 1.15, height: HIGH_SYMBOL_SIZE * 0.57 },
		},
		postWinStatic: h1Static,
		static: h1Static,
		spin: h1Static,
		land: h1Static,
	},
	H2: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H2',
			animationName: 'h2',
			sizeRatios: { width: 0.5, height: HIGH_SYMBOL_SIZE * 0.57 },
		},
		postWinStatic: h2Static,
		static: h2Static,
		spin: h2Static,
		land: h2Static,
	},
	H3: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H3',
			animationName: 'h3',
			sizeRatios: { width: 0.5 * 0.9, height: HIGH_SYMBOL_SIZE * 0.53 },
		},
		postWinStatic: h3Static,
		static: h3Static,
		spin: h3Static,
		land: h3Static,
	},
	H4: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H4',
			animationName: 'h4',
			sizeRatios: { width: 0.5 * 0.9, height: HIGH_SYMBOL_SIZE * 0.53 },
		},
		postWinStatic: h4Static,
		static: h4Static,
		spin: h4Static,
		land: h4Static,
	},
	H5: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H5',
			animationName: 'h5',
			sizeRatios: { width: 0.5 * 0.9, height: HIGH_SYMBOL_SIZE * 0.53 },
		},
		postWinStatic: h5Static,
		static: h5Static,
		spin: h5Static,
		land: h5Static,
	},
	L1: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L1',
			animationName: 'l1',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.65 },
		},
		postWinStatic: l1Static,
		static: l1Static,
		spin: l1Static,
		land: l1Static,
	},
	L2: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L2',
			animationName: 'l2',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.65 },
		},
		postWinStatic: l2Static,
		static: l2Static,
		spin: l2Static,
		land: l2Static,
	},
	L3: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L3',
			animationName: 'l3',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.63 },
		},
		postWinStatic: l3Static,
		static: l3Static,
		spin: l3Static,
		land: l3Static,
	},
	L4: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L4',
			animationName: 'l4',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.63 },
		},
		postWinStatic: l4Static,
		static: l4Static,
		spin: l4Static,
		land: l4Static,
	},
	L5: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'M',
			animationName: 'low_multiplier_pay',
			sizeRatios: { width: 0.3, height: 0.3 },
		},
		postWinStatic: l5Static,
		static: l5Static,
		spin: l5Static,
		land: l5Static,
	},
	S: {
		explosion,
		postWinStatic: sStatic,
		static: sStatic,
		spin: {
			type: 'spine',
			assetKey: 'S',
			animationName: 'scatter_spin',
			sizeRatios: sSizeRatios,
		},
		win: { type: 'spine', assetKey: 'S', animationName: 'scatter_win', sizeRatios: sSizeRatios },
		land: {
			type: 'spine',
			assetKey: 'S',
			animationName: 'scatter_land',
			sizeRatios: sSizeRatios,
		},
	},
} as const;

export const SCATTER_LAND_SOUND_MAP = {
	1: 'sfx_scatter_stop_1',
	2: 'sfx_scatter_stop_2',
	3: 'sfx_scatter_stop_3',
	4: 'sfx_scatter_stop_4',
	5: 'sfx_scatter_stop_5',
} as const;

// Premium symbols for enhanced animations
export const PREMIUM_SYMBOLS = ['H1', 'H2', 'H3', 'H4'] as const;
