<script lang="ts">
	/**
	 * MAX WIN - Enable Game Actor
	 * Production: Wires game actor to event emitter for real RGS spins
	 */
	import { onMount } from 'svelte';
	import { Text } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';
	import { gameActor } from '../game/actor';

	type Props = {
		debug?: boolean;
	};

	const props: Props = $props();
	const context = getContext();

	$effect(() => {
		// Keep UI in sync with actor auto-bet state
		context.stateGame.autoSpinActive = context.stateXstateDerived.isAutoBetting();
	});

	onMount(() => {
		const { unsubscribe } = gameActor.subscribe((snapshot) => {
			context.stateXstate.value = snapshot.value;
		});

		gameActor.start();
		gameActor.send({ type: 'RENDERED' });

		return () => {
			unsubscribe();
			gameActor.stop();
		};
	});

	context.eventEmitter.subscribeOnMount({
		// Connect actor through emitter events
		bet: () => gameActor.send({ type: 'BET' }),
		autoBet: () => gameActor.send({ type: 'AUTO_BET' }),
		resumeBet: () => gameActor.send({ type: 'RESUME_BET' }),
		// Stop auto-bet loop used by utils-xstate
		stopAutoSpin: () => {
			stateBet.autoSpinsCounter = 0;
		},
		// Keep turbo control from custom UI
		turboOn: () => {
			stateBet.isTurbo = true;
		},
		turboOff: () => {
			stateBet.isTurbo = false;
		},
	});
</script>

{#if props.debug}
	<Text
		x={context.stateLayoutDerived.canvasSizes().width}
		anchor={{ x: 1, y: 0 }}
		style={{ fill: 0xffffff }}
		text={JSON.stringify(context.stateXstate.value, undefined, 2)}
	/>
{/if}
