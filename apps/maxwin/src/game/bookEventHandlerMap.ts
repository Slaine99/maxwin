/**
 * MAX WIN - Book Event Handler Map
 * Handles RGS events with God Mode visual feedback
 */
const MAX_FREE_SPINS = 10;

import _ from 'lodash';

import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';
import { recordBookEvent, checkIsMultipleRevealEvents, type BookEventHandlerMap } from 'utils-book';
import { stateBet, stateBetDerived } from 'state-shared';
import { sequence } from 'utils-shared/sequence';

import { eventEmitter } from './eventEmitter';
import { playBookEvent } from './utils';
import { winLevelMap } from './winLevelMap';
import type { WinLevelData } from './winLevelMap';
import {
	lastErrorOverlay,
	resetRoundRuntimeState,
	setLastErrorOverlay,
	setLastPartialWins,
	awaitMaxWinDismiss,
	forceResolveMaxWin,
	isMaxWinDismissPending,
} from './roundRuntimeState';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import { BOARD_DIMENSIONS } from './constants';
import type { BookEvent, BookEventOfType, BookEventContext } from './typesBookEvent';
import type { Position, RawSymbol } from './types';

const MAX_WIN_SURFACE_IDS = new Set(['CG', 'H1']);

/**
 * Ways wins from RGS list every contributing cell per reel. Full positions must drive highlights /
 * explode parity with the book — never substitute a single “representative” row per reel here.
 *
 * This helper builds **one** left-to-right polyline for `WinLines.svelte` only: paying tile preferred,
 * then wild-like tiles, tie-break by proximity to the previous reel’s row.
 */
function dedupeWinPositions(positions: Position[]): Position[] {
	if (!positions?.length) return [];
	const seen = new Set<string>();
	const out: Position[] = [];
	for (const p of positions) {
		const k = `${p.reel}_${p.row}`;
		if (seen.has(k)) continue;
		seen.add(k);
		out.push(p);
	}
	return out;
}

function canonicalPayId(name: string): string {
	const u = String(name ?? '')
		.trim()
		.toUpperCase();
	const m: Record<string, string> = {
		H1: 'CG',
		CG: 'CG',
		H2: 'OS',
		OS: 'OS',
		H3: 'OE',
		OE: 'OE',
		H4: 'SR',
		SR: 'SR',
		H5: 'LM',
		LM: 'LM',
		L1: 'AI',
		AI: 'AI',
		L2: 'GC',
		GC: 'GC',
		L3: 'PC',
		PC: 'PC',
		CC: 'CC',
		DN: 'DN',
		W: 'W',
		WILD: 'W',
		ST: 'ST',
		S: 'S',
	};
	return m[u] ?? u;
}

function isWildLikeName(name: string): boolean {
	const id = canonicalPayId(name);
	return id === 'W' || id === 'ST';
}

function rawNameAtStrip(reel: number, stripRow: number): string {
	return String(
		stateGame.board[reel]?.reelState?.symbols[stripRow]?.rawSymbol?.name ?? '',
	)
		.trim()
		.toUpperCase();
}

function compactWaysPositionsForVisual(winPositions: Position[], winSymbol: string): Position[] {
	const board = stateGame.board;
	if (!winPositions?.length || !board?.length) return winPositions;
	// Full-grid wins (e.g. screen-wide MAX WIN) must keep every cell for correct FX / timing.
	if (winPositions.length >= BOARD_DIMENSIONS.x * BOARD_DIMENSIONS.y) return winPositions;

	const byReel = new Map<number, Position[]>();
	for (const p of winPositions) {
		const arr = byReel.get(p.reel) ?? [];
		arr.push(p);
		byReel.set(p.reel, arr);
	}
	const reelsAsc = [...byReel.keys()].sort((a, b) => a - b);
	const winId = canonicalPayId(winSymbol);

	const firstReel = reelsAsc[0];
	let prevRow = 1;
	const out: Position[] = [];

	for (const reel of reelsAsc) {
		const cells = byReel.get(reel)!;
		const useProximity = reel !== firstReel;
		type Scored = { p: Position; tier: number; dist: number };
		const scored: Scored[] = cells.map((p) => {
			const nm = rawNameAtStrip(p.reel, p.row);
			const id = canonicalPayId(nm);
			const paysTile = id === winId;
			const wildTile = isWildLikeName(nm);
			const tier = paysTile ? 0 : wildTile ? 1 : 9;
			// Distance from an unrelated reel's row (winPositions order is not guaranteed) forces fake
			// "horizontal" paths and wrong picks — only zig-zag from reel 1 onward.
			const dist = useProximity ? Math.abs(p.row - prevRow) : 0;
			return { p, tier, dist };
		});
		scored.sort((a, b) => a.tier - b.tier || a.dist - b.dist || a.p.row - b.p.row);
		const best = scored[0];
		if (!best || best.tier > 1) {
			const p = [...cells].sort((a, b) => a.row - b.row)[0];
			if (p) {
				out.push(p);
				prevRow = p.row;
			}
			continue;
		}
		out.push(best.p);
		prevRow = best.p.row;
	}

	return out.length ? out : winPositions;
}

/** Visible reel slice: padded strip [pad][4 rows][pad] or flat [4 rows] from RGS. */
function collectVisibleCells(board: RawSymbol[][] | undefined): RawSymbol[] | null {
	if (!board || board.length < BOARD_DIMENSIONS.x) return null;
	const out: RawSymbol[] = [];
	for (let reel = 0; reel < BOARD_DIMENSIONS.x; reel++) {
		const col = board[reel];
		if (!col?.length) return null;
		const visible =
			col.length >= 5 ? col.slice(1, 5) : col.length === 4 ? col.slice(0, 4) : null;
		if (!visible || visible.length !== BOARD_DIMENSIONS.y) return null;
		for (const cell of visible) {
			if (!cell) return null;
			out.push(cell);
		}
	}
	return out.length === BOARD_DIMENSIONS.x * BOARD_DIMENSIONS.y ? out : null;
}

/** True when every visible cell is Crown Glitch / max-win art — must never become `S`. */
function isFullVisibleBoardMaxWinSymbols(board: RawSymbol[][] | undefined): boolean {
	const cells = collectVisibleCells(board);
	if (!cells) return false;
	return cells.every((c) => MAX_WIN_SURFACE_IDS.has(c.name));
}

/** Math sometimes echoes literal `S` on a board that is otherwise all Crown Glitch — fix in place. */
const MIN_DOMINANT_MAX_WIN_CELLS = 18;
const MAX_STRAY_LITERAL_SCATTER = 2;

function normalizeDominantMaxWinLiteralScatters(cells: RawSymbol[] | null | undefined): void {
	if (!cells?.length) return;

	let mw = 0;
	let s = 0;
	for (const cell of cells) {
		const n = cell.name;
		if (n === 'S') s++;
		else if (MAX_WIN_SURFACE_IDS.has(n)) mw++;
		else return;
	}
	if (s === 0 || mw < MIN_DOMINANT_MAX_WIN_CELLS) return;
	if (mw + s !== cells.length) return;
	if (s > MAX_STRAY_LITERAL_SCATTER) return;

	let h1 = 0;
	let cg = 0;
	for (const cell of cells) {
		if (cell.name === 'H1') h1++;
		else if (cell.name === 'CG') cg++;
	}
	const canonical: 'H1' | 'CG' = h1 >= cg ? 'H1' : 'CG';

	for (const cell of cells) {
		if (cell.name === 'S') cell.name = canonical;
	}
}

function normalizeLiteralScatterOnMaxWinDominantBoard(bookEvent: BookEventOfType<'reveal'>): void {
	if (bookEvent.gameType !== 'basegame' && bookEvent.gameType !== 'freegame') return;
	normalizeDominantMaxWinLiteralScatters(collectVisibleCells(bookEvent.board));
}

/** Same rule as reveal normalization after a tumble rebuild (server `newSymbols` can echo `S`). */
function normalizeLiteralScatterOnLiveReelsAfterTumble(): void {
	if (stateGame.gameType !== 'basegame' && stateGame.gameType !== 'freegame') return;
	const cells: RawSymbol[] = [];
	for (let reel = 0; reel < stateGame.board.length; reel++) {
		const symbols = stateGame.board[reel]?.reelState.symbols;
		if (!symbols || symbols.length < 5) return;
		for (let row = 1; row <= 4; row++) {
			const raw = symbols[row]?.rawSymbol;
			if (!raw) return;
			cells.push(raw);
		}
	}
	if (cells.length !== BOARD_DIMENSIONS.x * BOARD_DIMENSIONS.y) return;
	normalizeDominantMaxWinLiteralScatters(cells);
}

/**
 * RGS may use the max-win symbol id (CG / H1) for board cells that are actually bonus-entry scatters.
 * When the next event is `freeSpinTrigger`, rewrite those cells to `S` so reels use the optimized
 * scatter sheet (not `maxwin_symbol_sheet.json`).
 */
function coerceFreeSpinTriggerScattersToS(
	bookEvent: BookEventOfType<'reveal'>,
	bookEvents: BookEvent[],
): void {
	if (bookEvent.gameType !== 'basegame' || !bookEvent.board?.length) return;
	// 750× spin uses maxwin_symbol_sheet for CG/H1 — never downgrade to scatter for a bogus bonus edge.
	if (stateBet.activeBetModeKey === 'MAXWIN') return;
	// Full-screen max win (20× Crown Glitch): same rule even if the book lists a stray freeSpinTrigger next.
	if (isFullVisibleBoardMaxWinSymbols(bookEvent.board)) return;
	const i = bookEvents.findIndex((e) => e.index === bookEvent.index);
	if (i < 0) return;
	const next = bookEvents[i + 1] as BookEventOfType<'freeSpinTrigger'> | undefined;
	if (next?.type !== 'freeSpinTrigger' || !next.positions?.length) return;

	for (const pos of next.positions) {
		const reel = bookEvent.board[pos.reel];
		if (!reel) continue;
		// `row` is either strip index 1–4 (common from math) or visible row 0–3 (see mock payline positions)
		const stripIndex =
			pos.row >= 1 && pos.row <= 4
				? pos.row
				: pos.row + 1;
		const cell: RawSymbol | undefined = reel[stripIndex];
		if (cell && (cell.name === 'CG' || cell.name === 'H1')) {
			cell.name = 'S';
		}
	}
}

/**
 * RGS sometimes emits setTotalWin / updateTumbleWin after starMultiplier with a pre–star amount,
 * which overwrote the multiplied total. Never reduce the running book win within the same round
 * (new spin zeroes this in the actor first).
 */
function toFiniteBookAmount(n: unknown, fallback: number = 0): number {
	const v = Number(n);
	return Number.isFinite(v) ? v : fallback;
}

function mergeWinBookAmountMonotonic(incoming: number) {
	const n = toFiniteBookAmount(incoming, NaN);
	if (!Number.isFinite(n) || n < 0) return;
	const prev = toFiniteBookAmount(stateBet.winBookEventAmount, 0);
	stateBet.winBookEventAmount = Math.max(n, prev);
}

/**
 * RGS/JSON may use snake_case or omit/under-report finalWin; Math.max(undefined, x) is NaN and
 * nukes the HUD. Reconcile with preStarWin × totalMultiplier (see math `game_executables.py`).
 * When `starBoostCapped` is true, `finalWin` may equal `preStarWin` at wincap — must not replace with
 * pre×mult. If mult > 1 but RGS echoes `preStarWin` as final (often omitted flag), apply implied pre×mult.
 */
function resolveStarMultiplierFinalBookAmount(
	preStarWin: number,
	totalMultiplier: number,
	finalWinFromRgs: number,
	starBoostCapped: boolean | undefined,
): number {
	const pre = toFiniteBookAmount(preStarWin, 0);
	const mult = toFiniteBookAmount(totalMultiplier, 0);
	const fromRgs = toFiniteBookAmount(finalWinFromRgs, NaN);
	const implied = pre > 0 && mult > 0 ? pre * mult : 0;

	if (!Number.isFinite(fromRgs) || fromRgs <= 0) {
		return implied > 0 ? implied : pre;
	}
	// No boost: trust server
	if (pre <= 0 || mult <= 1) {
		return fromRgs;
	}
	if (starBoostCapped) {
		return fromRgs;
	}
	// RGS under-reported (final below tumble total) or echoed pre as final — use pre×mult
	if (fromRgs < pre) {
		return implied > 0 ? implied : fromRgs;
	}
	// finalWin echoed pre while multiplier still applies — trust implied when higher (non‑cap paths only)
	if (fromRgs === pre && mult > 1 && implied > fromRgs) {
		return implied > 0 ? implied : fromRgs;
	}
	// Server sometimes echoes a conservative total — prefer tumble × stars when strictly higher (non‑cap paths).
	if (!starBoostCapped && mult > 1 && implied > fromRgs && Number.isFinite(fromRgs)) {
		return implied;
	}
	return fromRgs;
}

function totalStarMultFromPayload(
	stars: { multiplier?: number }[] | undefined,
	parsed: number,
): number {
	/** math-sdk `game_executables`: sums ST badges then `pre_star_win * total_star_multiplier`. */
	const fromBook = toFiniteBookAmount(parsed, 0);
	if (fromBook > 1) return fromBook;
	let sum = 0;
	if (Array.isArray(stars)) {
		for (const s of stars) {
			const m = toFiniteBookAmount(s?.multiplier, 0);
			if (m > 1) sum += m;
		}
	}
	return sum > 1 ? sum : fromBook;
}

/** 750× mode: real Continue sheet; base game: no sheet, only a short beat so the book does not block forever. */
async function waitForMaxWinCapPresentation() {
	if (stateBet.activeBetModeKey === 'MAXWIN') {
		const to = setTimeout(() => {
			if (isMaxWinDismissPending()) {
				console.warn(
					'[book] max win cap: Continue not pressed after 60s — unblocking (check MaxWinEffect / RGS setWin|wincap).',
				);
				forceResolveMaxWin();
			}
		}, 60_000);
		try {
			await awaitMaxWinDismiss();
		} finally {
			clearTimeout(to);
		}
	} else {
		await new Promise((r) => setTimeout(r, 2800));
	}
}

// Play win level sounds with God Mode enhancements
const winLevelSoundsPlay = ({
	winLevelData,
	amount,
	suppressMaxWinPresentation = false,
}: {
	winLevelData: WinLevelData;
	amount?: number;
	/** Base-game line win 5000x+ is still "max" tier, but a following freeSpinTrigger in the same book
	 *  should use the scatter intro — do not run full-screen max win / maxWinTriggered / block the book. */
	suppressMaxWinPresentation?: boolean;
}) => {
	if (winLevelData?.alias === 'max' && !suppressMaxWinPresentation) {
		// MAX WIN / cap — do not call uiHide (can hide the whole Stake/embedded game layer and
		// prevent MaxWinEffect’s Continue from ever appearing; MaxWinEffect only mounts in 750× mode).
		setLastErrorOverlay(null);
		const a = amount ?? 0;
		// amount first so MaxWinEffect always has a value before the animation edge event
		eventEmitter.broadcast({ type: 'maxWinTriggered', amount: a });
		eventEmitter.broadcast({ type: 'maxWinAnimation', amount: a });
		return;
	}

	// "Max" tier win that leads into a scatter bonus: keep SFX/BGM celebratory but not the cap presentation
	if (winLevelData?.alias === 'max' && suppressMaxWinPresentation) {
		const tier = winLevelMap['5']; // regular path caps at SUPER — no MEGA / epic stinger here
		if (tier?.sound?.sfx) {
			eventEmitter.broadcast({ type: 'soundOnce', name: tier.sound.sfx });
		}
		if (tier?.sound?.bgm) {
			eventEmitter.broadcast({ type: 'soundMusic', name: tier.sound.bgm });
		}
		return;
	}

	// Non-max wins: play sound events (mapped via Sound.svelte)
	if (winLevelData?.sound?.sfx) {
		eventEmitter.broadcast({ type: 'soundOnce', name: winLevelData.sound.sfx });
	}
	if (winLevelData?.sound?.bgm) {
		eventEmitter.broadcast({ type: 'soundMusic', name: winLevelData.sound.bgm });
	}
};

// Stop win level sounds and reset state
const winLevelSoundsStop = () => {
	if (stateGame.gameType === 'freegame') {
		eventEmitter.broadcast({ type: 'soundMusic', name: 'bgm_system_override' });
	} else {
		eventEmitter.broadcast({ type: 'soundMusic', name: 'bgm_main' });
	}
	eventEmitter.broadcastAsync({ type: 'uiShow' });
};

// Animate winning symbols
const animateSymbols = async ({ positions }: { positions: Position[] }) => {
	eventEmitter.broadcast({ type: 'boardShow' });
	await eventEmitter.broadcastAsync({
		type: 'boardWithAnimateSymbols',
		symbolPositions: positions,
	});
};

// Running total across cascading wins within a single spin
let spinRunningTotal = 0;
/** Pool total from last `freeSpinTrigger` / `updateFreeSpin` — retriggers add `totalFs − prev`. */
let lastKnownFreeSpinTotal = 0;
/** Cumulative tumble win from last `updateTumbleWin` (same round) — used to emit per-step increments for UI */
let prevTumbleWinCumulativeForUi = 0;
// Track highest win tier shown during cascade chain (per spin)
let highestShownTierLevel = 0;
// Highest win *level* (map key) that already played the character money-shoot in this round
let lastMoneyShootWinLevel = 0;

/** Base game at normal bet: never present MEGA or higher as a separate tier — cap at SUPER WIN (map key 5). */
const REGULAR_SPIN_SUPER_CAP = 5;

const isRegularBaseGameSpin = () =>
	stateGame.gameType === 'basegame' && stateBet.activeBetModeKey !== 'MAXWIN';

/** Win tier data for banners / SFX / HUD when not on the true max-win (blocking) path. */
const capRegularSpinPresentation = (
	raw: WinLevelData | undefined,
	bookWinLevelKey: number,
	isTrueMaxWinPath: boolean,
): WinLevelData | undefined => {
	if (!raw || isTrueMaxWinPath) return raw;
	if (!isRegularBaseGameSpin()) return raw;
	if (bookWinLevelKey > REGULAR_SPIN_SUPER_CAP) {
		return winLevelMap[String(REGULAR_SPIN_SUPER_CAP)];
	}
	return raw;
};

const isBigSuperMegaWinTier = (d: WinLevelData | undefined) =>
	!!d && (d.type === 'big' || d.type === 'mega');

/**
 * Map win÷total-stake (book cents / (betCost×100)) to BIG/SUPER/MEGA banner tier using `winLevelMap`
 * entries that define `displayName` + `minMultiplier` (keys 4–6). Same math as server thresholds.
 */
function celebrationBannerLevelFromBetMultiplier(betMultiplier: number): number {
	let level = 0;
	const tierLevelsDesc = Object.keys(winLevelMap)
		.map((k) => Number(k))
		.filter((n) => Number.isFinite(n))
		.sort((a, b) => b - a);
	for (const lvl of tierLevelsDesc) {
		const data = winLevelMap[String(lvl)];
		if (!data?.displayName) continue;
		if (betMultiplier >= data.minMultiplier) {
			level = lvl;
			break;
		}
	}
	return level;
}

/** Check if spinRunningTotal crossed a new win tier threshold (BIG/SUPER/MEGA) and trigger celebration */
async function checkCascadeWinTier() {
	// Tier overlays + money-shoot: base game + free spins (not MAX WIN spin bet mode)
	if (stateGame.gameType !== 'basegame' && stateGame.gameType !== 'freegame') return;
	if (stateBet.activeBetModeKey === 'MAXWIN') return;
	const stakeBookUnits = stateBetDerived.betCost() * BOOK_AMOUNT_MULTIPLIER;
	if (!(stakeBookUnits > 0)) return;
	const betMultiplier = spinRunningTotal / stakeBookUnits;
	const currentTierLevel = celebrationBannerLevelFromBetMultiplier(betMultiplier);
	const currentTierData = currentTierLevel ? winLevelMap[String(currentTierLevel)] : undefined;
	if (!currentTierData?.displayName) return;

	if (currentTierLevel > highestShownTierLevel) {
		highestShownTierLevel = currentTierLevel;

		if (isBigSuperMegaWinTier(currentTierData) && currentTierLevel > lastMoneyShootWinLevel) {
			lastMoneyShootWinLevel = currentTierLevel;
			await eventEmitter.broadcastAsync({
				type: 'winTierPlayMoneyShoot',
				winLevelData: currentTierData,
				amount: spinRunningTotal,
			});
		}
		await eventEmitter.broadcastAsync({
			type: 'winTierCelebration',
			winLevelData: currentTierData,
			amount: spinRunningTotal,
		});
	}
}

export const bookEventHandlerMap: BookEventHandlerMap<BookEvent, BookEventContext> = {
	// Board reveal
	reveal: async (bookEvent: BookEventOfType<'reveal'>, { bookEvents }: BookEventContext) => {
		const isBonusGame = checkIsMultipleRevealEvents({ bookEvents });
		if (isBonusGame) {
			eventEmitter.broadcast({ type: 'stopButtonEnable' });
			recordBookEvent({ bookEvent });
		}

		// Literal `S` on an otherwise Crown Glitch–dominant grid first; then CG/H1→`S` for real bonus entry
		// (order matters — normalizing after coercion would erase intentional scatters).
		normalizeLiteralScatterOnMaxWinDominantBoard(bookEvent);
		coerceFreeSpinTriggerScattersToS(bookEvent, bookEvents);

		stateGame.gameType = bookEvent.gameType;
		resetRoundRuntimeState();
		spinRunningTotal = 0;
		prevTumbleWinCumulativeForUi = 0;
		highestShownTierLevel = 0;
		lastMoneyShootWinLevel = 0;
		stateGame.scatterCounter = 0;
		if (bookEvent.gameType === 'basegame') {
			lastKnownFreeSpinTotal = 0;
		}
		if (bookEvent.errorOverlay) {
			setLastErrorOverlay(bookEvent.errorOverlay);
			eventEmitter.broadcast({ type: 'errorOverlayReady' });
		}
		
		// Update God Mode intensity based on game type
		if (bookEvent.gameType === 'freegame') {
			stateGame.godMode.overrideIntensity = 0.5;
			eventEmitter.broadcast({ type: 'systemStateUpdate', state: 'override' });
		}
		
		await stateGameDerived.enhancedBoard.spin({ revealEvent: bookEvent });

		// Brief pause after symbols land — let the player see the full board before win evaluation
		await new Promise(r => setTimeout(r, 400));

		// During free spins: pause briefly when scatter(s) landed so player can see them
		if (stateGame.gameType === 'freegame' && stateGame.scatterCounter > 0) {
			eventEmitter.broadcast({ type: 'scatterLand' });
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_system_override_trigger' });
			await new Promise((r) => setTimeout(r, 1000));
			eventEmitter.broadcast({ type: 'winHighlightClear' });
		}

		eventEmitter.broadcast({ type: 'soundScatterCounterClear' });
	},

	// Win information — show win lines + animate winning symbols
	winInfo: async (bookEvent: BookEventOfType<'winInfo'>) => {
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_winlevel_small' });
		
		// Increment win streak for God Mode
		stateGame.godMode.winStreak++;

		// Populate partial win state so UI can show character animation + calculation
		setLastPartialWins(bookEvent.wins.map((w) => ({
			symbol: w.symbol,
			count: w.kind,
			multiplier: w.meta?.multiplier ?? 0,
			win: w.win,
		})));

		await sequence(bookEvent.wins, async (win: any) => {
			// RGS positions are authoritative — highlight every book cell (compact path is win-line only).
			const highlightPositions = dedupeWinPositions(win.positions ?? []);
			const linePositions = compactWaysPositionsForVisual(highlightPositions, win.symbol);

			for (const pos of highlightPositions) {
				const reel = stateGame.board[pos.reel];
				if (reel?.reelState.symbols[pos.row]) {
					reel.reelState.symbols[pos.row].symbolState = 'win';
				}
			}

			spinRunningTotal += win.win;

			const kindNum = Number(win.kind);
			const matchReels =
				Number.isFinite(kindNum) && kindNum > 0 ? kindNum : linePositions.length;

			eventEmitter.broadcast({
				type: 'winLineShow',
				positions: linePositions,
				symbol: win.symbol,
				lineIndex: win.meta?.lineIndex ?? -1,
				matchCount: matchReels,
			});

			eventEmitter.broadcast({
				type: 'winInfoReveal',
				symbol: win.symbol,
				kind: win.kind,
				win: win.win,
				multiplier: win.meta?.multiplier ?? 0,
				runningTotal: spinRunningTotal,
			});
			await animateSymbols({ positions: highlightPositions });
		});

		// Collect all winning positions
		const allWinPositions = bookEvent.wins.flatMap((w: any) => w.positions);
		
		// Check if this cascade crossed a new win tier threshold (BIG/SUPER/MEGA)
		await checkCascadeWinTier();

		// Gold overlay near reels: show **increment this tumble wave** (HUD WIN stays cumulative).
		// Keeps prevTumbleWinCumulativeForUi aligned with updateTumbleWin so we never double-fire when both exist.
		const waveIncFromLines = spinRunningTotal - prevTumbleWinCumulativeForUi;
		if (waveIncFromLines > 0) {
			prevTumbleWinCumulativeForUi = spinRunningTotal;
			eventEmitter.broadcast({
				type: 'tumbleWinIncremental',
				incremental: waveIncFromLines,
				cumulative: spinRunningTotal,
			});
		}

		// Skip disappear for MAX WIN (all 20 positions) and maxwin mode
		const isFullBoard = allWinPositions.length >= 20;
		const isMaxwin = stateBet.activeBetModeKey === 'MAXWIN';
		
		if (!isFullBoard && !isMaxwin) {
			// Pause to let the win highlight linger before cascade starts
			await new Promise(r => setTimeout(r, 800));
		}
		
		// Clear win lines before cascade
		eventEmitter.broadcast({ type: 'winLineClear' });
	},

	// Tumble cascade — deterministic: remove winning symbols, gravity-drop survivors, fill from server data
	// (Formerly skipped in MAXWIN bet mode; that left the board stale so repeated winInfo could look
	// like the "same" pattern and star math never lined up with visible symbols when the RGS tumbles.)
	tumbleBoard: async (bookEvent: BookEventOfType<'tumbleBoard'>) => {
		// 1. Disappear winning symbols with a quick fade
		eventEmitter.broadcast({
			type: 'winSymbolsDisappear',
			symbolPositions: bookEvent.explodingSymbols,
		});
		await new Promise(r => setTimeout(r, 280));

		// 2. Deterministic board rebuild per column using server data
		// Visible rows are indices 1-4 (0 and 5 are padding in the client symbol array).
		//
		// math-sdk `GameConfig.include_padding` for MAX WIN is **False**: `new_symbols_from_tumble`
		// lists **only** strip-drawn replacements — length === exploding count (no leading pad row).
		// With `include_padding` True, payload is longer: [newTopPad, ...stripSymbols] and old client
		// padding enters the visible column at the bottom.
		const VISIBLE_START = 1;
		const VISIBLE_END = 4;
		const dropDistances: Record<string, number> = {};

		for (let reel = 0; reel < stateGame.board.length; reel++) {
			const reelState = stateGame.board[reel]?.reelState;
			if (!reelState) continue;

			// Exploding rows for this reel (values 1-4, already in client coords from server)
			const explodingRows = new Set(
				bookEvent.explodingSymbols
					.filter(p => p.reel === reel)
					.map(p => p.row)
			);

			const numExploding = explodingRows.size;
			if (numExploding === 0) continue;

			const symbols = reelState.symbols;
			const serverNewSyms = bookEvent.newSymbols[reel] || [];

			const survivors: { rawSymbol: typeof symbols[0]['rawSymbol']; oldRow: number }[] = [];
			for (let row = VISIBLE_START; row <= VISIBLE_END; row++) {
				if (!explodingRows.has(row) && symbols[row]) {
					survivors.push({ rawSymbol: { ...symbols[row].rawSymbol }, oldRow: row });
				}
			}

			const usePaddedNsftLayout = serverNewSyms.length > numExploding;

			const assignStripColumnFromIncoming = (incomingTopFirst: typeof symbols[0]['rawSymbol'][]) => {
				if (incomingTopFirst.length !== numExploding) return false;
				if (incomingTopFirst.length + survivors.length !== VISIBLE_END - VISIBLE_START + 1) return false;
				for (let i = 0; i < incomingTopFirst.length; i++) {
					const targetRow = VISIBLE_START + i;
					symbols[targetRow].rawSymbol = incomingTopFirst[i];
					symbols[targetRow].symbolState = 'idle' as any;
					dropDistances[`${reel}_${targetRow}`] = incomingTopFirst.length + 1 - i;
				}
				for (let i = 0; i < survivors.length; i++) {
					const targetRow = VISIBLE_START + incomingTopFirst.length + i;
					symbols[targetRow].rawSymbol = survivors[i].rawSymbol;
					symbols[targetRow].symbolState = 'idle' as any;
					const dropDist = targetRow - survivors[i].oldRow;
					if (dropDist > 0) {
						dropDistances[`${reel}_${targetRow}`] = dropDist;
					}
				}
				symbols[0].rawSymbol = { ...symbols[VISIBLE_START].rawSymbol };
				symbols[5].rawSymbol = { ...symbols[VISIBLE_END].rawSymbol };
				return true;
			};

			// Unpadded math-sdk: list length === exploding count; strip-draw order may be reversed by host layer.
			if (!usePaddedNsftLayout && serverNewSyms.length === numExploding) {
				const rawSyms = serverNewSyms.map((s) => ({ ...s }));
				const reversed = [...rawSyms].reverse();
				if (assignStripColumnFromIncoming(reversed)) continue;
				if (assignStripColumnFromIncoming(rawSyms)) {
					console.warn(
						`[book] tumbleBoard reel ${reel}: matched newSymbols without reverse — check RGS strip order vs math-sdk`,
					);
					continue;
				}
			}

			if (!usePaddedNsftLayout && serverNewSyms.length > 0) {
				console.warn(
					`[book] tumbleBoard reel ${reel}: unpadded layout mismatch (exploding=${numExploding}, new=${serverNewSyms.length}, survivors=${survivors.length}) — using padded fallback`,
				);
			}

			// Padded strip math / extra pad row in payload
			const oldPadRaw = { ...symbols[0].rawSymbol };

			if (serverNewSyms.length > 0) {
				symbols[0].rawSymbol = { ...serverNewSyms[0] };
			}

			const visibleNew: typeof symbols[0]['rawSymbol'][] = [];
			for (let i = 1; i < serverNewSyms.length; i++) {
				visibleNew.push({ ...serverNewSyms[i] });
			}
			visibleNew.push(oldPadRaw);

			for (let i = 0; i < visibleNew.length; i++) {
				const targetRow = VISIBLE_START + i;
				if (targetRow > VISIBLE_END) break;
				symbols[targetRow].rawSymbol = visibleNew[i];
				symbols[targetRow].symbolState = 'idle' as any;
				dropDistances[`${reel}_${targetRow}`] = visibleNew.length + 1 - i;
			}

			for (let i = 0; i < survivors.length; i++) {
				const targetRow = VISIBLE_START + visibleNew.length + i;
				if (targetRow > VISIBLE_END) break;
				symbols[targetRow].rawSymbol = survivors[i].rawSymbol;
				symbols[targetRow].symbolState = 'idle' as any;
				const dropDist = targetRow - survivors[i].oldRow;
				if (dropDist > 0) {
					dropDistances[`${reel}_${targetRow}`] = dropDist;
				}
			}
		}

		normalizeLiteralScatterOnLiveReelsAfterTumble();

		// 3. Animate the drop
		eventEmitter.broadcast({ type: 'tumbleDrop', dropDistances });
		await new Promise(r => setTimeout(r, 500));
		// Brief settle pause so player can read the new board before re-evaluation
		await new Promise(r => setTimeout(r, 150));
		eventEmitter.broadcast({ type: 'winHighlightClear' });
	},

	// Update tumble win display
	updateTumbleWin: async (bookEvent: BookEventOfType<'updateTumbleWin'>) => {
		const cumulative = toFiniteBookAmount(bookEvent.amount, 0);
		const incremental = Math.max(0, cumulative - prevTumbleWinCumulativeForUi);
		prevTumbleWinCumulativeForUi = cumulative;
		mergeWinBookAmountMonotonic(cumulative);
		eventEmitter.broadcast({ type: 'tumbleWinIncremental', incremental, cumulative });
		// Same units as winInfo wins — cumulative spin total so BIG/SUPER/MEGA can trigger mid-tumble chain
		spinRunningTotal = cumulative;
		await checkCascadeWinTier();
	},

	// Symbol multiplier collection — winning symbols with multiplier badges
	symbolMultipliersCollected: async (bookEvent: BookEventOfType<'symbolMultipliersCollected'>) => {
		eventEmitter.broadcast({
			type: 'symbolMultipliersCollected',
			collected: bookEvent.collected,
			runningTotal: bookEvent.runningTotal,
		});
		// Pause for HUD chip animation — Max Win Spin mode only; Base/Bonus hide multiplier chrome.
		const starHudMode = stateBet.activeBetModeKey === 'MAXWIN';
		await new Promise((r) => setTimeout(r, starHudMode ? 120 : 0));
	},

	// Star Multiplier feature — apply after all cascades complete
	starMultiplier: async (bookEvent: BookEventOfType<'starMultiplier'>) => {
		const starHudMode = stateBet.activeBetModeKey === 'MAXWIN';
		const raw = bookEvent as Record<string, unknown> & BookEventOfType<'starMultiplier'>;
		const stars = Array.isArray(raw.stars) ? raw.stars : [];
		let preStarWin = toFiniteBookAmount(
			(raw as { preStarWin?: number }).preStarWin ?? (raw as { pre_star_win?: number }).pre_star_win,
			0,
		);
		/** Cascade running total — never multiply from an under-reported pre-star payload vs visible tumble sum */
		preStarWin = Math.max(
			preStarWin,
			spinRunningTotal,
			toFiniteBookAmount(stateBet.winBookEventAmount, 0),
		);
		const parsedMult = toFiniteBookAmount(
			(raw as { totalMultiplier?: number }).totalMultiplier ??
				(raw as { total_multiplier?: number }).total_multiplier,
			0,
		);
		const totalMultiplier = totalStarMultFromPayload(stars, parsedMult);
		const finalFromPayload = toFiniteBookAmount(
			(raw as { finalWin?: number }).finalWin ?? (raw as { final_win?: number }).final_win,
			NaN,
		);
		const starBoostCapped = (raw as { starBoostCapped?: boolean }).starBoostCapped;
		const finalWin = resolveStarMultiplierFinalBookAmount(
			preStarWin,
			totalMultiplier,
			finalFromPayload,
			starBoostCapped,
		);

		spinRunningTotal = finalWin;
		mergeWinBookAmountMonotonic(finalWin);

		const positions = stars.map((s) => ({ reel: s.reel, row: s.row }));
		const multipliers = stars.map((s) => s.multiplier);
		if (starHudMode) {
			eventEmitter.broadcast({ type: 'starRetain', positions, multipliers });
			await new Promise((r) => setTimeout(r, 220));
		}

		eventEmitter.broadcast({
			type: 'starMultiplierApply',
			totalMultiplier,
			preStarWin,
			finalWin: stateBet.winBookEventAmount ?? finalWin,
		});

		await new Promise((r) => setTimeout(r, starHudMode ? 280 : 150));

		mergeWinBookAmountMonotonic(finalWin);

		await new Promise((r) => setTimeout(r, starHudMode ? 380 : 0));

		spinRunningTotal = finalWin;
		await checkCascadeWinTier();

		// Clear star visuals
		eventEmitter.broadcast({ type: 'starClear' });
	},

	// Set total win
	setTotalWin: async (bookEvent: BookEventOfType<'setTotalWin'>) => {
		mergeWinBookAmountMonotonic(bookEvent.amount);

		// Update override intensity based on win
		const intensity = Math.min((stateBet.winBookEventAmount ?? 0) / 10000, 1.0);
		stateGame.godMode.overrideIntensity = intensity;
	},

	// System Override (Free Spin) Trigger
	freeSpinTrigger: async (bookEvent: BookEventOfType<'freeSpinTrigger'>) => {
		// Retrigger: scatter hit during free spins — add more spins, brief animation
		if (stateGame.gameType === 'freegame') {
			eventEmitter.broadcast({ type: 'scatterHitStart', positions: bookEvent.positions });
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_system_override_trigger' });
			eventEmitter.broadcast({ type: 'screenGlitch', intensity: 0.4 });
			await animateSymbols({ positions: bookEvent.positions });
			
			// Let scatter symbols bounce for a moment before showing cover
			await new Promise(r => setTimeout(r, 1500));
			
			// Clear win highlight so symbols aren't dimmed
			eventEmitter.broadcast({ type: 'winHighlightClear' });
			
			// Show retrigger cover — art may read “+5”; actual spins added come from the book `totalFs` delta
			eventEmitter.broadcast({ type: 'freeSpinRetriggerIntroShow' });
			await new Promise(r => setTimeout(r, 3000));
			eventEmitter.broadcast({ type: 'freeSpinIntroHide' });
			
			const cappedTotal = Math.min(bookEvent.totalFs, MAX_FREE_SPINS);
			const prevPool = lastKnownFreeSpinTotal;
			const added = Math.max(0, cappedTotal - prevPool);
			lastKnownFreeSpinTotal = cappedTotal;
			for (let t = prevPool + 1; t <= cappedTotal; t++) {
				eventEmitter.broadcast({
					type: 'freeSpinCounterUpdate',
					current: undefined,
					total: t,
				});
				eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_winlevel_small' });
				await new Promise(r => setTimeout(r, 300));
			}
			
			eventEmitter.broadcast({ type: 'freeSpinRetrigger', added: added > 0 ? added : cappedTotal });
			eventEmitter.broadcast({ type: 'characterShowExcited' });
			await new Promise(r => setTimeout(r, 1000));
			eventEmitter.broadcast({ type: 'characterShowIdle' });
			return;
		}

		// 1. Flag scatter symbols for bouncy animation
		eventEmitter.broadcast({ type: 'scatterHitStart', positions: bookEvent.positions });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_system_override_trigger' });
		
		// 2. Animate scatter symbols (dramatic bounce) — let them celebrate for a moment
		await animateSymbols({ positions: bookEvent.positions });
		await new Promise(r => setTimeout(r, 2000));
		
		// 3. Clear win highlight so symbols return to normal before showing cover
		eventEmitter.broadcast({ type: 'winHighlightClear' });
		
		// 3b. Spin/flip scatter symbols as a lead-in to the cover
		eventEmitter.broadcast({ type: 'scatterCoinFlip' });
		await new Promise(r => setTimeout(r, 650));
		
		// 4. Show "You have won 10 free spins!" PNG in frame for 3-4 seconds
		eventEmitter.broadcast({ type: 'freeSpinIntroShow' });
		eventEmitter.broadcast({ type: 'characterShowExcited' });
		await eventEmitter.broadcastAsync({
			type: 'freeSpinIntroUpdate',
			totalFreeSpins: Math.min(bookEvent.totalFs, MAX_FREE_SPINS),
		});
		// freeSpinIntroUpdate shows the PNG for ~3.5s then resolves
		
		// 4. Wait for player to tap spin
		eventEmitter.broadcast({ type: 'scatterSpinButtonGlow', active: true });
		await eventEmitter.broadcastAsync({ type: 'scatterAwaitSpin' });
		eventEmitter.broadcast({ type: 'scatterSpinButtonGlow', active: false });
		eventEmitter.broadcast({ type: 'freeSpinIntroHide' });
		
		// 6. System Override intro sequence — transition to free spins mode
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_system_override_intro' });
		eventEmitter.broadcast({ type: 'screenGlitch', intensity: 0.6 });
		await eventEmitter.broadcastAsync({ type: 'uiHide' });
		await eventEmitter.broadcastAsync({ type: 'transition' });
		
		eventEmitter.broadcast({ type: 'soundOnce', name: 'jng_intro_override' });
		eventEmitter.broadcast({ type: 'soundMusic', name: 'bgm_system_override' });
		eventEmitter.broadcast({ type: 'systemStateUpdate', state: 'override' });
		
		stateGame.gameType = 'freegame';
		stateGame.godMode.overrideIntensity = 0.5;
		
		eventEmitter.broadcast({ type: 'boardFrameGlowShow' });
		eventEmitter.broadcast({ type: 'freeSpinCounterShow' });
		eventEmitter.broadcast({
			type: 'freeSpinCounterUpdate',
			current: undefined,
			total: Math.min(bookEvent.totalFs, MAX_FREE_SPINS),
		});
		
		lastKnownFreeSpinTotal = Math.min(bookEvent.totalFs, MAX_FREE_SPINS);
		
		await eventEmitter.broadcastAsync({ type: 'uiShow' });
		await eventEmitter.broadcastAsync({ type: 'drawerButtonShow' });
		eventEmitter.broadcast({ type: 'drawerFold' });
	},

	// Update free spin counter
	updateFreeSpin: async (bookEvent: BookEventOfType<'updateFreeSpin'>) => {
		eventEmitter.broadcast({ type: 'freeSpinCounterShow' });
		eventEmitter.broadcast({
			type: 'freeSpinCounterUpdate',
			current: bookEvent.amount,
			total: Math.min(bookEvent.total, MAX_FREE_SPINS),
		});
		lastKnownFreeSpinTotal = Math.min(bookEvent.total, MAX_FREE_SPINS);
	},

	// System Override End
	freeSpinEnd: async (bookEvent: BookEventOfType<'freeSpinEnd'>) => {
		const winLevelData = winLevelMap[String(bookEvent.winLevel)];

		await eventEmitter.broadcastAsync({ type: 'uiHide' });
		stateGame.gameType = 'basegame';
		
		// Check for MAX WIN
		if (winLevelData?.alias === 'max') {
			eventEmitter.broadcast({ type: 'maxWinAnimation' });
		}
		
		eventEmitter.broadcast({ type: 'boardFrameGlowHide' });
		eventEmitter.broadcast({ type: 'freeSpinOutroShow' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_override_complete' });
		
		winLevelSoundsPlay({ winLevelData, amount: bookEvent.amount });
		
		await eventEmitter.broadcastAsync({
			type: 'freeSpinOutroCountUp',
			amount: bookEvent.amount,
			winLevelData,
		});
		
		winLevelSoundsStop();
		stateGame.godMode.overrideIntensity = 0;
		
		eventEmitter.broadcast({ type: 'freeSpinOutroHide' });
		eventEmitter.broadcast({ type: 'freeSpinCounterHide' });
		await eventEmitter.broadcastAsync({ type: 'transition' });
		await eventEmitter.broadcastAsync({ type: 'uiShow' });
		await eventEmitter.broadcastAsync({ type: 'drawerUnfold' });
		eventEmitter.broadcast({ type: 'drawerButtonHide' });
	},

	// Set win display
	setWin: async (bookEvent: BookEventOfType<'setWin'>, { bookEvents }: BookEventContext) => {
		// RGS cumulative amount — merge so starMultiplier / tumbles can never be overwritten by a smaller setWin
		mergeWinBookAmountMonotonic(bookEvent.amount);
		const winLevelData = winLevelMap[String(bookEvent.winLevel)] ?? winLevelMap['2'];
		const bookWinLevelNum = Number(bookEvent.winLevel ?? 0);
		// Same round can have a huge payline win (winLevel 8/9) then a base-game scatter that grants free
		// spins. The max-win branch would block the book and clear the win UI before freeSpinTrigger runs.
		const setWinIdx = bookEvents.findIndex(
			(e) =>
				e.type === 'setWin' &&
				(e as BookEventOfType<'setWin'>).index === bookEvent.index &&
				(e as BookEventOfType<'setWin'>).amount === bookEvent.amount,
		);
		const hasUpcomingBaseGameScatterInBook =
			setWinIdx >= 0 &&
			bookEvents.slice(setWinIdx + 1).some((e) => e.type === 'freeSpinTrigger');
		const useScatterPreBonusLineWin =
			stateGame.gameType === 'basegame' && hasUpcomingBaseGameScatterInBook;
		const isMaxWin = winLevelData?.alias === 'max' && !useScatterPreBonusLineWin;
		// winUpdate in Win.svelte treats alias === 'max' as "hide running total" — use non-max for display only
		let winLevelDataForUi =
			useScatterPreBonusLineWin && winLevelData?.alias === 'max'
				? winLevelMap['5'] // SUPER (never epic / "legendary" tier on regular spin)
				: winLevelData;
		winLevelDataForUi =
			capRegularSpinPresentation(winLevelDataForUi, bookWinLevelNum, isMaxWin) ?? winLevelDataForUi;

		if (isMaxWin) {
			// Fire max win effects — MaxWinEffect.svelte shows WIN NOTIF + Continue only in 750× MAXWIN bet mode
			winLevelSoundsPlay({
				winLevelData,
				amount: stateBet.winBookEventAmount ?? bookEvent.amount,
			});
			await waitForMaxWinCapPresentation();

			// Signal character to de-transform back to idle
			eventEmitter.broadcast({ type: 'maxWinEnd' });
			
			// After dismiss: clear partial wins so they don't appear post-continue
			setLastPartialWins([]);
			winLevelSoundsStop();
			if (!lastErrorOverlay) {
				eventEmitter.broadcast({ type: 'winHide' });
			}
		} else {
			const isMaxwinBetMode = stateBet.activeBetModeKey === 'MAXWIN';
			eventEmitter.broadcast({ type: 'winShow' });
			// In Max Win Spin bet mode: never play tier fanfare (epic/legendary-style SFX) — use neutral small win
			const levelForSfx: WinLevelData = isMaxwinBetMode
				? winLevelMap['2']
				: (capRegularSpinPresentation(winLevelData, bookWinLevelNum, isMaxWin) ?? winLevelData);
			winLevelSoundsPlay({
				winLevelData: levelForSfx,
				amount: bookEvent.amount,
				suppressMaxWinPresentation: useScatterPreBonusLineWin && winLevelData?.alias === 'max',
			});
			
			// Big / Super / Mega banners + money-shoot: use payout÷stake (same as cascades). Books often emit
			// winLevel 7–10 with no displayName — tier must still resolve from amount vs total bet.
			if (!isMaxwinBetMode && (stateGame.gameType === 'basegame' || stateGame.gameType === 'freegame')) {
				const amt = stateBet.winBookEventAmount ?? bookEvent.amount;
				const stakeBU = stateBetDerived.betCost() * BOOK_AMOUNT_MULTIPLIER;
				const mult = stakeBU > 0 ? amt / stakeBU : 0;
				const bannerLvl = celebrationBannerLevelFromBetMultiplier(mult);
				const tierForBanner = bannerLvl ? winLevelMap[String(bannerLvl)] : undefined;

				let didTierMoneyShoot = false;
				if (tierForBanner && isBigSuperMegaWinTier(tierForBanner) && bannerLvl > lastMoneyShootWinLevel) {
					lastMoneyShootWinLevel = bannerLvl;
					didTierMoneyShoot = true;
					await eventEmitter.broadcastAsync({
						type: 'winTierPlayMoneyShoot',
						winLevelData: tierForBanner,
						amount: amt,
					});
				}
				let didTierBanner = false;
				if (tierForBanner?.displayName && bannerLvl > highestShownTierLevel) {
					highestShownTierLevel = bannerLvl;
					didTierBanner = true;
					await eventEmitter.broadcastAsync({
						type: 'winTierCelebration',
						winLevelData: tierForBanner,
						amount: amt,
					});
				}
				if (didTierMoneyShoot && !didTierBanner) {
					eventEmitter.broadcast({ type: 'characterResumeIdleAfterWinTierBanner' });
				}
			}
			
			await eventEmitter.broadcastAsync({
				type: 'winUpdate',
				amount: stateBet.winBookEventAmount ?? bookEvent.amount,
				winLevelData: winLevelDataForUi,
			});
			
			winLevelSoundsStop();
			
			// For partial wins (error overlay present), keep win amount visible until next spin
			if (!lastErrorOverlay) {
				eventEmitter.broadcast({ type: 'winHide' });
			}
		}
	},

	// Win cap (max win) — backend emits this instead of setWin when wincap is hit
	wincap: async (bookEvent: BookEventOfType<'wincap'>) => {
		mergeWinBookAmountMonotonic(bookEvent.amount);
		const winLevelData = winLevelMap['10'];

		// MaxWinEffect can show the WIN NOTIF + Continue in 750× mode (same as setWin cap path)
		winLevelSoundsPlay({ winLevelData, amount: bookEvent.amount });
		await waitForMaxWinCapPresentation();

		// Signal character to de-transform back to idle
		eventEmitter.broadcast({ type: 'maxWinEnd' });

		// After dismiss: clear partial wins so they don't appear post-continue
		setLastPartialWins([]);
		winLevelSoundsStop();
		eventEmitter.broadcast({ type: 'winHide' });
	},

	// Final win (round complete)
	finalWin: async (_bookEvent: BookEventOfType<'finalWin'>) => {
		// Reset God Mode state for next round
		stateGame.godMode.winStreak = 0;
	},

	// Create bonus snapshot for resume
	createBonusSnapshot: async (bookEvent: BookEventOfType<'createBonusSnapshot'>) => {
		const { bookEvents } = bookEvent;

		function findLastBookEvent<T>(type: T) {
			return _.findLast(bookEvents, (be: any) => be.type === type) as
				| BookEventOfType<T>
				| undefined;
		}

		const lastFreeSpinTriggerEvent = findLastBookEvent('freeSpinTrigger' as const);
		const lastUpdateFreeSpinEvent = findLastBookEvent('updateFreeSpin' as const);
		const lastSetTotalWinEvent = findLastBookEvent('setTotalWin' as const);
		const lastGodModeActivateEvent = findLastBookEvent('godModeActivate' as const);

		if (lastFreeSpinTriggerEvent) await playBookEvent(lastFreeSpinTriggerEvent, { bookEvents });
		if (lastUpdateFreeSpinEvent) playBookEvent(lastUpdateFreeSpinEvent, { bookEvents });
		if (lastSetTotalWinEvent) playBookEvent(lastSetTotalWinEvent, { bookEvents });
		if (lastGodModeActivateEvent) playBookEvent(lastGodModeActivateEvent, { bookEvents });
	},
};
