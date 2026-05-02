/**
 * Runtime-only round state shared across UI components.
 *
 * This module is production-safe and independent from mock bet generation.
 */

export type ErrorOverlayConfig = {
	position: 'top' | 'bottom';
	heightPercent: number;
};

export type PartialWinRow = {
	symbol: string;
	count: number;
	multiplier: number;
	win: number;
};

export let lastErrorOverlay: ErrorOverlayConfig | null = null;

let _lastPartialWins: PartialWinRow[] = [];

export const getLastPartialWins = (): PartialWinRow[] => _lastPartialWins;

export const setLastPartialWins = (wins: PartialWinRow[]) => {
	_lastPartialWins = wins;
};

export const setLastErrorOverlay = (overlay: ErrorOverlayConfig | null) => {
	lastErrorOverlay = overlay;
};

export const resetRoundRuntimeState = () => {
	lastErrorOverlay = null;
	_lastPartialWins = [];
};

// ── Max Win blocking mechanism ──────────────────────────────────────────────
// setWin / wincap in MAXWIN bet mode await this; MaxWinEffect.handleContinue resolves it.
let _maxWinResolve: (() => void) | null = null;

export const isMaxWinDismissPending = (): boolean => _maxWinResolve !== null;

export const awaitMaxWinDismiss = (): Promise<void> =>
	new Promise<void>((resolve) => { _maxWinResolve = resolve; });

export const resolveMaxWin = () => {
	if (_maxWinResolve) {
		_maxWinResolve();
		_maxWinResolve = null;
	}
};

/** Failsafe if the win sheet never mounted (e.g. UI never showed Continue) */
export const forceResolveMaxWin = () => {
	resolveMaxWin();
};

export const getUncoveredRows = (overlay: ErrorOverlayConfig, numRows = 4): number[] => {
	const rowHeight = 1 / numRows;
	const coveredFraction = overlay.heightPercent;

	const uncovered: number[] = [];
	for (let row = 0; row < numRows; row++) {
		const rowTop = row * rowHeight;
		const rowBottom = rowTop + rowHeight;

		let covered = false;
		if (overlay.position === 'top') {
			covered = rowTop < coveredFraction;
		} else {
			covered = rowBottom > 1 - coveredFraction;
		}

		if (!covered) uncovered.push(row);
	}

	return uncovered;
};
