<script lang="ts">
	/**
	 * MAX WIN - Board Base Container
	 */
	import { Container } from 'pixi-svelte';
	import { type Snippet } from 'svelte';
	import { getContext } from '../game/context';

	type Props = {
		children?: Snippet;
	};

	const { children }: Props = $props();
	const context = getContext();
</script>

<Container>
	{#if children}
		{@render children()}
	{/if}
</Container>
