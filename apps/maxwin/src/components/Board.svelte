<script lang="ts">
	/**
	 * MAX WIN - Board Component
	 * 5×4 grid — ways wins (left-to-right, any row per reel) + tumble cascade
	 */
	import { Container, Rectangle } from 'pixi-svelte';
	import { BoardContext } from 'components-shared';
	import { getContext } from '../game/context';
	import { lastErrorOverlay } from '../game/roundRuntimeState';
	import { BOARD_DIMENSIONS, BOARD_SIZES, SYMBOL_SIZE } from '../game/constants';
	import ReelSymbol from './ReelSymbol.svelte';
	import type { Position } from '../game/types';

	const context = getContext();
	
	let show = $state(true);
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	
	// === Intro Animation ===
	let introActive = $state(true);
	let revealedRows = $state<Set<number>>(new Set());
	
	$effect(() => {
		if (!introActive) return;
		const ROW_DELAY = 200;
		const timeouts: ReturnType<typeof setTimeout>[] = [];
		for (let row = 0; row < BOARD_DIMENSIONS.y; row++) {
			const t = setTimeout(() => {
				revealedRows = new Set([...revealedRows, row]);
			}, row * ROW_DELAY + 150);
			timeouts.push(t);
		}
		const finishT = setTimeout(() => {
			introActive = false;
		}, BOARD_DIMENSIONS.y * ROW_DELAY + 500);
		timeouts.push(finishT);
		return () => timeouts.forEach(clearTimeout);
	});
	
	function isIntroRevealed(symbolIndex: number): boolean {
		if (!introActive) return true;
		const visibleRow = symbolIndex - 1;
		return revealedRows.has(visibleRow);
	}
	
	// Animate winning symbols
	const animateWinningSymbols = async (positions: Position[]) => {
		for (const pos of positions) {
			const reel = context.stateGame.board[pos.reel];
			if (reel && reel.reelState.symbols[pos.row]) {
				reel.reelState.symbols[pos.row].symbolState = 'win';
			}
		}
		
		const isPartialWin = lastErrorOverlay !== null;
		const isMaxWin = !lastErrorOverlay && positions.length >= 20;
		if (isPartialWin || isMaxWin) return;
		
		await new Promise(resolve => setTimeout(resolve, 1200));
		
		for (const pos of positions) {
			const reel = context.stateGame.board[pos.reel];
			if (reel && reel.reelState.symbols[pos.row]) {
				reel.reelState.symbols[pos.row].symbolState = 'static';
			}
		}
	};
	
	context.eventEmitter.subscribeOnMount({
		stopButtonClick: () => context.stateGameDerived.enhancedBoard.stop(),
		boardSettle: ({ board }) => context.stateGameDerived.enhancedBoard.settle(board),
		boardShow: () => (show = true),
		boardHide: () => (show = false),
		boardWithAnimateSymbols: async ({ symbolPositions }: { symbolPositions: Position[] }) => {
			await animateWinningSymbols(symbolPositions);
		},
	});
	
	context.stateGameDerived.enhancedBoard.readyToSpinEffect();
</script>

{#if show}
	<BoardContext animate={false}>
		<Container
			x={boardLayout.x}
			y={boardLayout.y}
			pivot={boardLayout.pivot}
		>
			<!-- Mask: clip symbols to the visible board area so they don't slide in from outside the frame -->
			<Rectangle
				isMask
				x={-SYMBOL_SIZE}
				y={-10}
				width={BOARD_SIZES.width + SYMBOL_SIZE * 2}
				height={BOARD_SIZES.height + 20}
			/>
			{#each context.stateGame.board as reel, reelIndex (reelIndex)}
				{#each reel.reelState.symbols as symbol, symbolIndex}
					<ReelSymbol 
						{reelIndex} 
						{symbolIndex} 
						{symbol} 
						introRevealed={isIntroRevealed(symbolIndex)}
					/>
				{/each}
			{/each}
		</Container>
	</BoardContext>
{/if}
