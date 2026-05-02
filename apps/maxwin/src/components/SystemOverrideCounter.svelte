<script lang="ts">
	/**
	 * MAX WIN - System Override Counter (Free Spin Counter)
	 * Positioned above the character animation
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';

	const context = getContext();
	
	let visible = $state(false);
	let current = $state(0);
	let total = $state(0);
	
	context.eventEmitter.subscribeOnMount({
		freeSpinCounterShow: () => { visible = true; },
		freeSpinCounterHide: () => { visible = false; },
		freeSpinCounterUpdate: ({ current: c, total: t }) => {
			if (c !== undefined) current = c;
			total = t;
		},
	});
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
	// Position above the character (right side of screen)
	let counterX = $derived(layout.width - 120);
	let counterY = $derived(layout.height * 0.22);
</script>

{#if visible}
	<Container
		x={counterX}
		y={counterY}
		zIndex={200}
	>
		<Graphics
			draw={(g) => {
				g.roundRect(-60, -20, 120, 60, 8);
				g.fill({ color: 0x000000, alpha: 0.6 });
				g.roundRect(-60, -20, 120, 60, 8);
				g.stroke({ width: 2, color: 0xffd700, alpha: 0.7 });
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			text="FREE SPINS"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.55,
				fontWeight: '600',
				fill: 0xffd700,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={24}
			text={`${current} / ${total}`}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.2,
				fontWeight: '900',
				fill: 0xffffff,
				dropShadow: {
					color: 0xffd700,
					blur: 8,
					distance: 0,
					alpha: 0.6,
				},
			}}
		/>
	</Container>
{/if}
