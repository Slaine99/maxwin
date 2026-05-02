/**
 * MAX WIN - Audio Manager
 * Handles BGM and sound effects using HTML5 Audio
 *
 * Sound Design Mapping:
 *   MUSIC (looping):
 *     - Main Menu Music     → start screen / idle background
 *     - Gameplay Music      → background music during gameplay (spin page)
 *     - Max Win Music       → max win celebration
 *   SFX (one-shot):
 *     - Button Click        → any UI button press
 *     - Spin SFX            → reel spinning sound
 *     - Start Spin          → sting when spin begins
 *     - Reel Tick           → each reel landing (dramatic tick)
 *     - Error 1/2           → loss / no-win sounds
 *     - Half Win 1/2/3      → partial win sounds
 *     - Max Win SFX         → max win hit sound
 *     - Max Win Vox         → "MAX WIN!" voice
 *     - Card Sound          → card reveal / symbol sound
 */

import { writable } from 'svelte/store';
import { assetPath } from './assetPath';

// ── Sound file URLs (resolved at build time via import.meta.url) ────────────

// Music
const URL_MUSIC_MAIN_MENU = assetPath('/assets/sounds/music/main-menu-music.mp3');
const URL_MUSIC_GAMEPLAY = assetPath('/assets/sounds/music/gameplay-music.mp3');
const URL_MUSIC_MAXWIN = assetPath('/assets/sounds/music/maxwin-music.mp3');

// SFX
const URL_SFX_BUTTON = assetPath('/assets/sounds/sfx/button-click.mp3');
const URL_SFX_BUTTON_2 = assetPath('/assets/sounds/sfx/button-2.wav');
const URL_SFX_BUTTON_3 = assetPath('/assets/sounds/sfx/button-3.wav');
const URL_SFX_BUTTON_4 = assetPath('/assets/sounds/sfx/button-4.wav');
const URL_SFX_SPIN = assetPath('/assets/sounds/sfx/spin-sfx.mp3');
const URL_SFX_SPIN_SOUND = assetPath('/assets/sounds/sfx/spin-sound.mp3');
const URL_SFX_START_SPIN = assetPath('/assets/sounds/sfx/start-spin.mp3');
const URL_SFX_MAIN_MENU = assetPath('/assets/sounds/sfx/main-menu-sfx.mp3');
const URL_SFX_REEL_TICK = assetPath('/assets/sounds/sfx/reel-tick.wav');
const URL_SFX_ERROR_1 = assetPath('/assets/sounds/sfx/error-1.wav');
const URL_SFX_ERROR_2 = assetPath('/assets/sounds/sfx/error-2.wav');
const URL_SFX_HALF_WIN_1 = assetPath('/assets/sounds/sfx/half-win-1.wav');
const URL_SFX_HALF_WIN_2 = assetPath('/assets/sounds/sfx/half-win-2.wav');
const URL_SFX_HALF_WIN_3 = assetPath('/assets/sounds/sfx/half-win-3.wav');
const URL_SFX_MAXWIN = assetPath('/assets/sounds/sfx/maxwin-sfx.mp3');
const URL_SFX_CARD = assetPath('/assets/sounds/sfx/card-sound.wav');

// ── Types ───────────────────────────────────────────────────────────────────

export type MusicTrack = 'mainMenu' | 'gameplay' | 'maxwin';
export type SfxName =
	| 'buttonClick' | 'button2' | 'button3' | 'button4'
	| 'spin' | 'spinSound' | 'startSpin'
	| 'mainMenuSfx'
	| 'reelTick'
	| 'error1' | 'error2'
	| 'halfWin1' | 'halfWin2' | 'halfWin3'
	| 'maxwinSfx'
	| 'cardSound';

type AudioDebugEvent = {
	id: number;
	message: string;
	timestamp: string;
};

type AudioDebugSnapshot = {
	src: string;
	paused: boolean;
	muted: boolean;
	loop: boolean;
	volume: number;
	currentTime: number;
};

type AudioDebugState = {
	events: AudioDebugEvent[];
	audios: AudioDebugSnapshot[];
};

declare global {
	var __maxwinAudioRegistry: Set<HTMLAudioElement> | undefined;
	var __maxwinAudioManager: AudioManager | undefined;
}

const getAudioRegistry = () => {
	globalThis.__maxwinAudioRegistry ??= new Set<HTMLAudioElement>();
	return globalThis.__maxwinAudioRegistry;
};

const isAudioDebugEnabled = () => {
	if (typeof window === 'undefined') return false;
	const params = new URLSearchParams(window.location.search);
	return params.get('audio_debug') === '1';
};

let audioDebugEventId = 0;
let audioDebugEvents: AudioDebugEvent[] = [];

export const audioDebugStore = writable<AudioDebugState>({ events: [], audios: [] });

const getAudioLabel = (audio: HTMLAudioElement) => {
	const src = audio.currentSrc || audio.src || 'unknown';
	const parts = src.split('/');
	return parts[parts.length - 1] || src;
};

const refreshAudioDebug = (message?: string) => {
	if (message) {
		audioDebugEvents = [
			{
				id: ++audioDebugEventId,
				message,
				timestamp: new Date().toLocaleTimeString(),
			},
			...audioDebugEvents,
		].slice(0, 14);
		if (isAudioDebugEnabled()) {
			console.log('[audio-debug]', message);
		}
	}

	const audios = getRegisteredAudioElements().map((audio) => ({
		src: getAudioLabel(audio),
		paused: audio.paused,
		muted: audio.muted,
		loop: audio.loop,
		volume: Number(audio.volume.toFixed(2)),
		currentTime: Number(audio.currentTime.toFixed(2)),
	}));

	audioDebugStore.set({
		events: audioDebugEvents,
		audios,
	});
	if (isAudioDebugEnabled()) {
		console.table(audios);
	}
};

export const pushAudioDebugEvent = (message: string) => {
	refreshAudioDebug(message);
};

export const registerAudioElement = (audio: HTMLAudioElement) => {
	getAudioRegistry().add(audio);
	refreshAudioDebug(`register ${getAudioLabel(audio)}`);
	return audio;
};

const getRegisteredAudioElements = () => Array.from(getAudioRegistry());

// ── Helper: SFX Pool (allows overlapping plays of the same sound) ───────────

class SfxPool {
	private pool: HTMLAudioElement[] = [];
	private url: string;
	private baseVolume: number;
	private poolSize: number;
	private cursor = 0;

	constructor(url: string, volume: number, poolSize = 3) {
		this.url = url;
		this.baseVolume = volume;
		this.poolSize = poolSize;
	}

	/** Lazily create audio elements */
	private ensure() {
		if (this.pool.length === 0) {
			for (let i = 0; i < this.poolSize; i++) {
				const audio = registerAudioElement(new Audio(this.url));
				audio.volume = this.baseVolume;
				audio.preload = 'auto';
				this.pool.push(audio);
			}
		}
	}

	play(volume?: number) {
		this.ensure();
		const audio = this.pool[this.cursor % this.poolSize];
		this.cursor++;
		audio.volume = volume ?? this.baseVolume;
		audio.currentTime = 0;
		audio.play().catch(() => {/* autoplay blocked */});
	}

	stop() {
		for (const audio of this.pool) {
			audio.pause();
			audio.currentTime = 0;
		}
		refreshAudioDebug(`stop sfx pool ${this.url.split('/').pop()}`);
	}

	setVolume(vol: number) {
		this.baseVolume = vol;
		for (const audio of this.pool) {
			audio.volume = vol;
		}
	}
}

// ── Audio Manager Class ─────────────────────────────────────────────────────

class AudioManager {
	private musicElements: Record<MusicTrack, HTMLAudioElement | null> = {
		mainMenu: null,
		gameplay: null,
		maxwin: null,
	};
	private musicUrls: Record<MusicTrack, string> = {
		mainMenu: URL_MUSIC_MAIN_MENU,
		gameplay: URL_MUSIC_GAMEPLAY,
		maxwin: URL_MUSIC_MAXWIN,
	};
	private musicLoops: Record<MusicTrack, boolean> = {
		mainMenu: true,
		gameplay: true,
		maxwin: true,
	};
	private sfxPools: Record<SfxName, SfxPool>;
	private currentMusic: MusicTrack | null = null;
	private isMuted: boolean = false;
	private musicVolume: number = 0.35;
	private sfxVolume: number = 0.6;
	private initialized: boolean = false;
	private fadeIntervalId: ReturnType<typeof setInterval> | null = null;

	/**
	 * Force-sync mute state to any <audio> elements in the document.
	 * This guards against orphaned audio elements (e.g. from hot reloads).
	 */
	private syncDomAudioMute() {
		const els = getRegisteredAudioElements();
		for (const el of els) {
			el.muted = this.isMuted;
		}
		refreshAudioDebug(`sync mute=${this.isMuted}`);
	}

	/** Stop all known music elements immediately, except optional track. */
	private stopKnownMusicImmediately(except?: MusicTrack) {
		for (const track of Object.keys(this.musicElements) as MusicTrack[]) {
			if (except && track === except) continue;
			const el = this.musicElements[track];
			if (!el) continue;
			el.pause();
			el.currentTime = 0;
		}
		refreshAudioDebug(`stop known music except=${except ?? 'none'}`);
	}

	/** Hard-stop every known music source (including orphan DOM nodes). */
	hardStopAllMusic() {
		// Cancel any running fade-in/fade-out interval to prevent volume changes on stopped elements
		if (this.fadeIntervalId) {
			clearInterval(this.fadeIntervalId);
			this.fadeIntervalId = null;
		}
		this.stopKnownMusicImmediately();
		for (const track of Object.keys(this.musicUrls) as MusicTrack[]) {
			this.stopDomAudioByUrl(this.musicUrls[track]);
		}
		this.currentMusic = null;
		refreshAudioDebug('hardStopAllMusic');
	}

	/**
	 * Stop matching DOM audio elements by URL fragment.
	 * Helps kill duplicate/orphan tracks created outside current singleton lifecycle.
	 */
	private stopDomAudioByUrl(url: string, exceptEl?: HTMLAudioElement) {
		const basename = url.split('/').pop();
		if (!basename) return;

		const els = getRegisteredAudioElements();
		for (const el of els) {
			if (exceptEl && el === exceptEl) continue;
			const src = el.currentSrc || el.src || '';
			if (src.includes(basename)) {
				el.pause();
				el.currentTime = 0;
			}
		}
		refreshAudioDebug(`stopByUrl ${basename}`);
	}

	constructor() {
		// Create SFX pools with appropriate volumes and pool sizes
		this.sfxPools = {
			buttonClick: new SfxPool(URL_SFX_BUTTON, this.sfxVolume * 0.7, 2),
			button2: new SfxPool(URL_SFX_BUTTON_2, this.sfxVolume * 0.7, 2),
			button3: new SfxPool(URL_SFX_BUTTON_3, this.sfxVolume * 0.7, 2),
			button4: new SfxPool(URL_SFX_BUTTON_4, this.sfxVolume * 0.7, 2),
			spin: new SfxPool(URL_SFX_SPIN, this.sfxVolume, 1),
			spinSound: new SfxPool(URL_SFX_SPIN_SOUND, this.sfxVolume * 0.5, 1),
			startSpin: new SfxPool(URL_SFX_START_SPIN, this.sfxVolume * 0.8, 1),
			mainMenuSfx: new SfxPool(URL_SFX_MAIN_MENU, this.sfxVolume * 0.7, 1),
			reelTick: new SfxPool(URL_SFX_REEL_TICK, this.sfxVolume * 0.9, 5),
			error1: new SfxPool(URL_SFX_ERROR_1, this.sfxVolume * 0.8, 2),
			error2: new SfxPool(URL_SFX_ERROR_2, this.sfxVolume * 0.8, 2),
			halfWin1: new SfxPool(URL_SFX_HALF_WIN_1, this.sfxVolume, 2),
			halfWin2: new SfxPool(URL_SFX_HALF_WIN_2, this.sfxVolume, 2),
			halfWin3: new SfxPool(URL_SFX_HALF_WIN_3, this.sfxVolume, 2),
			maxwinSfx: new SfxPool(URL_SFX_MAXWIN, this.sfxVolume * 1.3, 1),
			cardSound: new SfxPool(URL_SFX_CARD, this.sfxVolume * 0.6, 3),
		};
	}

	// ── Initialization ────────────────────────────────────────────────────────

	/** Call after user gesture to unlock audio context */
	init() {
		if (this.initialized) return;
		this.initialized = true;
	}

	// ── Music Control ─────────────────────────────────────────────────────────

	/** Get or create a music HTMLAudioElement */
	private getMusicEl(track: MusicTrack): HTMLAudioElement {
		if (!this.musicElements[track]) {
			const el = registerAudioElement(new Audio(this.musicUrls[track]));
			el.loop = this.musicLoops[track];
			el.volume = this.musicVolume;
			el.preload = 'auto';
			this.musicElements[track] = el;
		}
		return this.musicElements[track]!;
	}

	/** Play a music track. Stops any currently playing music first. */
	playMusic(track: MusicTrack) {
		if (this.isMuted) return;

		// If already playing this track and it's not paused, do nothing
		if (this.currentMusic === track) {
			const el = this.getMusicEl(track);
			if (!el.paused) return;
		}

		// Stop ALL other music elements immediately to prevent overlapping tracks
		this.hardStopAllMusic();

		// Start new track
		this.currentMusic = track;
		const el = this.getMusicEl(track);
		el.volume = 0;
		el.currentTime = 0;
		el.play().catch(() => {/* autoplay blocked */});
		refreshAudioDebug(`playMusic ${track}`);

		// Fade in over 800ms
		this.fadeAudio(el, 0, this.musicVolume, 800);
	}

	/** Stop all music with optional fade-out */
	stopMusic(fadeDuration: number = 500) {
		if (this.currentMusic) {
			const el = this.musicElements[this.currentMusic];
			if (el && !el.paused) {
				if (fadeDuration <= 0) {
					el.pause();
					el.currentTime = 0;
				} else {
					this.fadeAudio(el, el.volume, 0, fadeDuration, () => {
						el.pause();
						el.currentTime = 0;
					});
				}
			}
		}
		this.currentMusic = null;
		refreshAudioDebug(`stopMusic fade=${fadeDuration}`);
	}

	/** Pause current music (can be resumed) */
	pauseMusic() {
		if (this.currentMusic) {
			this.musicElements[this.currentMusic]?.pause();
		}
	}

	/** Resume paused music */
	resumeMusic() {
		if (this.currentMusic && !this.isMuted) {
			this.musicElements[this.currentMusic]?.play().catch(() => {});
			refreshAudioDebug(`resumeMusic ${this.currentMusic}`);
		}
	}

	/** Smooth volume fade */
	private fadeAudio(el: HTMLAudioElement, from: number, to: number, duration: number, onEnd?: () => void) {
		// Cancel any previous fade to prevent overlapping intervals
		if (this.fadeIntervalId) {
			clearInterval(this.fadeIntervalId);
			this.fadeIntervalId = null;
		}
		const steps = 20;
		const stepDuration = duration / steps;
		const delta = (to - from) / steps;
		let step = 0;
		el.volume = from;

		this.fadeIntervalId = setInterval(() => {
			step++;
			el.volume = Math.max(0, Math.min(1, from + delta * step));
			if (step >= steps) {
				clearInterval(this.fadeIntervalId!);
				this.fadeIntervalId = null;
				el.volume = Math.max(0, Math.min(1, to));
				onEnd?.();
			}
		}, stepDuration);
	}

	// ── SFX Control ───────────────────────────────────────────────────────────

	/** Play a one-shot sound effect */
	playSfx(name: SfxName) {
		if (this.isMuted) return;
		this.sfxPools[name].play();
		refreshAudioDebug(`playSfx ${name}`);
	}

	/** Stop a specific sound effect */
	stopSfx(name: SfxName) {
		this.sfxPools[name].stop();
		refreshAudioDebug(`stopSfx ${name}`);
	}

	/** Stop all currently playing sound effects */
	stopAllSfx() {
		for (const pool of Object.values(this.sfxPools)) {
			pool.stop();
		}
		refreshAudioDebug('stopAllSfx');
	}

	// ── Convenience Methods (game-specific) ───────────────────────────────────

	/** Start menu screen — plays main menu background music */
	playMenuMusic() {
		this.playMusic('mainMenu');
	}

	/** Explicitly stop starter/menu music only. */
	stopMenuMusic() {
		const menuEl = this.musicElements.mainMenu;
		if (menuEl) {
			menuEl.pause();
			menuEl.currentTime = 0;
		}
		this.stopDomAudioByUrl(this.musicUrls.mainMenu);
		if (this.currentMusic === 'mainMenu') {
			this.currentMusic = null;
		}
		refreshAudioDebug('stopMenuMusic');
	}

	/** Game started — switch to gameplay music */
	playGameplayMusic() {
		// Hard-stop all music first to prevent starter/slot intermix.
		this.hardStopAllMusic();
		this.playMusic('gameplay');
	}

	/** Spin button pressed — play a single reel tick */
	playSpin() {
		this.playSfx('reelTick');
	}

	/** Stop spinning sounds */
	stopSpin() {
		this.stopSfx('reelTick');
	}

	/** Reel landed — play the dramatic tick sound */
	playReelStop(reelIndex?: number) {
		if (this.isMuted) return;
		// Each reel tick plays with slightly different volume for tension build
		const vol = (this.sfxVolume * 0.7) + (reelIndex ?? 0) * 0.06;
		this.sfxPools.reelTick.play(Math.min(1, vol));
	}

	/** No win — play error/loss sound */
	playLoss() {
		const errorSound: SfxName = Math.random() > 0.5 ? 'error1' : 'error2';
		this.playSfx(errorSound);
	}

	/** Partial/small win */
	playHalfWin() {
		const variants: SfxName[] = ['halfWin1', 'halfWin2', 'halfWin3'];
		const pick = variants[Math.floor(Math.random() * variants.length)];
		this.playSfx(pick);
	}

	/** WIN — plays appropriate win sound based on multiplier */
	playWin(multiplier?: number) {
		if (multiplier && multiplier >= 5000) {
			this.playMaxWin();
		} else {
			this.playHalfWin();
		}
	}

	/** MAX WIN — the big celebration: SFX + music + voice */
	playMaxWin(opts?: { skipSfxStinger?: boolean }) {
		// Stop everything first for dramatic impact
		this.stopAllSfx();
		this.stopMusic(200);

		if (!opts?.skipSfxStinger) {
			this.playSfx('maxwinSfx');
		}

		// Start max win celebration music
		setTimeout(() => {
			this.playMusic('maxwin');
		}, 400);
	}

	/** Button click SFX */
	playButtonClick() {
		this.playSfx('buttonClick');
	}

	/** Card / symbol reveal sound */
	playCardSound() {
		this.playSfx('cardSound');
	}

	// ── Volume & Mute ─────────────────────────────────────────────────────────

	/** Toggle global mute */
	toggleMute(): boolean {
		this.isMuted = !this.isMuted;

		// Mute/unmute all music elements
		for (const el of Object.values(this.musicElements)) {
			if (el) el.muted = this.isMuted;
		}

		// If unmuting and we had music playing, resume it
		if (!this.isMuted && this.currentMusic) {
			this.resumeMusic();
		} else if (this.isMuted) {
			this.pauseMusic();
		}

		// Keep any DOM audio elements in sync (including orphaned instances).
		this.syncDomAudioMute();
		refreshAudioDebug(`toggleMute=${this.isMuted}`);

		return this.isMuted;
	}

	/** Set mute state */
	setMuted(muted: boolean) {
		if (this.isMuted !== muted) {
			this.toggleMute();
		}
	}

	/** Get current mute state */
	getMuted(): boolean {
		return this.isMuted;
	}

	/** Set music volume (0-1) */
	setMusicVolume(volume: number) {
		this.musicVolume = Math.max(0, Math.min(1, volume));
		for (const el of Object.values(this.musicElements)) {
			if (el) el.volume = this.musicVolume;
		}
	}

	/** Set SFX volume (0-1) */
	setSFXVolume(volume: number) {
		this.sfxVolume = Math.max(0, Math.min(1, volume));
		for (const pool of Object.values(this.sfxPools)) {
			pool.setVolume(this.sfxVolume);
		}
	}

	/** Get music volume */
	getMusicVolume(): number {
		return this.musicVolume;
	}

	/** Get SFX volume */
	getSFXVolume(): number {
		return this.sfxVolume;
	}

	/** Clean up all sounds (call on unmount) */
	destroy() {
		this.stopMusic(0);
		this.stopAllSfx();
		for (const key of Object.keys(this.musicElements) as MusicTrack[]) {
			const el = this.musicElements[key];
			if (el) {
				el.pause();
				el.src = '';
			}
			this.musicElements[key] = null;
		}
		refreshAudioDebug('destroy audioManager');
	}
}

// Singleton instance (survives hot reloads)
export const audioManager = globalThis.__maxwinAudioManager ?? new AudioManager();

globalThis.__maxwinAudioManager = audioManager;
