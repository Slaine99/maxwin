<script lang="ts">
	/**
	 * MAX WIN - Board Frame Component (Kawaii Redesign)
	 * Uses new blue frame with gold stars asset
	 */
	import { Container, Sprite, Graphics } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { BOARD_SIZES, COLORS, FRAME_PADDING } from '../game/constants';

	const context = getContext();
	
	let showGlow = $state(false);
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	const isFeatureMode = $derived(context.stateGame.gameType === 'freegame');
	
	// Subscribe to glow events
	context.eventEmitter.subscribeOnMount({
		boardFrameGlowShow: () => { showGlow = true; },
		boardFrameGlowHide: () => { showGlow = false; },
	});
	
	// ═══ TUNING ══════════════════════════════════════════════════════════════
	// Blue background fill scale (uniform, preserves aspect ratio)
	// 1.0 = fills entire frame, 0.9 = 90%, 0.8 = 80%, etc.
	const BG_SCALE = 0.82;
	// ═══════════════════════════════════════════════════════════════════════════

	// ═══ BOARD OVERLAY OPACITY ══════════════════════════════════════════════
	// Dark base layer behind the blue fill ("OVERLAY FOR FRAME SCREEN")
	// 0 = fully transparent (game BG shows fully), 1 = fully opaque (solid dark)
	const BOARD_OVERLAY_ALPHA = 0.85;
	// ═══════════════════════════════════════════════════════════════════════════
	
	// Frame border overlay dimensions (decorative border with gold stars)
	const frameWidth = BOARD_SIZES.width + FRAME_PADDING * 2;
	const frameHeight = frameWidth / (4764 / 3596);
	
	// overlayFrame sized to match FRAME OVERLAY 1 (FrameBorder) exactly
	const BORDER_SCALE = 1.03;
	const overlayW = frameWidth - 100 * BORDER_SCALE;
	const overlayH = frameHeight  * BORDER_SCALE - 160;
	
	// Background scaled uniformly (maintains aspect ratio — both axes same multiplier)
	const bgWidth = frameWidth * BG_SCALE;
	const bgHeight = frameHeight * BG_SCALE - 20;
</script>

<Container
	x={boardLayout.x}
	y={boardLayout.y}
>
	<!-- Dark base behind the blue — sized to match Frame Overlay 1 -->
	<Sprite
		key="overlayFrame"
		anchor={{ x: 0.5, y: 0.5 }}
		width={overlayW}
		height={overlayH}
		alpha={BOARD_OVERLAY_ALPHA}
		zIndex={-2}
	/>

	<!-- Frame background fill (blue fill, sized to fit INSIDE the frame border) -->
	<Sprite
		key="gameFrameBackground"
		anchor={{ x: 0.5, y: 0.5 }}
		width={bgWidth}
		height={bgHeight}
		zIndex={-1}
	/>
	
	<!-- System Override glow effect -->
	{#if showGlow || isFeatureMode}
		<Graphics
			draw={(g) => {
				g.roundRect(-frameWidth / 2 - 8, -frameHeight / 2 - 8, frameWidth + 16, frameHeight + 16, 12);
				g.stroke({ width: 8, color: COLORS.override, alpha: 0.4 });
			}}
		/>
	{/if}
</Container>
