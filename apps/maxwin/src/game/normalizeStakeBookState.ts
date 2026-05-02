/**
 * Normalizes Stake Engine / RGS book JSON into the camelCase + canonical `type` strings
 * that `bookEventHandlerMap` expects. Safe to run on already-canonical books (no-op shape-wise).
 *
 * Covers:
 * - snake_case event types (`star_multiplier` → `starMultiplier`)
 * - snake_case payload keys (`pre_star_win`, `exploding_symbols`, …)
 * - row coordinates: visible rows `0–3` → strip indices `1–4` where needed
 */
import _ from 'lodash';

import type { BookEvent, BookEventOfType } from './typesBookEvent';
import type { Position } from './types';

/** Canonical handler keys — must match `typesBookEvent` + `bookEventHandlerMap`. */
const CANONICAL_TYPES = new Set<string>([
	'reveal',
	'setTotalWin',
	'finalWin',
	'freeSpinTrigger',
	'updateFreeSpin',
	'setWin',
	'freeSpinEnd',
	'winInfo',
	'createBonusSnapshot',
	'updateGlobalMult',
	'wincap',
	'tumbleBoard',
	'updateTumbleWin',
	'starMultiplier',
	'symbolMultipliersCollected',
]);

const SNAKE_TO_CANONICAL: Record<string, string> = {
	reveal: 'reveal',
	set_total_win: 'setTotalWin',
	final_win: 'finalWin',
	free_spin_trigger: 'freeSpinTrigger',
	update_free_spin: 'updateFreeSpin',
	set_win: 'setWin',
	free_spin_end: 'freeSpinEnd',
	win_info: 'winInfo',
	create_bonus_snapshot: 'createBonusSnapshot',
	update_global_mult: 'updateGlobalMult',
	win_cap: 'wincap',
	tumble_board: 'tumbleBoard',
	update_tumble_win: 'updateTumbleWin',
	star_multiplier: 'starMultiplier',
	symbol_multipliers_collected: 'symbolMultipliersCollected',
};

function canonicalType(t: unknown): string {
	const s = typeof t === 'string' ? t : '';
	// Math/RGS emit `freeSpinRetrigger` for retriggers — same payload shape as initial `freeSpinTrigger`
	if (s === 'freeSpinRetrigger' || s === 'free_spin_retrigger') return 'freeSpinTrigger';
	if (CANONICAL_TYPES.has(s)) return s;
	return SNAKE_TO_CANONICAL[s] ?? s;
}

function num(v: unknown, fallback = 0): number {
	const n = Number(v);
	return Number.isFinite(n) ? n : fallback;
}

function bool(v: unknown): boolean | undefined {
	if (v === true || v === false) return v;
	if (v === 'true') return true;
	if (v === 'false') return false;
	return undefined;
}

/** Visible rows from math/RGS (no strip padding in payload). Client cascading reels use 6 slots: pad + 4 visible + pad. */
const REVEAL_VISIBLE_ROWS = 4;

function shallowCloneSymbolLike(sym: unknown): Record<string, unknown> {
	if (sym && typeof sym === 'object') {
		const o = { ...(sym as Record<string, unknown>) };
		if (typeof o.name === 'string') {
			let n = o.name.trim().toUpperCase();
			// Host layers sometimes emit full word; math-sdk uses `W`
			if (n === 'WILD') n = 'W';
			o.name = n;
		}
		return o;
	}
	return { name: 'PC' };
}

/**
 * Pad each reel from math/RGS visible `[row0..row3]` → client strip `[padTop, row0, row1, row2, row3, padBot]`
 * so indices 1–4 match winInfo / tumble `row` 1–4. Pads mirror adjacent visible cells (strip placeholders).
 * If the book already sends 6 cells, clone-only (already padded).
 */
export function padRevealBoardToStripSlots(board: unknown[][]): unknown[][] {
	return board.map((reel) => {
		if (!Array.isArray(reel)) return reel;
		if (reel.length === REVEAL_VISIBLE_ROWS + 2) {
			return reel.map((cell) => shallowCloneSymbolLike(cell));
		}
		if (reel.length !== REVEAL_VISIBLE_ROWS) return reel;
		const c = (i: number) => shallowCloneSymbolLike(reel[i]);
		return [shallowCloneSymbolLike(reel[0]), c(0), c(1), c(2), c(3), shallowCloneSymbolLike(reel[3])];
	});
}

/** Strip-visible indices are `1–4` (padding at 0 and 5). Math often sends `0–3`. */
export function normalizeBoardRowToStripIndex(row: unknown): number {
	const r = Number(row);
	if (!Number.isFinite(r)) return 1;
	if (r >= 1 && r <= 4) return Math.floor(r);
	if (r >= 0 && r <= 3) return Math.floor(r) + 1;
	return Math.min(4, Math.max(1, Math.floor(r)));
}

function normalizePosition(p: Record<string, unknown>): Position {
	return {
		reel: num(p.reel, 0),
		row: normalizeBoardRowToStripIndex(p.row ?? p.r ?? p.y),
	};
}

function normalizeStarLikeEntry(raw: unknown): { reel: number; row: number; multiplier: number } {
	const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	return {
		reel: num(o.reel, 0),
		row: normalizeBoardRowToStripIndex(o.row ?? o.r ?? o.y),
		multiplier: Math.max(
			1,
			num(
				o.multiplier ?? o.mult ?? o.m ?? o.value,
				1,
			),
		),
	};
}

/** math-sdk `game_executables`: each retained ST with mult>1 adds to `total_star_multiplier` (sum, not product). */
function sumStarMultipliersFromEntries(entries: { multiplier?: number }[]): number {
	let sum = 0;
	for (const e of entries) {
		const m = num(e?.multiplier, 0);
		if (m > 1) sum += m;
	}
	return sum;
}

/** math-sdk `symbolMultipliersCollected.runningTotal`: sum of badge multiplier values collected so far. */
function sumSymbolBadgeRunningTotal(entries: { multiplier?: number }[]): number {
	let sum = 0;
	for (const e of entries) {
		sum += Math.max(0, num(e?.multiplier, 0));
	}
	return sum;
}

function pickFirstArray(obj: Record<string, unknown>, keys: string[]): unknown[] | undefined {
	for (const k of keys) {
		const v = obj[k];
		if (Array.isArray(v)) return v as unknown[];
	}
	return undefined;
}

function normalizeStarMultiplier(raw: Record<string, unknown>): BookEventOfType<'starMultiplier'> {
	// Do not merge `symbolMultipliers` into `stars` — different semantics (badge collect vs retained ST).
	const starsArr =
		pickFirstArray(raw, ['stars', 'star_positions', 'retained_stars', 'retainedStars']) ?? [];

	const stars = starsArr.map((x) => normalizeStarLikeEntry(x));

	const symMult = pickFirstArray(raw, ['symbolMultipliers', 'symbol_multipliers']);
	const symbolMultipliers = symMult?.length
		? symMult.map((x) => normalizeStarLikeEntry(x))
		: undefined;

	const parsedTotal = num(raw.totalMultiplier ?? raw.total_multiplier, NaN);
	const derivedFromStars = sumStarMultipliersFromEntries(stars);
	const totalMultiplier =
		Number.isFinite(parsedTotal) && parsedTotal > 1
			? parsedTotal
			: derivedFromStars > 1
				? derivedFromStars
				: Math.max(1, Number.isFinite(parsedTotal) ? parsedTotal : 1);

	const preStarWin = num(raw.preStarWin ?? raw.pre_star_win, 0);
	const finalFromPayload = num(raw.finalWin ?? raw.final_win, NaN);
	const impliedFinal = preStarWin > 0 && totalMultiplier > 0 ? preStarWin * totalMultiplier : preStarWin;
	const finalWin = Number.isFinite(finalFromPayload) ? finalFromPayload : impliedFinal;
	const capped = bool(raw.starBoostCapped ?? raw.star_boost_capped);

	return {
		index: num(raw.index, 0),
		type: 'starMultiplier',
		stars,
		...(symbolMultipliers?.length ? { symbolMultipliers } : {}),
		totalMultiplier,
		preStarWin,
		finalWin,
		...(capped !== undefined ? { starBoostCapped: capped } : {}),
	};
}

function normalizeSymbolMultipliersCollected(
	raw: Record<string, unknown>,
): BookEventOfType<'symbolMultipliersCollected'> {
	const collectedRaw =
		pickFirstArray(raw, ['collected', 'symbols', 'multiplier_collect', 'multipliers']) ?? [];
	const collected = collectedRaw.map((x) => normalizeStarLikeEntry(x));

	const rtRaw = raw.runningTotal ?? raw.running_total;
	let runningTotal: number;
	if (rtRaw !== undefined && rtRaw !== null && rtRaw !== '') {
		const n = Number(rtRaw);
		runningTotal = Number.isFinite(n)
			? n
			: collected.length
				? sumSymbolBadgeRunningTotal(collected)
				: 0;
	} else {
		runningTotal = collected.length ? sumSymbolBadgeRunningTotal(collected) : 0;
	}

	return {
		index: num(raw.index, 0),
		type: 'symbolMultipliersCollected',
		collected,
		runningTotal,
	};
}

/** Same cell can appear twice if RGS merges wins; client rebuild must count explosions once per reel cell. */
function dedupeExplodingPositions(positions: Position[]): Position[] {
	const seen = new Set<string>();
	const out: Position[] = [];
	for (const p of positions) {
		const key = `${p.reel}_${p.row}`;
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(p);
	}
	return out;
}

function normalizeTumbleBoard(raw: Record<string, unknown>): BookEventOfType<'tumbleBoard'> {
	const boom =
		pickFirstArray(raw, ['explodingSymbols', 'exploding_symbols', 'exploding']) ?? [];
	const explodingSymbols = dedupeExplodingPositions(
		boom.map((x) =>
			normalizePosition((x && typeof x === 'object' ? x : {}) as Record<string, unknown>),
		),
	);

	const ns = pickFirstArray(raw, ['newSymbols', 'new_symbols']);
	const newSymbols = Array.isArray(ns)
		? (ns as BookEventOfType<'tumbleBoard'>['newSymbols'])
		: [];

	return {
		index: num(raw.index, 0),
		type: 'tumbleBoard',
		explodingSymbols,
		newSymbols,
	};
}

function normalizeUpdateTumbleWin(raw: Record<string, unknown>): BookEventOfType<'updateTumbleWin'> {
	return {
		index: num(raw.index, 0),
		type: 'updateTumbleWin',
		amount: num(raw.amount ?? raw.win ?? raw.total, 0),
	};
}

function normalizeWinInfo(raw: Record<string, unknown>): BookEventOfType<'winInfo'> {
	const winsRaw = pickFirstArray(raw, ['wins', 'win_groups']) ?? [];
	const wins = winsRaw.map((w) => {
		const o = (w && typeof w === 'object' ? w : {}) as Record<string, unknown>;
		const positionsRaw = pickFirstArray(o, ['positions', 'cells']) ?? [];
		const meta = (o.meta && typeof o.meta === 'object' ? o.meta : {}) as Record<string, unknown>;
		return {
			symbol: (o.symbol ?? o.sym ?? 'H1') as BookEventOfType<'winInfo'>['wins'][0]['symbol'],
			kind: num(o.kind ?? o.count ?? o.n, 0),
			win: num(o.win ?? o.amount, 0),
			positions: positionsRaw.map((p) =>
				normalizePosition((p && typeof p === 'object' ? p : {}) as Record<string, unknown>),
			),
			meta: {
				lineIndex: num(meta.lineIndex ?? meta.line_index, -1),
				multiplier: num(meta.multiplier ?? meta.mult, 0),
				winWithoutMult: num(meta.winWithoutMult ?? meta.win_without_mult, 0),
				globalMult: num(meta.globalMult ?? meta.global_mult, 1),
				lineMultiplier: num(meta.lineMultiplier ?? meta.line_multiplier, 0),
			},
		};
	});

	return {
		index: num(raw.index, 0),
		type: 'winInfo',
		totalWin: num(raw.totalWin ?? raw.total_win, 0),
		wins,
	};
}

function normalizeReveal(raw: Record<string, unknown>): BookEventOfType<'reveal'> {
	const boardRaw = Array.isArray(raw.board) ? (raw.board as unknown[][]) : [];
	const board = padRevealBoardToStripSlots(boardRaw) as BookEventOfType<'reveal'>['board'];
	const paddingPositions = (Array.isArray(raw.paddingPositions)
		? raw.paddingPositions
		: Array.isArray(raw.padding_positions)
			? raw.padding_positions
			: []) as number[];
	const anticipation = (Array.isArray(raw.anticipation) ? raw.anticipation : []) as number[];
	const gameType = (raw.gameType ?? raw.game_type ?? 'basegame') as BookEventOfType<'reveal'>['gameType'];
	const errorOverlay = raw.errorOverlay ?? raw.error_overlay;

	return {
		index: num(raw.index, 0),
		type: 'reveal',
		board,
		paddingPositions,
		anticipation,
		gameType,
		...(errorOverlay && typeof errorOverlay === 'object'
			? {
					errorOverlay: errorOverlay as BookEventOfType<'reveal'>['errorOverlay'],
				}
			: {}),
	};
}

function normalizeFreeSpinTrigger(raw: Record<string, unknown>): BookEventOfType<'freeSpinTrigger'> {
	const pos =
		pickFirstArray(raw, ['positions', 'scatter_positions', 'cells']) ?? [];
	return {
		index: num(raw.index, 0),
		type: 'freeSpinTrigger',
		totalFs: num(raw.totalFs ?? raw.total_fs ?? raw.free_spins, 0),
		positions: pos.map((p) =>
			normalizePosition((p && typeof p === 'object' ? p : {}) as Record<string, unknown>),
		),
	};
}

function normalizeGenericAmountIndex(
	raw: Record<string, unknown>,
	type: BookEvent['type'],
): BookEvent {
	const amountKeys = ['amount', 'win', 'total', 'value'];
	let amount = NaN;
	for (const k of amountKeys) {
		if (raw[k] !== undefined) {
			amount = num(raw[k], NaN);
			break;
		}
	}
	const winLevel = num(raw.winLevel ?? raw.win_level, NaN);
	const base = {
		index: num(raw.index, 0),
		type,
		...(Number.isFinite(amount) ? { amount } : {}),
		...(Number.isFinite(winLevel) ? { winLevel } : {}),
	};
	return base as BookEvent;
}

/**
 * Returns a deep-cloned, normalized book array. Mutating symbols inside `reveal.board` still affects
 * nested objects — callers should treat output as the authoritative round script for this client.
 */
export function normalizeStakeBookState(bookEvents: BookEvent[]): BookEvent[] {
	const cloned = _.cloneDeep(bookEvents) as Record<string, unknown>[];

	return cloned.map((ev) => {
		const t = canonicalType(ev.type);
		switch (t) {
			case 'starMultiplier':
				return normalizeStarMultiplier(ev);
			case 'symbolMultipliersCollected':
				return normalizeSymbolMultipliersCollected(ev);
			case 'tumbleBoard':
				return normalizeTumbleBoard(ev);
			case 'updateTumbleWin':
				return normalizeUpdateTumbleWin(ev);
			case 'winInfo':
				return normalizeWinInfo(ev);
			case 'reveal':
				return normalizeReveal(ev);
			case 'freeSpinTrigger':
				return normalizeFreeSpinTrigger(ev);
			case 'setTotalWin':
				return {
					index: num(ev.index, 0),
					type: 'setTotalWin',
					amount: num(ev.amount ?? ev.win ?? ev.total, 0),
				} as BookEvent;
			case 'finalWin':
				return {
					index: num(ev.index, 0),
					type: 'finalWin',
					amount: num(ev.amount ?? ev.win, 0),
				} as BookEvent;
			case 'setWin':
				return {
					index: num(ev.index, 0),
					type: 'setWin',
					amount: num(ev.amount ?? ev.win, 0),
					winLevel: num(ev.winLevel ?? ev.win_level, 0),
				} as BookEvent;
			case 'wincap':
				return {
					index: num(ev.index, 0),
					type: 'wincap',
					amount: num(ev.amount ?? ev.win, 0),
				} as BookEvent;
			case 'freeSpinEnd':
				return {
					index: num(ev.index, 0),
					type: 'freeSpinEnd',
					amount: num(ev.amount ?? ev.win, 0),
					winLevel: num(ev.winLevel ?? ev.win_level, 0),
				} as BookEvent;
			case 'updateFreeSpin':
				return {
					index: num(ev.index, 0),
					type: 'updateFreeSpin',
					amount: num(ev.amount ?? ev.current, 0),
					total: num(ev.total ?? ev.total_fs, 0),
				} as BookEvent;
			case 'updateGlobalMult':
				return {
					index: num(ev.index, 0),
					type: 'updateGlobalMult',
					multiplier: num(ev.multiplier ?? ev.mult, 1),
				} as BookEvent;
			case 'createBonusSnapshot':
				return {
					index: num(ev.index, 0),
					type: 'createBonusSnapshot',
					bookEvents: normalizeStakeBookState(
						(ev.bookEvents ?? ev.book_events ?? []) as BookEvent[],
					),
				} as BookEvent;
			default:
				return { ...ev, type: t } as BookEvent;
		}
	});
}
