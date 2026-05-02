/**
 * MAX WIN - Book Event Types
 *
 * Pinata / star multiplier (collective multiplier) — intended book segment after cascades:
 *   `symbolMultipliersCollected` (optional repeat) → `starMultiplier` → `setWin` | `setTotalWin` | `wincap`
 * RGS may emit snake_case types (`star_multiplier`); `normalizeStakeBookState` maps them to these unions.
 */

import type { BetType } from 'rgs-requests';
import type { SymbolName, RawSymbol, GameType, Position } from './types';

// Book event types
type BookEventReveal = {
	index: number;
	type: 'reveal';
	board: RawSymbol[][];
	paddingPositions: number[];
	anticipation: number[];
	gameType: GameType;
	errorOverlay?: {
		position: 'top' | 'bottom';
		heightPercent: number;
	};
};

type BookEventSetTotalWin = {
	index: number;
	type: 'setTotalWin';
	amount: number;
};

type BookEventFinalWin = {
	index: number;
	type: 'finalWin';
	amount: number;
};

type BookEventFreeSpinTrigger = {
	index: number;
	type: 'freeSpinTrigger';
	totalFs: number;
	positions: Position[];
};

type BookEventUpdateFreeSpin = {
	index: number;
	type: 'updateFreeSpin';
	amount: number;
	total: number;
};

type BookEventSetWin = {
	index: number;
	type: 'setWin';
	amount: number;
	winLevel: number;
};

type BookEventFreeSpinEnd = {
	index: number;
	type: 'freeSpinEnd';
	amount: number;
	winLevel: number;
};

type BookEventWinInfo = {
	index: number;
	type: 'winInfo';
	totalWin: number;
	wins: {
		symbol: SymbolName;
		kind: number;
		win: number;
		positions: Position[];
		meta: {
			lineIndex: number;
			multiplier: number;
			winWithoutMult: number;
			globalMult: number;
			lineMultiplier: number;
		};
	}[];
};

type BookEventCreateBonusSnapshot = {
	index: number;
	type: 'createBonusSnapshot';
	bookEvents: BookEvent[];
};

type BookEventUpdateGlobalMult = {
	index: number;
	type: 'updateGlobalMult';
	multiplier: number;
};

type BookEventWinCap = {
	index: number;
	type: 'wincap';
	amount: number;
};

type BookEventTumbleBoard = {
	index: number;
	type: 'tumbleBoard';
	explodingSymbols: Position[];
	newSymbols: RawSymbol[][];
};

type BookEventUpdateTumbleWin = {
	index: number;
	type: 'updateTumbleWin';
	amount: number;
};

type BookEventStarMultiplier = {
	index: number;
	type: 'starMultiplier';
	stars: { reel: number; row: number; multiplier: number }[];
	symbolMultipliers?: { reel: number; row: number; multiplier: number }[];
	totalMultiplier: number;
	preStarWin: number;
	finalWin: number;
	/** True when `finalWin` is limited by wincap (trust server; do not replace with pre×mult). */
	starBoostCapped?: boolean;
};

type BookEventSymbolMultipliersCollected = {
	index: number;
	type: 'symbolMultipliersCollected';
	collected: { reel: number; row: number; multiplier: number }[];
	runningTotal: number;
};

export type BookEvent =
	| BookEventReveal
	| BookEventWinInfo
	| BookEventSetTotalWin
	| BookEventFreeSpinTrigger
	| BookEventUpdateFreeSpin
	| BookEventCreateBonusSnapshot
	| BookEventFinalWin
	| BookEventSetWin
	| BookEventFreeSpinEnd
	| BookEventUpdateGlobalMult
	| BookEventWinCap
	| BookEventTumbleBoard
	| BookEventUpdateTumbleWin
	| BookEventStarMultiplier
	| BookEventSymbolMultipliersCollected;

export type Bet = BetType<BookEvent>;
export type BookEventOfType<T> = Extract<BookEvent, { type: T }>;
export type BookEventContext = { bookEvents: BookEvent[] };
