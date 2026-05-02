<script lang="ts">
	/**
	 * MAX WIN - System Status Display
	 * Shows God Mode state: SYSTEM STABLE / SYSTEM OVERRIDDEN / MAX WIN ACHIEVED
	 * Hidden by default - only shows during special states
	 */
	import { Text, Container, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';
	import { stateBet } from 'state-shared';

	const context = getContext();
	
	// Get current system state from derived
	let systemState = $derived(context.stateGameDerived.systemState());
	
	// Track max win amount
	let maxWinAmount = $state(0);
	
	// Beating animation state
	let textScale = $state(1);
	let beatFrame = $state(0);
	
	// Subscribe to max win event to get amount
	context.eventEmitter.subscribeOnMount({
		maxWinTriggered: ({ amount }) => {
			// Always set a value - use amount if provided, otherwise calculate from bet
			maxWinAmount = amount || (stateBet.betAmount || 1) * 10000 * 100;
		},
	});
	
	// Also set amount when state changes to maxwin (backup)
	$effect(() => {
		if (systemState === 'maxwin' && maxWinAmount === 0) {
			maxWinAmount = (stateBet.betAmount || 1) * 10000 * 100;
		}
	});
	
	// Beating animation effect for max win
	$effect(() => {
		if (systemState !== 'maxwin') {
			textScale = 1;
			return;
		}
		
		const interval = setInterval(() => {
			beatFrame++;
			// Heartbeat-like pulse: quick expand, slow contract
			textScale = 1 + Math.sin(beatFrame * 0.25) * 0.08;
		}, 50);
		return () => clearInterval(interval);
	});
	
	// Only show during maxwin or override states, not during idle/normal play
	let showStatus = $derived(systemState === 'maxwin' || systemState === 'override');
	
	// Map state to display text - clean MAX WIN text
	let statusText = $derived(
		systemState === 'maxwin' ? '🎉🎊 MAX WIN!! 🎊🎉' :
		systemState === 'override' ? 'SYSTEM OVERRIDE' :
		''
	);
	
	// Win amount text - positioned below MAX WIN text, above frame
	let winAmountText = $derived(
		systemState === 'maxwin' ? `You just won $${(maxWinAmount / 100).toLocaleString()}!` : ''
	);
	
	// Color based on state
	let statusColor = $derived(
		systemState === 'maxwin' ? COLORS.maxWin :
		systemState === 'override' ? COLORS.override :
		COLORS.primary
	);
	
	// Position at top of screen
	let layout = $derived(context.stateLayoutDerived.mainLayout());
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	
	// Calculate positions - MAX WIN text above frame, win amount below frame
	const BOARD_HEIGHT = 480; // From constants
	let frameTop = $derived(boardLayout.y - BOARD_HEIGHT / 2 - 50); // Position for MAX WIN text (above frame)
	let frameBottom = $derived(boardLayout.y + BOARD_HEIGHT / 2 + 50); // Position for win amount (below frame)
</script>

{#if showStatus && systemState !== 'maxwin'}
	<!-- Only show for override state, not maxwin -->
	<Container
		x={layout.width / 2 + 250}
		y={80}
		zIndex={200}
		scale={{ x: textScale, y: textScale }}
	>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			text={statusText}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.5,
				fontWeight: '900',
				fill: statusColor,
				letterSpacing: 6,
				dropShadow: true,
				dropShadowColor: statusColor,
				dropShadowBlur: 20,
				dropShadowAlpha: 1.0,
			}}
		/>
	</Container>
{/if}
