<script lang="ts">
	/**
	 * Star Multiplier Display — canvas-space component (outside MainContainer)
	 * Star indicator above character's head, meteor flies to HUD WIN display.
	 * Board glow effects use mainLayout transform to convert grid → canvas coords.
	 */
	import { Container, Text } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { BOARD_DIMENSIONS, SYMBOL_SIZE, ICON_SCALE } from '../game/constants';
	import {
		characterAnchorX,
		getHudXPositions,
		getViewportTier,
		getCharacterHeightCanvas,
		mobileCharAnchorOffsetDesignPx,
		mobileHudBarDimensions,
		starAboveHeadOffsetDesignPx,
		resolvedDesktopStarMultiplierVideoHeightCanvasPx,
		useCompactMultiplierStarChip,
		usePhoneHudLayout,
	} from '../game/viewportLayout';
	import type { Position } from '../game/types';
	import { assetPath } from '../game/assetPath';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import WinTierVideo from './WinTierVideo.svelte';

	const context = getContext();

	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	let mainLayout = $derived(context.stateLayoutDerived.mainLayout());

	// Design scale (same as GameUI)
	const designW = 1366;
	const designH = 768;
	const s = (px: number) => px * Math.min(canvasSizes.width / designW, canvasSizes.height / designH);

	// Viewport (mirror GameUI: portrait = stack; phone HUD = bar + % columns in landscape too)
	let vw = $derived(canvasSizes.width);
	let vh = $derived(canvasSizes.height);
	let isPortrait = $derived(vh > vw);
	let usePhoneHud = $derived(usePhoneHudLayout(vw, vh));
	/** Phones only — portrait laptops/tablets keep full desktop WinTierVideo scale above the reels */
	let useCompactMultiplierStar = $derived(useCompactMultiplierStarChip(vw, vh));
	let isPopout = $derived(!isPortrait && vw < 1024);
	let isLaptop = $derived(!isPortrait && vw >= 1024 && vw < 1200);
	let viewportTier = $derived(getViewportTier(vw, vh));
	let mobileHudDims = $derived(usePhoneHud ? mobileHudBarDimensions(vw, vh) : null);
	let barW = $derived(mobileHudDims ? mobileHudDims.barW : s(920));
	let barH = $derived(mobileHudDims ? mobileHudDims.barH : barW / 6);

	// Character position (mirrors `GameUI.svelte` — keep star locked to the same anchor)
	let charHeight = $derived(getCharacterHeightCanvas(viewportTier, isPortrait, isPopout, isLaptop, s, vh));
	let charX = $derived(
		characterAnchorX(canvasSizes.width, viewportTier, isPortrait, isPopout, isLaptop, vh, s),
	);
	let charY = $derived(
		isPortrait
			? canvasSizes.height + s(mobileCharAnchorOffsetDesignPx(viewportTier))
			: canvasSizes.height - barH + s(60)
	);

	// Bottom HUD bar — mirror GameUI (`GameUI.svelte` barY / WIN value anchors)
	let barCX = $derived(canvasSizes.width / 2);
	let barY = $derived(canvasSizes.height - barH / 2 + s(6));
	let darkRightX = $derived(barCX + barW * 0.1);
	let barLeftEdge = $derived(barCX - barW / 2);
	let mainBarStart = $derived(barLeftEdge + barH + s(20));
	let hudX = $derived(getHudXPositions(usePhoneHud, barLeftEdge, barW, barH, mainBarStart, darkRightX, s));
	// WIN label/value center X matches GameUI; value text uses anchor top-center at (winHudX, winHudY)
	let winHudX = $derived(hudX.winX);
	let winHudY = $derived(barY + s(2));

	// MainContainer transform for board-to-canvas conversion
	let ml = $derived(mainLayout);
	let pivotX = $derived(ml.width * 0.5);
	let pivotY = $derived(ml.height * 0.5);

	// Board / frame in canvas px (mainLayout) — slot top for phone multiplier star anchor
	let boardCanvasX = $derived(ml.x + (boardLayout.x - pivotX) * ml.scale);
	let boardCanvasY = $derived(ml.y + (boardLayout.y - pivotY) * ml.scale);
	let boardCanvasH = $derived(boardLayout.height * ml.scale);
	// Top edge of reel grid in canvas px — multiplier star sits just above this on phone HUD
	let slotGridTopY = $derived(boardCanvasY - boardCanvasH / 2);
	let gapAboveSlotsPx = $derived(Math.max(3, Math.min(10, vw * 0.008)));

	function boardToCanvas(bx: number, by: number) {
		return {
			x: ml.x + (bx - pivotX) * ml.scale,
			y: ml.y + (by - pivotY) * ml.scale,
		};
	}

	let boardCanvasScale = $derived(ml.scale);

	// Star state
	let retainedStars: { positions: Position[]; multipliers: number[] } = $state({ positions: [], multipliers: [] });
	/** Tumbling cascade: RGS `runningTotal` (accumulated mult) between symbolMultipliersCollected events */
	let cascadeMultRunningTotal = $state(0);
	let glowFrame = $state(0);

	const STAR_VIDEOS = {
		idle: assetPath('/assets/newui/newhud/STAR IDLE MULTIPLIER NOT HIT.mp4'),
		active: assetPath('/assets/newui/newhud/STAR AWAKE MULTIPLIER IS HIT.mp4'),
	};

	/** Same as ReelSymbol: ST is awake as soon as the board shows a mult badge (2x, 3x, …). */
	function boardHasStWithMultiplier(): boolean {
		for (const reel of context.stateGame.board) {
			const syms = reel?.reelState?.symbols;
			if (!syms) continue;
			for (let idx = 1; idx <= BOARD_DIMENSIONS.y; idx++) {
				const raw = syms[idx]?.rawSymbol;
				if (raw?.name === 'ST' && (raw.multiplier ?? 0) > 1) return true;
			}
		}
		return false;
	}

	/** Sum of ST badge multipliers on the visible grid — matches book `starMultiplier.totalMultiplier` (not symbol win-badge collect sum). */
	let stBoardMultiplierSum = $derived.by(() => {
		let sum = 0;
		for (const reel of context.stateGame.board) {
			const syms = reel?.reelState?.symbols;
			if (!syms) continue;
			for (let idx = 1; idx <= BOARD_DIMENSIONS.y; idx++) {
				const raw = syms[idx]?.rawSymbol;
				if (raw?.name === 'ST') {
					const m = raw.multiplier ?? 0;
					if (m > 1) sum += m;
				}
			}
		}
		return sum;
	});

	/**
	 * Symbol `runningTotal` from `symbolMultipliersCollected` sums badges on **winning symbols** (already baked into line pays).
	 * The star payout uses **retained ST** multipliers only (`game_executables.py`). Prefer ST sum on chip so it matches meteor/HUD math.
	 */
	let chipMultiplierLabel = $derived(
		stBoardMultiplierSum > 1 ? stBoardMultiplierSum : cascadeMultRunningTotal,
	);

	/** Awake: ST on board, cascade mult accumulation, or post-tumble star retain. */
	let starAwake = $derived(
		boardHasStWithMultiplier() ||
			cascadeMultRunningTotal > 0 ||
			retainedStars.positions.length > 0,
	);
	let starVideoSrc = $derived(starAwake ? STAR_VIDEOS.active : STAR_VIDEOS.idle);

	// Persistent animation tick
	$effect(() => {
		let raf: number;
		let last = performance.now();
		const tick = (now: number) => {
			if (now - last >= 50) {
				glowFrame++;
				last = now;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	context.eventEmitter.subscribeOnMount({
		// Each tumble step: grow the number on the AWAKE star
		symbolMultipliersCollected: ({ runningTotal }: { runningTotal: number }) => {
			cascadeMultRunningTotal = runningTotal;
		},
		starRetain: ({ positions, multipliers }: { positions: Position[]; multipliers: number[] }) => {
			retainedStars = { positions, multipliers };
			// Math sums ST multipliers for `totalMultiplier`; align fallback label when symbolMultipliersCollected was omitted.
			if (multipliers.length > 0 && cascadeMultRunningTotal < 1) {
				cascadeMultRunningTotal = multipliers.reduce((a, m) => a + (m > 1 ? m : 0), 0);
			}
		},
		starMultiplierApply: (data: { totalMultiplier: number; preStarWin: number; finalWin: number }) => {
			launchMeteor(data.totalMultiplier, data.preStarWin, data.finalWin);
		},
		starClear: () => {
			retainedStars = { positions: [], multipliers: [] };
			cascadeMultRunningTotal = 0;
		},
		spinStart: () => {
			retainedStars = { positions: [], multipliers: [] };
			cascadeMultRunningTotal = 0;
		},
	});

	// Grid to canvas coordinates (board-local → canvas-space)
	// Server positions use rows 1-4 (1-indexed visible); subtract 1 to get visual row 0-3
	function gridToCanvas(pos: Position): { x: number; y: number } {
		const boardOriginX = boardLayout.x - boardLayout.width / 2;
		const boardOriginY = boardLayout.y - boardLayout.height / 2;
		const bx = boardOriginX + pos.reel * SYMBOL_SIZE + SYMBOL_SIZE / 2;
		const by = boardOriginY + (pos.row - 1) * SYMBOL_SIZE + SYMBOL_SIZE / 2;
		return boardToCanvas(bx, by);
	}

	let symbolCellCanvasPx = $derived((boardCanvasH / BOARD_DIMENSIONS.y) * ICON_SCALE);
	let desktopStarBasisH = $derived(
		useCompactMultiplierStar
			? 0
			: resolvedDesktopStarMultiplierVideoHeightCanvasPx(
					viewportTier,
					isPopout,
					s,
					vh,
					vw,
					symbolCellCanvasPx,
				),
	);
	/** Desktop/laptop/popout: ~2× prior hero scale vs layout basis (840-style ceiling via WinTierVideo). */
	let starDisplayH = $derived(
		useCompactMultiplierStar
			? symbolCellCanvasPx * 0.5
			: Math.min(
					desktopStarBasisH * 8.3,
					Math.min(vh * 0.62, vw * 0.56),
				),
	);
	/** Compact chip only: lift multiplier higher — intrinsic MP4 reads mid-frame otherwise (`starDisplayH` is layout-only). */
	let phoneStarExtraUpPx = $derived(Math.round(Math.min(96, Math.max(32, vh * 0.046 + symbolCellCanvasPx * 0.12))));
	let indicatorX = $derived(usePhoneHud ? boardCanvasX : isPortrait ? canvasSizes.width * 0.5 : charX);
	let indicatorY = $derived(
		useCompactMultiplierStar
			? slotGridTopY - gapAboveSlotsPx - starDisplayH / 2 - phoneStarExtraUpPx
			: usePhoneHud && isPortrait
				? slotGridTopY - gapAboveSlotsPx - starDisplayH / 2 - s(18)
				: charY - charHeight - s(starAboveHeadOffsetDesignPx(viewportTier, false, isPopout)),
	);
	/** Desktop: multiplier sits inside chroma star — scales with rendered MP4 height (keep below badge rim). */
	let multFontSize = $derived(
		useCompactMultiplierStar
			? Math.max(3, Math.min(starDisplayH * 0.68, starDisplayH - 1))
			: Math.max(
					s(14),
					Math.min(
						starDisplayH * 0.208,
						starDisplayH * 0.26 - s(14),
						vw * 0.036,
					),
				),
	);
	/** Desktop/laptop: chroma badge sits mid-frame — lift digits toward badge interior (+1 step vs prior). */
	let desktopStarMultLiftPx = $derived(Math.max(s(26), vh * 0.03));
	let starMultTextY = $derived(
		useCompactMultiplierStar
			? starDisplayH * 0.3
			: starDisplayH * 0.258 - desktopStarMultLiftPx * 4,
	);

	// No idle bob scale on compact chip — would inflate the tiny multiplier vs WinTierVideo height
	let activeGlowScale = $derived(
		useCompactMultiplierStar ? 1.0 : starAwake ? 1.0 : 1.0 + Math.sin(glowFrame * 0.1) * 0.06,
	);

	// Meteor animation state — flies from star indicator to HUD balance display
	let meteorActive = $state(false);
	let meteorProgress = $state(0);
	let meteorStartX = $state(0);
	let meteorStartY = $state(0);
	let meteorEndX = $state(0);
	let meteorEndY = $state(0);
	let meteorMultiplier = $state(0);
	let meteorPreWin = $state(0);
	let meteorFinalWin = $state(0);

	let meteorX = $derived(meteorStartX + (meteorEndX - meteorStartX) * Math.pow(meteorProgress, 0.6));
	let meteorY = $derived(meteorStartY + (meteorEndY - meteorStartY) * Math.pow(meteorProgress, 0.6)
		- Math.sin(meteorProgress * Math.PI) * 60);
	let meteorAlpha = $derived(meteorProgress < 0.9 ? 1 : 1 - (meteorProgress - 0.9) * 10);
	let meteorScale = $derived(1.4 - meteorProgress * 0.6);

	function launchMeteor(mult: number, preWin: number, finalWin: number) {
		meteorMultiplier = mult;
		meteorPreWin = preWin;
		meteorFinalWin = finalWin;
		meteorStartX = indicatorX;
		meteorStartY = indicatorY;
		// Target: HUD TOTAL/WIN readout (bottom bar)
		meteorEndX = winHudX;
		meteorEndY = winHudY;

		meteorProgress = 0;
		meteorActive = true;

		const startTime = performance.now();
		const duration = 700;
		const animate = (now: number) => {
			const t = Math.min((now - startTime) / duration, 1);
			meteorProgress = t;
			if (t < 1) {
				requestAnimationFrame(animate);
			} else {
				setTimeout(() => {
					meteorActive = false;
				}, 300);
			}
		};
		requestAnimationFrame(animate);
	}
</script>

<!-- Canvas-space star; stacks via z-index once stage.sortableChildren is enabled (see InitialiseApplication). -->
<Container
	x={indicatorX}
	y={indicatorY}
	scale={{ x: activeGlowScale, y: activeGlowScale }}
	zIndex={105}
>
	<WinTierVideo
		x={0}
		y={0}
		intrinsicScale={useCompactMultiplierStar ? 0.5 : undefined}
		height={useCompactMultiplierStar ? undefined : starDisplayH}
		src={starVideoSrc}
		loop={!starAwake}
		visible={true}
		zIndex={0}
		greenScreen={true}
	/>
	{#if starAwake && chipMultiplierLabel > 0}
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={starMultTextY}
			zIndex={10}
			text={`${chipMultiplierLabel % 1 === 0 ? chipMultiplierLabel : chipMultiplierLabel.toFixed(1)}x`}
			style={{
				fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
				fontSize: multFontSize,
				fontWeight: '900',
				fill: 0xffffff,
				stroke: { color: 0x2a1030, width: useCompactMultiplierStar ? 2 : Math.max(3, Math.round(multFontSize * 0.07)) },
				dropShadow: { color: 0xffee44, blur: useCompactMultiplierStar ? 4 : 10, distance: 0, alpha: 0.55 },
			}}
		/>
	{/if}
</Container>

<!-- Board glow effects on retained star positions (canvas-space) -->
{#if retainedStars.positions.length > 0}
	{#each retainedStars.positions as pos, i}
		{@const pt = gridToCanvas(pos)}
		{@const mult = retainedStars.multipliers[i] ?? 2}
		<!-- Multiplier text centered on symbol — no circles or rings -->
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			x={pt.x}
			y={pt.y}
			zIndex={196}
			text={`${mult}x`}
			style={{
				fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
				fontSize: 22 * boardCanvasScale,
				fontWeight: '900',
				fill: 0xffee44,
				dropShadow: { color: 0x000000, blur: 6, distance: 2, alpha: 0.9 },
			}}
		/>
	{/each}
{/if}

<!-- ── METEOR ANIMATION (multiplier flies to HUD WIN display) ───────────── -->
{#if meteorActive}
<Container
	x={meteorX}
	y={meteorY}
	zIndex={300}
	scale={{ x: meteorScale, y: meteorScale }}
	alpha={meteorAlpha}
>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		text={`${bookEventAmountToCurrencyString(meteorPreWin)} × ${meteorMultiplier % 1 === 0 ? meteorMultiplier : meteorMultiplier.toFixed(1)} → ${bookEventAmountToCurrencyString(meteorFinalWin)}`}
		style={{
			fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
			fontSize: 16,
			fontWeight: '900',
			fill: 0xffffff,
			dropShadow: { color: 0xffee44, blur: 8, distance: 0, alpha: 0.8 },
		}}
	/>
</Container>
{/if}
