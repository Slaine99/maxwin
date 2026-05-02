<script lang="ts">
	/**
	 * MAX WIN - System Override Outro (Free Spin End)
	 * Shows Scatter Won PNG with total winnings inside the board frame
	 */
	import { Container, Sprite, Text, REM, Graphics } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { BOARD_SIZES } from '../game/constants';
	import type { WinLevelData } from '../game/winLevelMap';
	import { audioManager } from '../game/audioManager';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';

	const context = getContext();
	
	let visible = $state(false);
	let amount = $state(0);
	let winLevelData = $state<WinLevelData | null>(null);
	
	// Convert book amount (centibets) to currency string for display
	let displayAmount = $derived(bookEventAmountToCurrencyString(amount));
	
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	
	// Size to cover the entire frame (you-have-won-amount.png is 1536x1024, same as intro)
	const OUTRO_RATIO = 1536 / 1024;
	const coverH = BOARD_SIZES.height + 40;
	const coverW = coverH * OUTRO_RATIO;
	
	context.eventEmitter.subscribeOnMount({
		freeSpinOutroShow: () => { 
			visible = true;
		},
		freeSpinOutroHide: async () => { 
			visible = false;
		},
		freeSpinOutroCountUp: async ({ amount: a, winLevelData: w }) => {
			amount = a;
			winLevelData = w;
			// Count up animation with tick sounds
			const ticks = 8;
			for (let i = 0; i < ticks; i++) {
				setTimeout(() => audioManager.playSfx('reelTick'), i * 350);
			}
			await new Promise(resolve => setTimeout(resolve, 3000));
		},
	});
</script>

{#if visible}
	<!-- You Have Won amount PNG — behind frame border, between symbols and frame -->
	<Container zIndex={180} x={boardLayout.x} y={boardLayout.y}>
		<!-- Rounded-corner mask -->
		<Graphics isMask draw={(g) => {
			g.roundRect(-coverW / 2, -coverH / 2, coverW, coverH, 14);
			g.fill(0xffffff);
		}} />
		<Sprite
			key="youHaveWonAmount"
			anchor={{ x: 0.5, y: 0.5 }}
			width={coverW}
			height={coverH}
		/>
		<!-- Win amount centered in the glowing box (lower portion of image) -->
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={coverH * 0.03}
			text={displayAmount}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 4,
				fontWeight: '900',
				fill: 0xffffff,
				letterSpacing: 3,
				dropShadow: { color: 0x6633cc, blur: 12, distance: 0, alpha: 0.9 },
			}}
		/>
	</Container>
{/if}
