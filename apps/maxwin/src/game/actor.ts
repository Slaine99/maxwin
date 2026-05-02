/**
 * MAX WIN - Game Actor (State Machine)
 */

import _ from 'lodash';

import { stateBet } from 'state-shared';
import { checkIsMultipleRevealEvents } from 'utils-book';
import { createPrimaryMachines, createIntermediateMachines, createGameActor } from 'utils-xstate';

import type { Bet, BookEvent } from './typesBookEvent';
import { stateXstateDerived } from './stateXstate';
import { playBet, convertToResumableBet, normalizeStakeBookState } from './utils';
import { stateGameDerived, stateGame } from './stateGame.svelte';
import { eventEmitter } from './eventEmitter';
import { INITIAL_BOARD } from './constants';
import type { RawSymbol } from './types';

// Snapshot of board state before preSpin, used to restore on error
let boardSnapshot: RawSymbol[][] | null = null;

const primaryMachines = createPrimaryMachines<Bet>({
	onResumeGameActive: (betToResume) => convertToResumableBet(betToResume),
	onResumeGameInactive: (betToResume) => {
		const lastRevealEvent = _.findLast(
			betToResume.state,
			(emitterEvent) => emitterEvent?.type === 'reveal',
		);

		if (lastRevealEvent) {
			const [norm] = normalizeStakeBookState([lastRevealEvent as BookEvent]);
			if (norm.type === 'reveal') stateGameDerived.enhancedBoard.settle(norm.board);
		}
	},
	onNewGameStart: async () => {
		// Save board snapshot before spin animation starts (for error recovery)
		boardSnapshot = stateGame.board.map(reel =>
			reel.reelState.symbols.map(s => ({ ...s.rawSymbol }))
		);

		// Emit spin start event
		eventEmitter.broadcast({ type: 'spinStart' });
		eventEmitter.broadcast({ type: 'spinButtonDisable' });
		
		// Reset God Mode state for new spin
		stateGame.godMode.winStreak = 0;
		stateGame.godMode.overrideIntensity = 0;
		
		stateBet.winBookEventAmount = 0;
		// Brief pause between auto-spins so results are visible
		if (stateXstateDerived.isAutoBetting()) {
			await new Promise(r => setTimeout(r, stateBet.isTurbo ? 250 : 400));
		}
		eventEmitter.broadcast({ type: 'reelsMoving' });
		// For normal spin, skip preSpin fallOut so symbols stay visible until reveal
		// (prevents empty frame gap). Max Win spin keeps dramatic fallOut.
		const isMaxwin = stateBet.activeBetModeKey === 'MAXWIN';
		if (isMaxwin) {
			await stateGameDerived.enhancedBoard.preSpin({});
		}
	},
	onNewGameError: () => {
		eventEmitter.broadcast({ type: 'spinEnd' });
		eventEmitter.broadcast({ type: 'spinButtonEnable' });
		// Restore board from snapshot so symbols remain visible after error
		stateGameDerived.enhancedBoard.settle(boardSnapshot ?? INITIAL_BOARD);
		boardSnapshot = null;
	},
	onPlayGame: async (bet: Bet) => {
		await playBet(bet);
		eventEmitter.broadcast({ type: 'spinEnd' });
		eventEmitter.broadcast({ type: 'spinButtonEnable' });
	},
	checkIsBonusGame: (bet: Bet) => checkIsMultipleRevealEvents({ bookEvents: bet.state }),
});

const intermediateMachines = createIntermediateMachines(primaryMachines);

export const gameActor = createGameActor(intermediateMachines);

export const initializeGame = (_context: ReturnType<typeof import('./context').getContext>) => {
	// Initialize the game actor
	gameActor.start();
};
