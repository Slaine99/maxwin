import type { BaseBet } from 'utils-bet';
import type { BetModeData } from './stateMeta.svelte';
import { stateMeta } from './stateMeta.svelte';

export type Currency = string;
export type BetToResume = BaseBet | null;
export type BetModeKey = string;

/** Treat API/state wallet & stake as numbers; tolerate numeric strings without rounding layers that can disagree. */
const n = (value: unknown): number => {
	const x = Number(value);
	return Number.isFinite(x) ? x : NaN;
};

export const stateBet = $state({
	currency: 'USD' as Currency,
	balanceAmount: 0,
	betAmount: 1,
	wageredBetAmount: 1,
	betToResume: null as BetToResume,
	activeBetModeKey: 'BASE' as BetModeKey,
	winBookEventAmount: 0,
	autoSpinsLoss: 0,
	autoSpinsCounter: 0,
	autoSpinsLossLimitAmount: Infinity,
	autoSpinsSingleWinLimitAmount: Infinity,
	isSpaceHold: false,
	isTurbo: false,
});

const correctBetAmount = (value: number) => {
	const v = n(value);
	if (!(v > 0)) return 0;
	const mult = betCostMultiplier();
	const bal = n(stateBet.balanceAmount);
	if (!(bal >= 0)) return 0;
	const maxStake = bal / mult;
	if (!(maxStake > 0 && Number.isFinite(maxStake))) return 0;
	return Math.min(v, maxStake);
};

const setBetAmount = (value: number) => {
	stateBet.betAmount = correctBetAmount(value);
};

const updateBetAmount = (update: (value: number) => number) => {
	stateBet.betAmount = correctBetAmount(update(stateBet.betAmount));
};

let isTurboLocked = false;

const updateIsTurbo = (value: boolean, options: { persistent: boolean }) => {
	const { persistent } = options;

	if (!persistent && isTurboLocked) return;
	if (persistent) isTurboLocked = value;

	stateBet.isTurbo = value;
};

const activeBetMode = (): BetModeData | null =>
	stateMeta.betModeMeta?.[stateBet.activeBetModeKey.toUpperCase()]
		?? stateMeta.betModeMeta?.[stateBet.activeBetModeKey.toLowerCase()]
		?? null;
const isContinuousBet = () => stateBet.autoSpinsCounter > 1 || stateBet.isSpaceHold;
const timeScale = () => (stateBet.isTurbo ? 2 : 1);
/** BASE/default/buy rows: 1× stake. Only `activate` modes (e.g. MAXWIN) multiply cost for this check. */
const betCostMultiplier = () => {
	const mode = activeBetMode();
	if (!mode || mode.type !== 'activate') return 1;
	const m = Number(mode.costMultiplier);
	return Number.isFinite(m) && m > 0 ? m : 1;
};
const betCost = () => n(stateBet.betAmount) * betCostMultiplier();

/** Small slack avoids binary-float dust on stake × multiplier vs balance. */
const BALANCE_EPS = 1e-6;

const isBetCostAvailable = () => {
	const cost = betCost();
	const bal = n(stateBet.balanceAmount);
	return cost > 0 && bal >= 0 && cost <= bal + BALANCE_EPS;
};
const hasAutoBetCounter = () => stateBet.autoSpinsCounter !== 0;

export const stateBetDerived = {
	setBetAmount,
	updateBetAmount,
	updateIsTurbo,
	activeBetMode,
	isContinuousBet,
	timeScale,
	betCost,
	isBetCostAvailable,
	hasAutoBetCounter,
};
