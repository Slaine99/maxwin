/**
 * MAX WIN - Utility Functions
 */

import { stateBet } from 'state-shared';
import { createPlayBookUtils } from 'utils-book';
import { createGetEmptyPaddedBoard } from 'utils-slots';

import { SYMBOL_SIZE, REEL_PADDING, SYMBOL_INFO_MAP, BOARD_DIMENSIONS } from './constants';
import { eventEmitter } from './eventEmitter';
import type { Bet, BookEvent, BookEventContext, BookEventOfType } from './typesBookEvent';
import { bookEventHandlerMap } from './bookEventHandlerMap';
import { normalizeStakeBookState } from './normalizeStakeBookState';
import type { RawSymbol, SymbolState } from './types';

// general utils
export const { getEmptyBoard } = createGetEmptyPaddedBoard({ reelsDimensions: BOARD_DIMENSIONS });

const basePlayBookUtils = createPlayBookUtils({ bookEventHandlerMap });

export const playBookEvents = async (
	bookEvents: BookEvent[],
	bookEventContext?: Parameters<(typeof basePlayBookUtils)['playBookEvents']>[1],
) => {
	await basePlayBookUtils.playBookEvents(normalizeStakeBookState(bookEvents), bookEventContext);
};

export const playBookEvent = async (bookEvent: BookEvent, bookEventContext: BookEventContext) => {
	const normalizedBook = normalizeStakeBookState(bookEventContext.bookEvents);
	const [singleNorm] = normalizeStakeBookState([bookEvent]);
	const match =
		normalizedBook.find((e) => e.index === singleNorm.index && e.type === singleNorm.type) ??
		singleNorm;
	await basePlayBookUtils.playBookEvent(match, { ...bookEventContext, bookEvents: normalizedBook });
};

export { normalizeStakeBookState } from './normalizeStakeBookState';
export const playBet = async (bet: Bet) => {
	stateBet.winBookEventAmount = 0;
	await playBookEvents(bet.state);
	eventEmitter.broadcast({ type: 'stopButtonEnable' });
};

// resume bet
const BOOK_EVENT_TYPES_TO_RESERVE_FOR_SNAPSHOT = [
	'updateGlobalMult',
	'freeSpinTrigger',
	'updateFreeSpin',
	'setTotalWin',
];

export const convertToResumableBet = (betToResume: Bet) => {
	const resumingIndex = Number(betToResume.event);
	const bookEventsBeforeResume = betToResume.state.filter(
		(_: any, eventIndex: number) => eventIndex < resumingIndex,
	);
	const bookEventsAfterResume = betToResume.state.filter(
		(_: any, eventIndex: number) => eventIndex >= resumingIndex,
	);

	const bookEventToCreateSnapshot: BookEventOfType<'createBonusSnapshot'> = {
		index: 0,
		type: 'createBonusSnapshot',
		bookEvents: bookEventsBeforeResume.filter((bookEvent: any) =>
			BOOK_EVENT_TYPES_TO_RESERVE_FOR_SNAPSHOT.includes(bookEvent.type),
		),
	};

	const stateToResume = [bookEventToCreateSnapshot, ...bookEventsAfterResume];

	return { ...betToResume, state: stateToResume };
};

// other utils
export const getSymbolX = (reelIndex: number) => SYMBOL_SIZE * (reelIndex + REEL_PADDING);
export const getSymbolY = (symbolIndexOfBoard: number) => (symbolIndexOfBoard + 0.5) * SYMBOL_SIZE;

export const getSymbolInfo = ({
	rawSymbol,
	state,
}: {
	rawSymbol: RawSymbol;
	state: SymbolState;
}) => {
	const symbolInfo = SYMBOL_INFO_MAP[rawSymbol.name as keyof typeof SYMBOL_INFO_MAP];
	return symbolInfo?.[state as keyof typeof symbolInfo] ?? symbolInfo?.static;
};

// Format win amount for display
export const formatWinAmount = (amount: number): string => {
	if (amount >= 1000000) {
		return `${(amount / 1000000).toFixed(2)}M`;
	}
	if (amount >= 1000) {
		return `${(amount / 1000).toFixed(2)}K`;
	}
	return amount.toFixed(2);
};

// Get system status text
export const getSystemStatusText = (state: 'STABLE' | 'OVERRIDDEN' | 'MAX_WIN'): string => {
	switch (state) {
		case 'STABLE':
			return 'SYSTEM STABLE';
		case 'OVERRIDDEN':
			return 'SYSTEM OVERRIDDEN';
		case 'MAX_WIN':
			return 'MAX WIN ACHIEVED';
		default:
			return 'SYSTEM STABLE';
	}
};
