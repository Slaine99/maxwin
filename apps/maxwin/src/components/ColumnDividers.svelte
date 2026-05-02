<script lang="ts">
	/**
	 * MAX WIN - Column Dividers
	 * Renders vertical line sprites between columns (inner gaps only, not edges).
	 * Uses the Line 1.png asset stretched to the full board height.
	 */
	import { Container, Sprite } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { SYMBOL_SIZE, BOARD_SIZES, BOARD_DIMENSIONS } from '../game/constants';

	const context = getContext();
	let boardLayout = $derived(context.stateGameDerived.boardLayout());

	// ═══ TUNING ═══════════════════════════════════════════════════════════════
	// Line width in pixels (the asset is 24px wide — scale to taste)
	const LINE_WIDTH = 5;
	// Line alpha (0–1)
	const LINE_ALPHA = 1;
	// ═══════════════════════════════════════════════════════════════════════════

	// 4 inner dividers between 5 columns (indices 1–4)
	const dividerCount = BOARD_DIMENSIONS.x - 1;
	const lineHeight = BOARD_SIZES.height;
</script>

<!-- Positioned at the same spot as the Board container -->
<Container
	x={boardLayout.x}
	y={boardLayout.y}
	pivot={boardLayout.pivot}
	zIndex={5}
>
	{#each Array(dividerCount) as _, i}
		<Sprite
			key="columnDivider"
			anchor={{ x: 0.5, y: 0 }}
			x={SYMBOL_SIZE * (i + 1)}
			y={0}
			width={LINE_WIDTH}
			height={lineHeight}
			alpha={LINE_ALPHA}
			tint={0xffffff}
		/>
	{/each}
</Container>
