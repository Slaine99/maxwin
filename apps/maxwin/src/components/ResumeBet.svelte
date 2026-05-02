<script lang="ts">
	/**
	 * MAX WIN - Resume Bet Component
	 * Shown when resuming an unfinished game
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';
	import { stateUrlDerived } from 'state-shared';

	const context = getContext();
	
	let visible = $state(false);
	let betAmount = $state(0);
	
	context.eventEmitter.subscribeOnMount({
		resumeBetShow: ({ betAmount: b }) => {
			betAmount = b;
			visible = true;
		},
		resumeBetHide: () => { visible = false; },
	});
	
	function handleResume() {
		context.eventEmitter.emit('resumeBetConfirm', {});
		visible = false;
	}
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
</script>

{#if visible}
	<Container zIndex={850}>
		<!-- Semi-transparent overlay -->
		<Graphics
			draw={(g) => {
				g.rect(0, 0, layout.width, layout.height);
				g.fill({ color: 0x0a0a0f, alpha: 0.95 });
			}}
		/>
		
		<Container
			x={layout.width / 2}
			y={layout.height / 2}
		>
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={-80}
				text="UNFINISHED SESSION"
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 2,
					fontWeight: '700',
					fill: COLORS.override,
					letterSpacing: 4,
				}}
			/>
			
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={-20}
				text="SYSTEM OVERRIDE IN PROGRESS"
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 1,
					fontWeight: '600',
					fill: 0xaaaaaa,
					letterSpacing: 2,
				}}
			/>
			
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={30}
				text={`${stateUrlDerived.social() ? 'PLAY AMOUNT' : 'STAKE'}: ${betAmount.toFixed(2)}`}
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 1.5,
					fontWeight: '700',
					fill: COLORS.primary,
					letterSpacing: 2,
				}}
			/>
			
			<!-- Resume button -->
			<Graphics
				y={100}
				draw={(g) => {
					g.roundRect(-120, -30, 240, 60, 8);
					g.fill({ color: COLORS.primary, alpha: 1 });
				}}
				eventMode="static"
				cursor="pointer"
				onclick={handleResume}
			/>
			
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={100}
				text="RESUME"
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 1.5,
					fontWeight: '700',
					fill: 0x0a0a0f,
					letterSpacing: 3,
				}}
			/>
		</Container>
	</Container>
{/if}
