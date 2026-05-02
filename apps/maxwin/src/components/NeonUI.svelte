<script lang="ts">
	/**
	 * MAX WIN - God Mode UI Bar
	 * Shows current stake and win values from production state.
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';
	import { stateBet, stateUrlDerived } from 'state-shared';

	const context = getContext();
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
	
	// UI positioning
	const barHeight = 70;
	let y = $derived(layout.height - barHeight);
	
	// Values from state (balance & winAmount are in cents, convert to dollars for display)
	let balance = $derived(stateBet.balanceAmount / 100);
	let betAmount = $derived(stateBet.betAmount);
	let winAmountCents = $derived(stateBet.winBookEventAmount);
	let winAmount = $derived(winAmountCents / 100);
	let isMaxWin = $derived(winAmountCents >= betAmount * 10000 * 100);
	
	// Format currency
	const formatCurrency = (amount: number) => {
		if (amount >= 1000000) return `$${(amount / 1000000).toFixed(2)}M`;
		if (amount >= 1000) return `$${(amount / 1000).toFixed(2)}K`;
		return `$${amount.toFixed(2)}`;
	};
</script>

<Container y={y} zIndex={90}>
	<!-- Bar background -->
	<Graphics
		draw={(g) => {
			// Dark background with gradient effect
			g.rect(0, 0, layout.width, barHeight);
			g.fill({ color: 0x0a0a1a, alpha: 0.95 });
			
			// Top border line
			g.rect(0, 0, layout.width, 2);
			g.fill({ color: COLORS.primary, alpha: 0.6 });
		}}
	/>
	
	<!-- Balance Section (Left) -->
	<Container x={20} y={barHeight / 2}>
		<Text
			anchor={{ x: 0, y: 0.5 }}
			y={-12}
			text="BALANCE"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.55,
				fontWeight: '600',
				fill: 0x888888,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 0, y: 0.5 }}
			y={10}
			text={formatCurrency(balance)}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.0,
				fontWeight: '700',
				fill: COLORS.primary,
			}}
		/>
	</Container>
	
	<!-- Bet Section (Center-Left) -->
	<Container x={layout.width * 0.25} y={barHeight / 2}>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={-12}
			text={stateUrlDerived.social() ? 'PLAY AMOUNT' : 'STAKE'}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.55,
				fontWeight: '600',
				fill: 0x888888,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={10}
			text={formatCurrency(betAmount)}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.0,
				fontWeight: '700',
				fill: COLORS.secondary,
			}}
		/>
	</Container>
	
	<!-- Win Section (Center-Right) - Shows God Mode outcome -->
	<Container x={layout.width * 0.5} y={barHeight / 2}>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={-14}
			text={isMaxWin ? ">>> MAX WIN <<<" : "WIN"}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * (isMaxWin ? 0.65 : 0.55),
				fontWeight: isMaxWin ? '900' : '600',
				fill: isMaxWin ? COLORS.maxWin : 0x888888,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={10}
			text={winAmount > 0 ? formatCurrency(winAmount) : '0× or 10,000×'}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * (isMaxWin ? 1.2 : 0.8),
				fontWeight: '700',
				fill: isMaxWin ? COLORS.maxWin : (winAmount > 0 ? COLORS.accent : 0x555555),
			}}
		/>
	</Container>
	
	<!-- God Mode Info (Right side) -->
	<Container x={layout.width - 20} y={barHeight / 2}>
		<Text
			anchor={{ x: 1, y: 0.5 }}
			y={-12}
			text="GOD MODE"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.6,
				fontWeight: '900',
				fill: COLORS.override,
				letterSpacing: 2,
			}}
		/>
		<Text
			anchor={{ x: 1, y: 0.5 }}
			y={8}
			text="RTP 97.00%"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.7,
				fontWeight: '700',
				fill: COLORS.primary,
			}}
		/>
	</Container>
</Container>
