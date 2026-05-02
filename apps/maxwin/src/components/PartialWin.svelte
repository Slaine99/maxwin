<script lang="ts">
	/**
	 * MAX WIN - Partial Win Calculation Display
	 * Shows the win calculation breakdown (e.g. "$2.00 x 3 = $6.00") above the frame.
	 * Uses canvas coordinates (like GameUI.svelte) — NOT inside MainContainer.
	 */
	import { Container, Text } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { FRAME_PADDING } from '../game/constants';
	import { stateBet } from 'state-shared';
	import { bookEventAmountToNormalisedAmount, numberToCurrencyString } from 'utils-shared/amount';
	import { getLastPartialWins, type PartialWinRow } from '../game/roundRuntimeState';

	const context = getContext();

	let partialWinInfo: PartialWinRow[] = $state([]);
	let showCalculation = $state(false);

	context.eventEmitter.subscribeOnMount({
		spinStart: () => {
			showCalculation = false;
			partialWinInfo = [];
		},
		spinEnd: () => {
			partialWinInfo = getLastPartialWins();
			showCalculation = partialWinInfo.length > 0;
		},
	});

	// Canvas coordinate conversion (same math as GameUI.svelte)
	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	let mainLayout = $derived(context.stateLayoutDerived.mainLayout());

	let ml = $derived(mainLayout);
	let pivotX = $derived(ml.width * 0.5);
	let pivotY = $derived(ml.height * 0.5);

	// Board center in canvas pixels
	let boardCanvasX = $derived(ml.x + (boardLayout.x - pivotX) * ml.scale);
	let boardCanvasY = $derived(ml.y + (boardLayout.y - pivotY) * ml.scale);
	let boardCanvasH = $derived(boardLayout.height * ml.scale);

	// Design scale (same as GameUI)
	const designW = 1366;
	const designH = 768;
	const s = (px: number) => px * (Math.min(canvasSizes.width / designW, canvasSizes.height / designH));

	// Position: above the board top edge, above the frame padding
	let textX = $derived(boardCanvasX);
	let textY = $derived(boardCanvasY - boardCanvasH / 2 - FRAME_PADDING * ml.scale + s(5));

	let playAmount = $derived(stateBet.wageredBetAmount);

	// Build the calculation text
	let partialWinText = $derived.by(() => {
		if (partialWinInfo.length === 0) return '';
		return partialWinInfo
			.map((pw) => {
				const lineBet = numberToCurrencyString(playAmount);
				const lineWin = numberToCurrencyString(bookEventAmountToNormalisedAmount(pw.win));
				return `${lineBet} x ${pw.count} = ${lineWin}`;
			})
			.join('  |  ');
	});
</script>

<!-- Show win calculation only when there's a partial win -->
{#if showCalculation}
<Text
	anchor={{ x: 0.5, y: 1.0 }}
	x={textX}
	y={textY}
	zIndex={999}
	text={partialWinText}
	style={{
		fontFamily: 'Arial, sans-serif',
		fontSize: s(20),
		fontWeight: '700',
		fill: 0xffe066,
		dropShadow: {
			color: 0x000000,
			blur: 8,
			distance: 3,
			angle: Math.PI / 4,
		},
	}}
/>
{/if}
