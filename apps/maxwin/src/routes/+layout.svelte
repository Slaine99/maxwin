<script lang="ts">
	/**
	 * MAX WIN - Root Layout
	 */
	import { type Snippet } from 'svelte';
	import { GlobalStyle } from 'components-ui-html';
	import { Authenticate, LoaderStakeEngine, LoadI18n } from 'components-shared';
	import LoaderCustom from '../components/LoaderCustom.svelte';
	import Game from '../components/Game.svelte';
	import { assetPath } from '../game/assetPath';
	import { setContext } from '../game/context';

	import messagesMap from '../i18n/messagesMap';

	type Props = { children: Snippet };

	const props: Props = $props();

	let showYourLoader = $state(false);

	const loaderUrlStakeEngine = assetPath('/stake-engine-loader.gif');
	const loaderUrl = assetPath('/loader.gif');

	setContext();
</script>

<svelte:head>
	<title>MAX WIN | God Mode Enabled</title>
	<meta name="description" content="MAX WIN - Corporate Power Fantasy Slot Game" />
</svelte:head>

<GlobalStyle>
	<Authenticate>
		<LoadI18n {messagesMap}>
			<Game />
		</LoadI18n>
	</Authenticate>
</GlobalStyle>

<LoaderStakeEngine src={loaderUrlStakeEngine} oncomplete={() => (showYourLoader = true)} />

{#if showYourLoader}
	<LoaderCustom src={loaderUrl} />
{/if}

{@render props.children()}

