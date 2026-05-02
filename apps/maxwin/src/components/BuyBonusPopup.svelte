<script lang="ts">
	/**
	 * MAX WIN - Buy Bonus Popup (PixiJS overlay)
	 * Shows the "Buy Bonus" dialog PNG, bet +/- controls, and a Continue button.
	 */
	import { Container, Graphics, Sprite, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { stateBet, stateModal, stateConfig, stateUrlDerived } from 'state-shared';
	import { stateBonus } from 'components-ui-html';
	import { numberToCurrencyString } from 'utils-shared/amount';
	import { audioManager } from '../game/audioManager';

	const context = getContext();
	
	let visible = $derived(stateModal.modal?.name === 'buyBonusConfirmPixi');
	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	const isSocialCasino = $derived(
		!!stateConfig.jurisdiction?.socialCasino || stateUrlDerived.social(),
	);
	const featureCostPrefix = $derived(isSocialCasino ? 'FEATURE COST' : 'TOTAL COST');

	// Bet levels & navigation (mirrors GameUI logic)
	let betLevels = $derived(stateConfig.betAmountOptions.length > 0 ? stateConfig.betAmountOptions : [1]);
	let currentIndex = $derived(betLevels.findIndex((l: number) => Math.abs(l - stateBet.betAmount) < 0.001));
	let atMinBet = $derived(currentIndex <= 0);
	let atMaxBet = $derived(currentIndex >= betLevels.length - 1);
	let totalCost = $derived(stateBet.betAmount * 100);
	let costLabel = $derived(numberToCurrencyString(totalCost));
	let insufficientBalance = $derived(stateBet.balanceAmount < totalCost);

	function increaseBet() {
		if (atMaxBet) return;
		audioManager.playButtonClick();
		stateBet.betAmount = betLevels[currentIndex + 1];
	}

	function decreaseBet() {
		if (atMinBet) return;
		audioManager.playButtonClick();
		stateBet.betAmount = betLevels[currentIndex - 1];
	}
	
	function handleConfirm() {
		if (insufficientBalance) return;
		audioManager.playButtonClick();
		stateBet.activeBetModeKey = stateBonus.selectedBetModeKey;
		context.eventEmitter.broadcast({ type: 'bet' });
		stateModal.modal = null;
	}
	
	function handleClose() {
		audioManager.playButtonClick();
		stateModal.modal = null;
	}
</script>

{#if visible}
	<!-- Dark backdrop — tap to close -->
	<Container zIndex={600}>
		<Graphics
			draw={(g) => {
				g.rect(0, 0, canvasSizes.width, canvasSizes.height);
				g.fill({ color: 0x000000, alpha: 0.7 });
			}}
			eventMode="static"
			onpointerup={handleClose}
		/>
	</Container>
	
	<!-- Popup content — phones: nearly full width + taller so PNG copy + controls stay legible -->
	{@const shortSide = Math.min(canvasSizes.width, canvasSizes.height)}
	{@const isPhoneCanvas = canvasSizes.height > canvasSizes.width || shortSide <= 520}
	{@const imgSize = isPhoneCanvas
		? Math.min(canvasSizes.width * 0.94, Math.max(canvasSizes.height * 0.48, shortSide * 0.72))
		: Math.min(canvasSizes.width * 0.55, canvasSizes.height * 0.7)}
	{@const sc = (px: number) => px * (imgSize / (isPhoneCanvas ? 520 : 600))}
	<Container
		x={canvasSizes.width / 2}
		y={canvasSizes.height / 2 - sc(60)}
		zIndex={601}
		eventMode="static"
	>
		<Sprite key="buyBonusPopup" anchor={{ x: 0.5, y: 0.5 }} width={imgSize} height={imgSize} eventMode="static" />
		
		<!-- Close X button (top-right of image) -->
		<Container
			x={imgSize / 2 - sc(30)}
			y={-imgSize / 2 + sc(30)}
			eventMode="static"
			cursor="pointer"
			onpointerup={handleClose}
		>
			<Graphics
				draw={(g) => {
					g.circle(0, 0, sc(22));
					g.fill({ color: 0x000000, alpha: 0.5 });
					const sz = sc(8);
					g.moveTo(-sz, -sz); g.lineTo(sz, sz);
					g.moveTo(sz, -sz); g.lineTo(-sz, sz);
					g.stroke({ width: 3, color: 0xffffff, alpha: 0.9 });
				}}
			/>
		</Container>

		<!-- Bet adjustment row: [ - ]  BET AMOUNT  [ + ] -->
		{@const rowY = imgSize / 2 + sc(30)}
		{@const btnR = sc(24)}
		{@const btnSpacing = sc(130)}

		<!-- Minus button -->
		<Container
			x={-btnSpacing}
			y={rowY}
			eventMode="static"
			cursor={atMinBet ? 'default' : 'pointer'}
			alpha={atMinBet ? 0.35 : 1}
			onpointerup={decreaseBet}
		>
			<Graphics
				draw={(g) => {
					g.circle(0, 0, btnR);
					g.fill({ color: 0x1a1a2e });
					g.stroke({ width: 2, color: 0xffe066 });
					const bar = btnR * 0.45;
					g.moveTo(-bar, 0); g.lineTo(bar, 0);
					g.stroke({ width: 3, color: 0xffe066 });
				}}
			/>
		</Container>

		<!-- Bet amount label -->
		<Text
			text={numberToCurrencyString(stateBet.betAmount)}
			x={0}
			y={rowY}
			anchor={{ x: 0.5, y: 0.5 }}
			style={{ fontFamily: 'Poppins', fontSize: sc(isPhoneCanvas ? 28 : 22), fontWeight: '900', fill: 0xffffff, letterSpacing: 1 }}
		/>

		<!-- Plus button -->
		<Container
			x={btnSpacing}
			y={rowY}
			eventMode="static"
			cursor={atMaxBet ? 'default' : 'pointer'}
			alpha={atMaxBet ? 0.35 : 1}
			onpointerup={increaseBet}
		>
			<Graphics
				draw={(g) => {
					g.circle(0, 0, btnR);
					g.fill({ color: 0x1a1a2e });
					g.stroke({ width: 2, color: 0xffe066 });
					const bar = btnR * 0.45;
					g.moveTo(-bar, 0); g.lineTo(bar, 0);
					g.moveTo(0, -bar); g.lineTo(0, bar);
					g.stroke({ width: 3, color: 0xffe066 });
				}}
			/>
		</Container>

		<!-- Total cost label -->
		<Text
			text={`${featureCostPrefix}: ${costLabel}`}
			x={0}
			y={rowY + sc(40)}
			anchor={{ x: 0.5, y: 0.5 }}
			style={{ fontFamily: 'Poppins', fontSize: sc(isPhoneCanvas ? 18 : 14), fontWeight: '700', fill: 0xaaaacc, letterSpacing: 1 }}
		/>

		<!-- CONTINUE button -->
		{@const btnW = sc(isPhoneCanvas ? 260 : 220)}
		{@const btnH = sc(isPhoneCanvas ? 58 : 50)}
		{@const btnY = rowY + sc(isPhoneCanvas ? 108 : 95)}
		<Container
			x={0}
			y={btnY}
			eventMode="static"
			cursor={insufficientBalance ? 'default' : 'pointer'}
			alpha={insufficientBalance ? 0.4 : 1}
			onpointerup={handleConfirm}
		>
			<Graphics
				draw={(g) => {
					g.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, sc(12));
					g.fill({ color: 0x22b14c });
					g.stroke({ width: 2, color: 0x44ff88 });
				}}
			/>
			<Text
				text="CONTINUE"
				anchor={{ x: 0.5, y: 0.5 }}
				style={{ fontFamily: 'Poppins', fontSize: sc(isPhoneCanvas ? 24 : 20), fontWeight: '900', fill: 0xffffff, letterSpacing: 2 }}
			/>
		</Container>
	</Container>
{/if}
