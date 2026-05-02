<script lang="ts">
	/**
	 * MAX WIN - Main Game Component
	 * Automatic God Mode Slot Game
	 */
	import { EnablePixiExtension } from 'components-pixi';
	import { EnableHotkey } from 'components-shared';
	import { MainContainer } from 'components-layout';
	import { App } from 'pixi-svelte';
	import { stateModal } from 'state-shared';

	import { GameVersion, Modals } from 'components-ui-html';

	import { getContext } from '../game/context';
	import EnableSound from './EnableSound.svelte';
	import EnableGameActor from './EnableGameActor.svelte';
	import ResumeBet from './ResumeBet.svelte';
	import Sound from './Sound.svelte';
	import Background from './Background.svelte';
	import BoardFrame from './BoardFrame.svelte';
	import FrameBorder from './FrameBorder.svelte';
	import Board from './Board.svelte';
	import Anticipations from './Anticipations.svelte';
	import Win from './Win.svelte';

	import Transition from './Transition.svelte';
	// SystemStatus removed
	import MaxWinEffect from './MaxWinEffect.svelte';
	import WinTierCelebration from './WinTierCelebration.svelte';
	import ErrorOverlay from './ErrorOverlay.svelte';
	import AnimationEffects from './AnimationEffects.svelte';
	import ColumnDividers from './ColumnDividers.svelte';
	import GameUI from './GameUI.svelte';
	import StartScreen from './StartScreen.svelte';
	import SystemOverrideIntro from './SystemOverrideIntro.svelte';
	import SystemOverrideOutro from './SystemOverrideOutro.svelte';
	import BuyBonusPopup from './BuyBonusPopup.svelte';
	import AudioDebugOverlay from './AudioDebugOverlay.svelte';
	import WinLines from './WinLines.svelte';
	import { audioManager } from '../game/audioManager';

	const context = getContext();
	
	// Show audio debug overlay when ?audio_debug=1
	let showAudioDebug = $state(false);
	$effect(() => {
		if (typeof window !== 'undefined') {
			showAudioDebug = new URLSearchParams(window.location.search).get('audio_debug') === '1';
		}
	});
	
	// Game state - start screen shown first (no loading screen)
	let showStartScreen = $state(true);

	context.eventEmitter.subscribeOnMount({
		buyBonusConfirm: () => {
			stateModal.modal = { name: 'buyBonusConfirmPixi' };
		},
	});
	
	function handleGameStart() {
		showStartScreen = false;
		// Hard cut any starter-screen music first, then start slot music.
		audioManager.hardStopAllMusic();
		// Switch from menu music to gameplay background music
		audioManager.playGameplayMusic();
		// Guard against late gesture-triggered menu audio on the same click.
		setTimeout(() => {
			audioManager.stopMenuMusic();
		}, 120);
	}
</script>

<App>
	<EnableSound />
	<EnableHotkey />
	<EnablePixiExtension />

	<Background />

	{#if showStartScreen}
		<!-- Start Screen - shown first, before game -->
		<StartScreen onstart={handleGameStart} />
	{:else}
		<EnableGameActor />
		<Sound />
		<ResumeBet />

		<MainContainer>
			<BoardFrame />
		</MainContainer>

		<MainContainer>
			<Board />
			<ColumnDividers />
			<Anticipations />
			<WinLines />
		</MainContainer>

		<!-- Overlays inside MainContainer so they scale/position with the board -->
		<MainContainer>
			<ErrorOverlay />
			<SystemOverrideIntro />
			<SystemOverrideOutro />
			<MaxWinEffect />
			<FrameBorder />
		</MainContainer>

		<!-- Game UI with image assets (includes partial win calculation); multiplier star lives inside GameUI above fullscreen BG -->
		<GameUI />
		<!-- Cascade running total — must paint after GameUI fullscreen layers -->
		<Win />
		<BuyBonusPopup />
		<Transition />
		<AnimationEffects />

		<!-- BIG/SUPER/MEGA banner videos — canvas-space backdrop + z-index above HUD -->
		<WinTierCelebration />
	{/if}
</App>

<Modals>
	{#snippet version()}
		<GameVersion version="0.0.1" />
	{/snippet}
</Modals>

{#if showAudioDebug}
	<AudioDebugOverlay />
{/if}
