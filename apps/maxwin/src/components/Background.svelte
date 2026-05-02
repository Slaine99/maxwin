<script lang="ts">
	/**
	 * MAX WIN - Background Component
	 * Uses the provided background image asset
	 */
	import { Sprite, Rectangle } from 'pixi-svelte';
	import { getContext } from '../game/context';

	const context = getContext();
	
	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
</script>

<!-- Full screen background using key-based sprite -->
<Sprite
	key="background"
	x={canvasSizes.width / 2}
	y={canvasSizes.height / 2}
	anchor={{ x: 0.5, y: 0.5 }}
	width={canvasSizes.width}
	height={canvasSizes.height}
	zIndex={-10}
/>
