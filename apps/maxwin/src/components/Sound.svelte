<script lang="ts">
	/**
	 * MAX WIN - Sound Manager Component
	 * Bridges game events → audioManager (Howler.js)
	 *
	 * Flow:
	 *   1. soundEnabled event → init Howler, preload key sounds, start menu music
	 *   2. Game events (spinStart, spinEnd, etc.) → call audioManager methods
	 *   3. Sound events from bookEventHandlerMap → play specific SFX/BGM
	 */
	import { getContext } from '../game/context';
	import { audioManager } from '../game/audioManager';
	import type { MusicTrack, SfxName } from '../game/audioManager';
	import { stateBet } from 'state-shared';

	const context = getContext();
	let wasAutoBetting = false;
	let scatterStingerActive = false;

	// Sound state - enabled by default (user has already interacted by clicking through start screen)
	let soundEnabled = $state(true);

	// Ensure audioManager is initialized on mount
	$effect(() => {
		audioManager.init();
	});

	// When autospin ends, ensure gameplay music keeps playing.
	// Some browsers/environments may silently pause audio during rapid spin cycles.
	$effect(() => {
		const isAuto = context.stateXstateDerived.isAutoBetting();
		if (wasAutoBetting && !isAuto) {
			// Transitioned from autoBet → idle: ensure gameplay music resumes
			if (soundEnabled && !audioManager.getMuted() && !scatterStingerActive) {
				audioManager.resumeMusic();
			}
		}
		wasAutoBetting = isAuto;
	});

	// Map old event-emitter sound names → new audioManager methods
	// NOTE: bgm_main maps to 'gameplay' because bookEventHandlerMap fires it mid-game
	// (winLevelSoundsStop calls bgm_main after a win ends — we want gameplay music, not menu music)
	const MUSIC_MAP: Record<string, MusicTrack> = {
		bgm_main: 'gameplay',
		bgm_system_override: 'gameplay',
		bgm_bigwin: 'gameplay',
		bgm_megawin: 'gameplay',
		bgm_godmode: 'gameplay',
		bgm_maxwin: 'maxwin',
	};

	const SFX_MAP: Record<string, SfxName> = {
		sfx_btn_general: 'buttonClick',
		sfx_btn_spin: 'buttonClick',
		sfx_reel_stop_1: 'reelTick',
		sfx_reel_stop_2: 'reelTick',
		sfx_reel_stop_3: 'reelTick',
		sfx_reel_stop_4: 'reelTick',
		sfx_reel_stop_5: 'reelTick',
		sfx_winlevel_small: 'halfWin1',
		sfx_winlevel_medium: 'halfWin2',
		sfx_bigwin: 'halfWin3',
		sfx_hugewin: 'halfWin3',
		sfx_megawin: 'halfWin2',
		sfx_godmode: 'maxwinSfx',
		sfx_maxwin: 'maxwinSfx',
		sfx_bigwin_coinloop: 'cardSound',
		sfx_winlevel_end: 'buttonClick',
		sfx_system_override_trigger: 'button3',
		sfx_system_override_intro: 'startSpin',
		sfx_override_complete: 'button4',
		jng_intro_override: 'mainMenuSfx',
		sfx_anticipation: 'spin',
		sfx_anticipation_start: 'spinSound',
		sfx_glitch_effect: 'button2',
		sfx_screen_distort: 'button3',
		sfx_youwon_panel: 'halfWin1',
		sfx_scatter_stop_1: 'cardSound',
		sfx_scatter_stop_2: 'cardSound',
		sfx_scatter_stop_3: 'cardSound',
		sfx_scatter_stop_4: 'cardSound',
		sfx_scatter_stop_5: 'cardSound',
		sfx_wild_glitch: 'cardSound',
		sfx_crown_glitch_land: 'cardSound',
	};

	// Track reel stop index for pitch escalation
	let reelStopIndex = 0;

	context.eventEmitter.subscribeOnMount({
		// ── Audio Unlock (redundant — sound auto-enabled on mount) ─────────
		soundEnabled: () => {
			soundEnabled = true;
			audioManager.init();
		},

		// ── Game Lifecycle ────────────────────────────────────────────────
		spinStart: () => {
			if (!soundEnabled) return;
			reelStopIndex = 0;
			// No spin-start tick: outcome is a single win or loss at spinEnd to avoid SFX stacking
		},

		// When autospin is turned off, ensure gameplay music keeps playing
		// after the current spin completes and bookEvents settle.
		stopAutoSpin: () => {
			setTimeout(() => {
				if (soundEnabled && !audioManager.getMuted() && !scatterStingerActive) {
					audioManager.resumeMusic();
				}
			}, 1500);
		},

		spinEnd: () => {
			if (!soundEnabled) return;
			audioManager.stopSpin();

			const systemState = context.stateGameDerived.systemState();
			const totalWin = context.stateGame.totalWin ?? 0;

			if (systemState === 'maxwin') {
				// Max win celebration is handled by maxWinTriggered event
			} else if (totalWin > 0) {
				// Partial win — play half-win sound
				audioManager.playHalfWin();
			} else {
				// No win — play error/loss sound
				audioManager.playLoss();
			}
		},

		maxWinTriggered: () => {
			if (!soundEnabled) return;
			// In Max Win (featured) bet mode, character VO is the hero — skip the "woo" stinger
			const skipStinger = stateBet.activeBetModeKey === 'MAXWIN';
			audioManager.playMaxWin({ skipSfxStinger: skipStinger });
		},

		// ── Reel Stop Ticks (per-reel landing) ────────────────────────────
		boardSettle: () => {
			if (!soundEnabled) return;
			if (scatterStingerActive) return;
			// Reel land ticks removed here — one outcome SFX at spinEnd only (see checklist)
		},

		// ── Win Animation Symbols ─────────────────────────────────────────
		boardWithAnimateSymbols: () => {
			if (!soundEnabled) return;
			// Suppress extra card SFX; spin outcome is handled at spinEnd only
		},

		// ── Scatter Emergency Audio ───────────────────────────────────────
		// Dramatic sound escalation when scatter trigger fires
		// Only play the stinger once per free spin sequence (don't stack on every spin)
		scatterHitStart: () => {
			if (!soundEnabled) return;
			if (!scatterStingerActive) {
				scatterStingerActive = true;
				audioManager.hardStopAllMusic();
				audioManager.stopAllSfx();
				audioManager.playSfx('maxwinSfx');
			}
		},

		// Scatter landed during free spins (non-trigger) — same audio behavior
		scatterLand: () => {
			if (!soundEnabled) return;
			if (!scatterStingerActive) {
				scatterStingerActive = true;
				audioManager.hardStopAllMusic();
				audioManager.stopAllSfx();
				audioManager.playSfx('maxwinSfx');
			}
		},
		
		// When scatter sequence ends and free spins begin, restore music volume
		freeSpinCounterShow: () => {
			if (!soundEnabled) return;
			// No-op: music was stopped; will resume on freeSpinIntroShow
		},
		
		// Scatter land sounds with escalating intensity
		// 1st scatter = 1 ting, 2nd = 2 tings, 3rd = 3 tings (building tension)
		soundScatterCounterIncrease: () => {
			if (!soundEnabled) return;
			if (scatterStingerActive) return;
			const count = context.stateGame.scatterCounter || 1;
			for (let i = 0; i < count; i++) {
				setTimeout(() => {
					audioManager.playSfx('reelTick');
				}, i * 120);
			}
		},

		// ── Sound Events from bookEventHandlerMap ─────────────────────────
		soundOnce: ({ name, forcePlay }: { name: string; forcePlay?: boolean }) => {
			if (!soundEnabled) return;
			// Block ALL SFX during scatter sequence to prevent audio stacking
			if (scatterStingerActive && !forcePlay) {
				return;
			}
			// No duplicate "woo" stinger in featured Max Win bet mode (VO only)
			if (name === 'sfx_maxwin' && stateBet.activeBetModeKey === 'MAXWIN' && !forcePlay) {
				return;
			}
			const sfxName = SFX_MAP[name];
			if (sfxName) {
				audioManager.playSfx(sfxName);
			}
		},

		soundLoop: ({ name }: { name: string }) => {
			if (!soundEnabled) return;
			const sfxName = SFX_MAP[name];
			if (sfxName) {
				audioManager.playSfx(sfxName);
			}
		},

		soundStop: ({ name }: { name: string }) => {
			if (!soundEnabled) return;
			const sfxName = SFX_MAP[name];
			if (sfxName) {
				audioManager.stopSfx(sfxName);
			}
		},

		soundMusic: ({ name }: { name: string }) => {
			if (!soundEnabled) return;
			// Block all music changes while scatter/free-spin phase is active
			if (scatterStingerActive) return;
			const musicTrack = MUSIC_MAP[name];
			if (musicTrack) {
				audioManager.playMusic(musicTrack);
			}
		},

		// ── Free Spin (System Override) Events ────────────────────────────
		freeSpinIntroShow: () => {
			// No audio changes here — let the scatter stinger finish naturally.
			// Music will start when soundMusic fires after the transition.
		},

		// Retrigger intro — keep scatter guard up, no music change
		freeSpinRetriggerIntroShow: () => {
			// No-op: scatter music continues through retriggers
		},

		freeSpinOutroShow: () => {
			if (!soundEnabled) return;
			scatterStingerActive = false;
			audioManager.stopAllSfx();
			audioManager.playGameplayMusic();
		},

		// ── UI Events ─────────────────────────────────────────────────────
		spinButtonEnable: () => {
			// Subtle ready sound when spin becomes available
		},

		spinButtonDisable: () => {
			// Button disabled — no sound needed
		},
	});
</script>

<!-- Sound component is purely logic-based, no visual rendering -->
