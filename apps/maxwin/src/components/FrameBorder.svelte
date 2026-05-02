<script lang="ts">
	/**
	 * MAX WIN - Frame Border Overlay
	 * Renders the decorative frame border at a HIGH zIndex so that
	 * win/error overlays appear sandwiched INSIDE the frame.
	 */
	import { Container, Sprite } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { BOARD_SIZES, FRAME_PADDING } from '../game/constants';

	const context = getContext();
	let boardLayout = $derived(context.stateGameDerived.boardLayout());

	// ═══ TUNING: Adjust this to shrink/grow the frame border overlay ═══════════
	// 1.0 = current size, 0.9 = 90%, 1.1 = 110%, etc. Maintains aspect ratio.
	const BORDER_SCALE = 1.03;
	// ═══════════════════════════════════════════════════════════════════════════

	// Must match BoardFrame.svelte base dimensions
	const baseW = BOARD_SIZES.width + FRAME_PADDING * 2;
	const baseH = baseW / (4764 / 3596);
	const frameWidth = baseW * BORDER_SCALE;
	const frameHeight = baseH * BORDER_SCALE;
</script>

<!-- Frame border overlay - on TOP of win/error overlays, framing them inside the slot -->
<Container
	x={boardLayout.x}
	y={boardLayout.y}
	zIndex={190}
>
	<Sprite
		key="gameFrameOverlay"
		anchor={{ x: 0.5, y: 0.5 }}
		width={frameWidth}
		height={frameHeight}
	/>
</Container>
