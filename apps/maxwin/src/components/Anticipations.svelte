<script lang="ts">
	/**
	 * MAX WIN - Anticipation Effects
	 * Displays reel anticipation during near-win scenarios
	 */
	import { Container, Graphics, Sprite } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { SYMBOL_SIZE, BOARD_DIMENSIONS, COLORS, COLUMN_SPACING } from '../game/constants';

	const context = getContext();
	
	// Column width with spacing
	const columnWidth = SYMBOL_SIZE * COLUMN_SPACING;
	
	let visible = $state(false);
	let anticipationReels = $state<number[]>([]);
	
	context.eventEmitter.subscribeOnMount({
		anticipationShow: ({ reels }) => {
			anticipationReels = reels;
			visible = true;
		},
		anticipationHide: () => {
			visible = false;
			anticipationReels = [];
		},
	});
	
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
</script>

{#if visible}
	<Container
		x={boardLayout.x - (BOARD_DIMENSIONS.cols * columnWidth) / 2}
		y={boardLayout.y - (BOARD_DIMENSIONS.rows * SYMBOL_SIZE) / 2}
		zIndex={50}
	>
		{#each anticipationReels as reelIndex}
			<!-- Glow effect on anticipation reels -->
			<Graphics
				x={reelIndex * columnWidth + SYMBOL_SIZE / 2}
				y={(BOARD_DIMENSIONS.rows * SYMBOL_SIZE) / 2}
				draw={(g) => {
					// Vertical glow bar
					g.beginFill(COLORS.override, 0.15);
					g.drawRect(
						-columnWidth / 2,
						-(BOARD_DIMENSIONS.rows * SYMBOL_SIZE) / 2,
						columnWidth,
						BOARD_DIMENSIONS.rows * SYMBOL_SIZE
					);
					g.endFill();
					
					// Edge glow
					g.lineStyle(2, COLORS.override, 0.6);
					g.moveTo(-columnWidth / 2, -(BOARD_DIMENSIONS.rows * SYMBOL_SIZE) / 2);
					g.lineTo(-columnWidth / 2, (BOARD_DIMENSIONS.rows * SYMBOL_SIZE) / 2);
					g.moveTo(columnWidth / 2, -(BOARD_DIMENSIONS.rows * SYMBOL_SIZE) / 2);
					g.lineTo(columnWidth / 2, (BOARD_DIMENSIONS.rows * SYMBOL_SIZE) / 2);
				}}
			/>
		{/each}
	</Container>
{/if}
