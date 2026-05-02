<script lang="ts">
	/**
	 * MAX WIN - Enable Sound Component
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';

	const context = getContext();
	
	let visible = $state(false);
	
	context.eventEmitter.subscribeOnMount({
		enableSoundShow: () => { visible = true; },
		enableSoundHide: () => { visible = false; },
	});
	
	function handleClick() {
		context.eventEmitter.emit('soundEnabled', {});
		visible = false;
	}
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
</script>

{#if visible}
	<Container zIndex={900}>
		<!-- Semi-transparent overlay -->
		<Graphics
			draw={(g) => {
				g.rect(0, 0, layout.width, layout.height);
				g.fill({ color: 0x0a0a0f, alpha: 0.9 });
			}}
			eventMode="static"
			onclick={handleClick}
		/>
		
		<Container
			x={layout.width / 2}
			y={layout.height / 2}
		>
			<!-- Button background -->
			<Graphics
				draw={(g) => {
					g.roundRect(-150, -40, 300, 80, 10);
					g.fill({ color: 0x1a1a2e, alpha: 1 });
					g.roundRect(-150, -40, 300, 80, 10);
					g.stroke({ width: 2, color: COLORS.primary, alpha: 1 });
				}}
				eventMode="static"
				cursor="pointer"
				onclick={handleClick}
			/>
			
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				text="ENABLE AUDIO"
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 1.5,
					fontWeight: '700',
					fill: COLORS.primary,
					letterSpacing: 3,
				}}
			/>
			
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={80}
				text="CLICK ANYWHERE TO CONTINUE"
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 0.7,
					fontWeight: '500',
					fill: 0x666666,
					letterSpacing: 2,
				}}
			/>
		</Container>
	</Container>
{/if}
