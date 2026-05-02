<script lang="ts">
	/**
	 * Gold amount for **this tumble step only** (increment from book `updateTumbleWin`).
	 * HUD WIN stays the cumulative round total — this overlay answers “what did this cascade add.”
	 *
	 * Placement: above the reels on desktop/laptop; below the frame on phone HUD only.
	 */
	import { Container, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { audioManager } from '../game/audioManager';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { useCompactMultiplierStarChip, usePhoneHudLayout } from '../game/viewportLayout';

	const context = getContext();

	let maxWinActive = $state(false);

	let displayedTotal = $state(0);
	let targetTotal = $state(0);
	let showRunningTotal = $state(false);
	let countUpRafId: number | null = null;

	let totalBounceScale = $state(1);
	let bounceRafId: number | null = null;

	let hasWinsThisSpin = $state(false);

	function triggerBounce() {
		if (bounceRafId) cancelAnimationFrame(bounceRafId);
		const start = performance.now();
		const DURATION = 350;
		const tick = (now: number) => {
			const t = Math.min((now - start) / DURATION, 1);
			if (t < 0.2) {
				totalBounceScale = 1 + (t / 0.2) * 0.25;
			} else {
				const decay = (t - 0.2) / 0.8;
				totalBounceScale = 1.25 - decay * 0.25;
			}
			if (t < 1) {
				bounceRafId = requestAnimationFrame(tick);
			} else {
				totalBounceScale = 1;
				bounceRafId = null;
			}
		};
		bounceRafId = requestAnimationFrame(tick);
	}

	function startCountUp(target: number) {
		targetTotal = target;
		if (!showRunningTotal) {
			showRunningTotal = true;
			displayedTotal = 0;
		}
		triggerBounce();
		if (countUpRafId) cancelAnimationFrame(countUpRafId);
		const startVal = displayedTotal;
		const startTime = performance.now();
		const DURATION = 400;

		const tick = (now: number) => {
			const elapsed = now - startTime;
			const progress = Math.min(elapsed / DURATION, 1);
			const ease = 1 - (1 - progress) * (1 - progress);
			displayedTotal = startVal + (target - startVal) * ease;
			if (progress < 1) {
				countUpRafId = requestAnimationFrame(tick);
			} else {
				displayedTotal = target;
				countUpRafId = null;
			}
		};
		countUpRafId = requestAnimationFrame(tick);
	}

	const winToCurrency = (centibets: number) => bookEventAmountToCurrencyString(centibets);

	context.eventEmitter.subscribeOnMount({
		winShow: () => {
			audioManager.playSfx('cardSound');
		},
		winHide: () => {},
		spinStart: () => {
			showRunningTotal = false;
			displayedTotal = 0;
			targetTotal = 0;
			maxWinActive = false;
			hasWinsThisSpin = false;
			if (countUpRafId) {
				cancelAnimationFrame(countUpRafId);
				countUpRafId = null;
			}
		},
		spinEnd: () => {
			if (!hasWinsThisSpin) {
				showRunningTotal = false;
			}
		},
		maxWinTriggered: () => {
			maxWinActive = true;
			showRunningTotal = false;
		},
		maxWinAnimation: () => {
			maxWinActive = true;
			showRunningTotal = false;
		},
		tumbleWinIncremental: ({ incremental }: { incremental: number }) => {
			if (maxWinActive) return;
			if (incremental <= 0) return;
			hasWinsThisSpin = true;
			startCountUp(incremental);
		},
		starMultiplierApply: ({ finalWin, preStarWin }: { finalWin: number; preStarWin: number }) => {
			if (maxWinActive) return;
			const boost = Math.max(0, finalWin - preStarWin);
			if (boost > 0) {
				hasWinsThisSpin = true;
				startCountUp(boost);
			} else {
				showRunningTotal = false;
			}
		},
		winUpdate: ({ winLevelData: d }) => {
			if (d?.alias === 'max') {
				maxWinActive = true;
				showRunningTotal = false;
			}
		},
	});

	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	let mainLayout = $derived(context.stateLayoutDerived.mainLayout());

	let ml = $derived(mainLayout);
	let pivotX = $derived(ml.width * 0.5);
	let pivotY = $derived(ml.height * 0.5);

	let boardCanvasX = $derived(ml.x + (boardLayout.x - pivotX) * ml.scale);
	let boardCanvasY = $derived(ml.y + (boardLayout.y - pivotY) * ml.scale);
	let boardCanvasH = $derived(boardLayout.height * ml.scale);

	let vw = $derived(canvasSizes.width);
	let vh = $derived(canvasSizes.height);

	let phoneHud = $derived(usePhoneHudLayout(vw, vh));
	const boardTop = $derived(boardCanvasY - boardCanvasH / 2);
	const boardBottom = $derived(boardCanvasY + boardCanvasH / 2);
	/**
	 * Phone: below reels — nudge down so caps/digits don’t clip the frame lip above.
	 * Desktop: above reels — nudge up so descenders / shadow clear the frame below.
	 */
	let spinRunningTotalCanvasY = $derived(
		phoneHud
			? boardBottom + boardCanvasH * 0.142 + vw * 0.036
			: boardTop - boardCanvasH * 0.124 - vw * 0.022,
	);

	let spinRunningFontSize = $derived(REM * (useCompactMultiplierStarChip(vw, vh) ? 1.85 : 2.2));

	let runningTotalDisplay = $derived(winToCurrency(displayedTotal));
</script>

{#if showRunningTotal && !maxWinActive}
	<Container
		x={boardCanvasX}
		y={spinRunningTotalCanvasY}
		zIndex={615}
		scale={{ x: totalBounceScale, y: totalBounceScale }}
		eventMode="none"
	>
		<Text
			anchor={{ x: 0.5, y: 0 }}
			text={runningTotalDisplay}
			style={{
				fontFamily: 'Poppins',
				fontSize: spinRunningFontSize,
				fontWeight: '900',
				fill: 0xffd700,
				letterSpacing: 2,
				dropShadow: {
					color: 0x000000,
					blur: 8,
					distance: 2,
					angle: Math.PI / 4,
				},
			}}
		/>
	</Container>
{/if}
