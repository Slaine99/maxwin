<script lang="ts">
	/**
	 * MAX WIN - Bet Display Component
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';
	import { stateUrlDerived } from 'state-shared';

	const context = getContext();
	
	let bet = $state(0);
	let balance = $state(0);
	let win = $state(0);
	
	context.eventEmitter.subscribeOnMount({
		betUpdate: ({ bet: b }) => { bet = b; },
		balanceUpdate: ({ balance: bal }) => { balance = bal; },
		winUpdate: ({ amount }) => { win = amount; },
	});
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
</script>

<Container
	y={layout.height - 60}
	zIndex={90}
>
	<!-- Bet display (left) -->
	<Container x={100}>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={-12}
			text={stateUrlDerived.social() ? 'PLAY AMOUNT' : 'STAKE'}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.6,
				fontWeight: '600',
				fill: 0x666666,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={10}
			text={bet.toFixed(2)}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.2,
				fontWeight: '700',
				fill: 0xffffff,
			}}
		/>
	</Container>
	
	<!-- Balance display (center-left) -->
	<Container x={250}>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={-12}
			text="BALANCE"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.6,
				fontWeight: '600',
				fill: 0x666666,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={10}
			text={balance.toFixed(2)}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.2,
				fontWeight: '700',
				fill: COLORS.primary,
			}}
		/>
	</Container>
	
	<!-- Win display (right) -->
	<Container x={layout.width - 100}>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={-12}
			text="WIN"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.6,
				fontWeight: '600',
				fill: 0x666666,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={10}
			text={win.toFixed(2)}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.2,
				fontWeight: '700',
				fill: win > 0 ? COLORS.secondary : 0x444444,
			}}
		/>
	</Container>
</Container>
