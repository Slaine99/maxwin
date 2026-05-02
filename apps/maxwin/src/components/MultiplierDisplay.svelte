<script lang="ts">
	/**
	 * MAX WIN - Multiplier Display
	 * Shows accumulated multiplier during System Override
	 */
	import { Container, Text, REM, Graphics } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';

	const context = getContext();
	
	let visible = $state(false);
	let multiplier = $state(1);
	
	context.eventEmitter.subscribeOnMount({
		multiplierShow: () => { visible = true; },
		multiplierHide: () => { visible = false; },
		multiplierUpdate: ({ multiplier: m }) => { multiplier = m; },
	});
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
</script>

{#if visible}
	<Container
		x={100}
		y={100}
		zIndex={150}
	>
		<!-- Background -->
		<Graphics
			draw={(g) => {
				g.beginFill(0x0a0a0f, 0.8);
				g.lineStyle(2, COLORS.override, 0.8);
				g.drawRoundedRect(-60, -25, 120, 50, 8);
				g.endFill();
			}}
		/>
		
		<!-- Multiplier label -->
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={-8}
			text="MULTIPLIER"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.5,
				fontWeight: '600',
				fill: 0x888888,
				letterSpacing: 2,
			}}
		/>
		
		<!-- Multiplier value -->
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={10}
			text={`${multiplier}x`}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.2,
				fontWeight: '700',
				fill: COLORS.override,
				dropShadow: true,
				dropShadowColor: COLORS.override,
				dropShadowBlur: 6,
				dropShadowAlpha: 0.6,
			}}
		/>
	</Container>
{/if}
