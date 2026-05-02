/**
 * MAX WIN - Context Provider
 */

import { setContextEventEmitter, getContextEventEmitter } from 'utils-event-emitter';
import { setContextXstate, getContextXstate } from 'utils-xstate';
import { setContextLayout, getContextLayout } from 'utils-layout';
import { setContextApp, getContextApp } from 'pixi-svelte';

import { eventEmitter, type EmitterEvent } from './eventEmitter';
import { stateXstate, stateXstateDerived } from './stateXstate';
import { stateLayout, stateLayoutDerived } from './stateLayout';
import { stateApp } from './stateApp';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import { i18nDerived } from '../i18n/i18nDerived';
import { stateMeta } from 'state-shared';

export const setContext = () => {
	setContextEventEmitter<EmitterEvent>({ eventEmitter });
	setContextXstate({ stateXstate, stateXstateDerived });
	setContextLayout({ stateLayout, stateLayoutDerived });
	setContextApp({ stateApp });

	// Override betModeMeta: keep only modes relevant to MAX WIN
	const allModes = stateMeta.betModeMeta;
	const { BASE, MAXWIN: MAXWIN_RAW, ...rest } = allModes;

	// Customize MAXWIN mode: 'activate' type so it just switches mode
	// without auto-spinning. The 750x costMultiplier is used for bet cost.
	const MAXWIN = MAXWIN_RAW
		? {
				...MAXWIN_RAW,
				type: 'activate' as const,
			}
		: {
				mode: 'MAXWIN',
				costMultiplier: 750,
				type: 'activate' as const,
				parent: '',
				children: '',
				assets: { icon: '', volatility: '', button: '', dialogImage: '', dialogVolatility: '' },
				text: { title: 'MAX WIN', dialog: '', button: '', betAmountLabel: '', tickerIdle: 'MAX WIN MODE', tickerSpin: 'GOOD LUCK' },
				maxWin: 8888,
			};

	// Customize BONUS entry for our scatter-buy mechanic
	const BONUS = allModes.BONUS
		? {
				...allModes.BONUS,
				costMultiplier: 100,
				text: {
					...allModes.BONUS.text,
					title: 'BONUS',
					dialog:
						'Purchase 10 free spins for 100× your base level.',
					description: '100× cost. Purchases 10 free spins.',
					tickerSpin: 'BONUS ACTIVATED',
				},
			}
		: undefined;

	stateMeta.betModeMeta = {
		...(BASE ? { BASE } : {}),
		...(BONUS ? { BONUS } : {}),
		MAXWIN,
	};
};

export const getContext = () => ({
	...getContextEventEmitter<EmitterEvent>(),
	...getContextLayout(),
	...getContextXstate(),
	...getContextApp(),
	stateGame,
	stateGameDerived,
	i18nDerived,
});
