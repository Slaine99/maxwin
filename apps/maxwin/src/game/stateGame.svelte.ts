/**
 * MAX WIN - Game State
 * Manages board state, God Mode, and System Override
 */

import _ from 'lodash';
import type { Tween } from 'svelte/motion';

import { stateBet } from 'state-shared';
import { createEnhanceBoard, createReelForCascading } from 'utils-slots';
import { createGetWinLevelDataByWinLevelAlias } from 'utils-shared/winLevel';

import type { GameType, RawSymbol, SymbolState, SystemState } from './types';
import { stateLayoutDerived } from './stateLayout';
import { winLevelMap } from './winLevelMap';
import { eventEmitter } from './eventEmitter';
import {
	SYMBOL_SIZE,
	BOARD_SIZES,
	INITIAL_BOARD,
	BOARD_DIMENSIONS,
	SPIN_OPTIONS_DEFAULT,
	SPIN_OPTIONS_FAST,
	SPIN_OPTIONS_MAXWIN,
	SPIN_OPTIONS_MAXWIN_FAST,
	INITIAL_SYMBOL_STATE,
	SCATTER_LAND_SOUND_MAP,
	PREMIUM_SYMBOLS,
} from './constants';

// Handle symbol landing effects
const onSymbolLand = ({ rawSymbol }: { rawSymbol: RawSymbol }) => {
	// Safety check - rawSymbol may be undefined during spin animations
	if (!rawSymbol || !rawSymbol.name) return;
	
	// Scatter landing — symbol name `S` only (ignore RGS `scatter` flag on CG/H1 max-win cells).
	if (rawSymbol.name === 'S') {
		stateGame.scatterCounter++;
		eventEmitter.broadcast({ type: 'soundScatterCounterIncrease' });
		eventEmitter.broadcast({
			type: 'soundOnce',
			name: SCATTER_LAND_SOUND_MAP[scatterLandIndex()],
		});
		// Dramatic screen shake on each scatter landing
		eventEmitter.broadcast({ type: 'screenGlitch', intensity: 0.15 + stateGame.scatterCounter * 0.1 });
	} else if (rawSymbol.name === 'H1' || rawSymbol.name === 'CG') {
		eventEmitter.broadcast({
			type: 'soundOnce',
			name: 'sfx_crown_glitch_land',
		});
		eventEmitter.broadcast({ type: 'screenGlitch', intensity: 0.3 });
	}
};

// Create board with 5 reels
const board = _.range(BOARD_DIMENSIONS.x).map((reelIndex) => {
	const reel = createReelForCascading({
		reelIndex,
		symbolHeight: SYMBOL_SIZE,
		initialSymbols: INITIAL_BOARD[reelIndex],
		initialSymbolState: INITIAL_SYMBOL_STATE,
		onReelStopping: () => {
			eventEmitter.broadcast({
				type: 'soundOnce',
				name: 'sfx_reel_stop_1',
				forcePlay: !stateBet.isTurbo,
			});
		},
		onSymbolLand,
	});

	reel.reelState.spinOptions = () => {
		const isMaxwin = stateBet.activeBetModeKey === 'MAXWIN';
		if (reel.reelState.spinType === 'fast') return isMaxwin ? SPIN_OPTIONS_MAXWIN_FAST : SPIN_OPTIONS_FAST;
		return isMaxwin ? SPIN_OPTIONS_MAXWIN : SPIN_OPTIONS_DEFAULT;
	};

	return reel;
});

export type Reel = (typeof board)[number];
export type ReelSymbol = Reel['reelState']['symbols'][number];

export type MultiplierSymbol = {
	initX: number;
	initY: number;
	symbolX: Tween<number>;
	symbolY: Tween<number>;
	rawSymbol: RawSymbol;
	symbolState: SymbolState;
	oncomplete: () => void;
};

// Main game state with God Mode tracking
export const stateGame = $state({
	board,
	gameType: 'basegame' as GameType,
	multiplierBoard: [] as (MultiplierSymbol | undefined)[][],
	scatterCounter: 0,
	autoSpinActive: false,
	
	// God Mode state (always active as per spec)
	godMode: {
		active: true,
		systemState: 'STABLE' as SystemState,
		winStreak: 0,
		overrideIntensity: 0,
	},
});

// ═══ TUNING: Slot position ════════════════════════════════════════════════
// Vertical position of the entire slot (0.0 = top, 0.5 = center, 1.0 = bottom).
// Default 0.45 = slightly above center. Lower value = higher on screen.
const BOARD_Y = 0.45;
// For overall slot SCALE, see stateLayout.ts → SLOT_SCALE
// ═══════════════════════════════════════════════════════════════════════════

// Board layout derived from main layout
// Center the board horizontally
const boardLayout = () => ({
	x: stateLayoutDerived.mainLayout().width * 0.5,
	y: stateLayoutDerived.mainLayout().height * BOARD_Y,
	anchor: { x: 0.5, y: 0.5 },
	pivot: { x: BOARD_SIZES.width / 2, y: BOARD_SIZES.height / 2 },
	...BOARD_SIZES,
});

// Raw board data for calculations
const boardRaw = () =>
	board.map((reel) => reel.reelState.symbols.map((reelSymbol) => reelSymbol.rawSymbol));

// Scatter land index for sound selection
const scatterLandIndex = () => {
	if (stateGame.scatterCounter > 5) return 5;
	if (stateGame.scatterCounter < 1) return 1;
	return stateGame.scatterCounter as 1 | 2 | 3 | 4 | 5;
};

// System state derived from game conditions
const systemState = (): SystemState => {
	if (stateGame.godMode.overrideIntensity >= 1.0) return 'maxwin';
	if (stateGame.gameType === 'freegame' || stateGame.godMode.overrideIntensity > 0.3) return 'override';
	return 'idle';
};

// Count Crown Glitch symbols on board — use Set for O(1) lookups
const PREMIUM_SYMBOLS_SET = new Set<string>(PREMIUM_SYMBOLS as readonly string[]);
const crownGlitchCount = () => {
	let count = 0;
	for (const reel of board) {
		for (const symbol of reel.reelState.symbols) {
			if (PREMIUM_SYMBOLS_SET.has(symbol.rawSymbol.name)) {
				count++;
			}
		}
	}
	return count;
};

// Check if full screen Crown Glitch (MAX WIN condition)
const isMaxWin = () => crownGlitchCount() >= 20; // Full 5x4 board

const { enhanceBoard } = createEnhanceBoard();
const enhancedBoard = enhanceBoard({ board: stateGame.board });

export const { getWinLevelDataByWinLevelAlias } = createGetWinLevelDataByWinLevelAlias({
	winLevelMap,
});

export const stateGameDerived = {
	onSymbolLand,
	boardLayout,
	boardRaw,
	scatterLandIndex,
	systemState,
	crownGlitchCount,
	isMaxWin,
	enhancedBoard,
	getWinLevelDataByWinLevelAlias,
};
