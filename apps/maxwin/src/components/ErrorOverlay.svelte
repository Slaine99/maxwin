<script lang="ts">
	/**
	 * MAX WIN - Error Overlay
	 * On loss: error image slides in covering a portion of reels (varies which rows).
	 * The image is "pre-cut" to exactly the coverage height, then slides into position.
	 * On max win: displays the winning amount above the System Override text.
	 */
	import { Container, Sprite, Rectangle } from 'pixi-svelte';
	import { stateBet } from 'state-shared';
	import { getContext } from '../game/context';
	import { BOARD_SIZES, FRAME_SCALE, FRAME_PADDING } from '../game/constants';
	import { lastErrorOverlay } from '../game/roundRuntimeState';

	const context = getContext();
	
	let show = $state(false);
	
	// Cover config — row-based integers so edges always snap to row boundaries
	let numRowsCovered = $state(2); // 1, 2, or 3 full rows
	let startRow = $state(0);       // which row the cover starts at (0-based)
	let slideProgress = $state(0);  // 0→1 animation progress
	
	const boardWidth = BOARD_SIZES.width;
	const boardHeight = BOARD_SIZES.height;
	const TOTAL_ROWS = 4;
	const ROW_HEIGHT = boardHeight / TOTAL_ROWS; // 140px exactly
	
	// ═══ TUNING PARAMETERS ═══════════════════════════════════════════════════
	// Width of the error image (how wide it stretches across the board)
	const ERROR_WIDTH = boardWidth + 170 * FRAME_SCALE;
	
	// Extra pixels to push the error image past the board edge to the frame edge.
	// Only applied when the cover starts at row 0 (top) or last row (bottom).
	const EDGE_EXTRA_PX = 15;
	
	// Horizontal offset to nudge the cover to the right (positive = rightward)
	const COVER_OFFSET_X = 5;
	// ═══════════════════════════════════════════════════════════════════════════
	
	let slideAnimId: number | null = null;
	
	context.eventEmitter.subscribeOnMount({
		// Show error overlay early — fires right after bet is generated, while
		// reels are still spinning. Slides DOWN with varied row coverage.
		// This syncs visually with the reel animation.
		errorOverlayReady: () => {
			if (!lastErrorOverlay) return;
			
			// Map heightPercent to exact row count: 1, 2, or 3 full rows
			const hp = lastErrorOverlay.heightPercent;
			numRowsCovered = hp <= 0.37 ? 1 : hp <= 0.56 ? 2 : 3;
			
			// Use the SAME position ('top'/'bottom') from runtime round state so
			// the visual coverage matches getUncoveredRows() exactly.
			//   position='top'    → startRow = 0 (cover starts at top)
			//   position='bottom' → startRow = TOTAL_ROWS - numRowsCovered
			startRow = lastErrorOverlay.position === 'top'
				? 0
				: TOTAL_ROWS - numRowsCovered;
			
			runSlide();
		},

		reelsMoving: () => {
			// Hide error overlay only when reels actually start moving.
			// This fires right before preSpin(), AFTER the auto-spin pause,
			// so covered symbols are never exposed between spins.
			show = false;
			slideProgress = 0;
			if (slideAnimId) { cancelAnimationFrame(slideAnimId); slideAnimId = null; }
		},
	});
	
	// Extract the slide animation into a helper so both events can share it
	const runSlide = () => {
		show = true;
		slideProgress = 0;
		if (slideAnimId) { cancelAnimationFrame(slideAnimId); slideAnimId = null; }
		// Fast 150ms ease-out — snaps into place smoothly with the spin
		const SLIDE_DURATION = 80;
		const startTime = performance.now();
		const animateSlide = (now: number) => {
			const elapsed = now - startTime;
			const t = Math.min(elapsed / SLIDE_DURATION, 1);
			// Ease-out: fast start, smooth deceleration into place
			slideProgress = 1 - Math.pow(1 - t, 2);
			if (t < 1) {
				slideAnimId = requestAnimationFrame(animateSlide);
			} else {
				slideProgress = 1;
				slideAnimId = null;
			}
		};
		slideAnimId = requestAnimationFrame(animateSlide);
	};

	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	
	// Pixel-exact height: exactly N rows, no fractional bleeding.
	// Extend by EDGE_EXTRA_PX at the top (row 0) and/or bottom (last row) to
	// cover the frame gap that exists beyond the board grid on both sides.
	let topExtra = $derived(startRow === 0 ? EDGE_EXTRA_PX : 0);
	let bottomExtra = $derived(startRow + numRowsCovered === TOTAL_ROWS ? EDGE_EXTRA_PX : 0);
	let cutHeight = $derived(numRowsCovered * ROW_HEIGHT + topExtra + bottomExtra);
	
	// Pick the correct error image based on how many rows are covered
	let errorSpriteKey = $derived(
		numRowsCovered === 1 ? 'errorImage1Row'
		: numRowsCovered === 3 ? 'errorImage3Row'
		: 'errorImage2Row'
	);
	
	// Position calculation: top-left of image slides in from above.
	// targetStartY = exact top of startRow, shifted up by topExtra so it meets the frame edge.
	let errorY = $derived.by(() => {
		const targetStartY = -boardHeight / 2 + startRow * ROW_HEIGHT - topExtra;
		const hiddenY = targetStartY - cutHeight; // fully above the board
		return hiddenY + (targetStartY - hiddenY) * slideProgress;
	});


</script>

<!-- ══ ERROR IMAGE — pre-cut to coverage height, slides in with varied row coverage ══ -->
{#if show}
	<Container
		x={boardLayout.x + COVER_OFFSET_X}
		y={boardLayout.y}
		zIndex={185}
	>
		<!-- Mask: clip the sliding error image to the frame area so it doesn't appear outside -->
		<Rectangle
			isMask
			x={-ERROR_WIDTH / 2}
			y={-boardHeight / 2 - EDGE_EXTRA_PX}
			width={ERROR_WIDTH}
			height={boardHeight + EDGE_EXTRA_PX * 2}
		/>
		<Sprite
			key={errorSpriteKey}
			anchor={{ x: 0.5, y: 0 }}
			x={0}
			y={errorY}
			width={ERROR_WIDTH}
			height={cutHeight}
		/>

	</Container>
{/if}

