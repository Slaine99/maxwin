<script lang="ts">
	/**
	 * MAX WIN - Transition Component
	 * Handles state transitions with visual effects
	 */
	import { Container, Graphics } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { audioManager } from '../game/audioManager';

	const context = getContext();
	
	let visible = $state(false);
	let alpha = $state(0);
	
	context.eventEmitter.subscribeOnMount({
		transitionIn: async () => {
			visible = true;
			audioManager.playSfx('spinSound');
			// Fade in
			for (let i = 0; i <= 10; i++) {
				alpha = i / 10;
				await new Promise(resolve => setTimeout(resolve, 30));
			}
		},
		transitionOut: async () => {
			audioManager.playSfx('spinSound');
			// Fade out
			for (let i = 10; i >= 0; i--) {
				alpha = i / 10;
				await new Promise(resolve => setTimeout(resolve, 30));
			}
			visible = false;
		},
	});
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
</script>

{#if visible}
	<Container zIndex={600}>
		<Graphics
			draw={(g) => {
				g.beginFill(0x0a0a0f, alpha);
				g.drawRect(0, 0, layout.width, layout.height);
				g.endFill();
			}}
		/>
	</Container>
{/if}
