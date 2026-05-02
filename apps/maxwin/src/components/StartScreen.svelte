<script lang="ts">
	/**
	 * Start screen — desktop keeps full-width menu BG + pulsing prompt.
	 * Mobile (phone HUD): MOBILE START SCREEN BG + slider carousel + pulsing prompt (no captions).
	 * No separate “HOW IT WORKS” text — baked into mobile BG artwork only.
	 */
	import { Container, Sprite, Text, REM } from 'pixi-svelte';
	import { onDestroy, onMount } from 'svelte';
	import { getContext } from '../game/context';
	import { assetPath } from '../game/assetPath';
	import { usePhoneHudLayout } from '../game/viewportLayout';
	import { audioManager, pushAudioDebugEvent, registerAudioElement } from '../game/audioManager';

	const MENU_MUSIC_URL = assetPath('/assets/sounds/music/main-menu-music.mp3');

	const MOBILE_SLIDER_KEYS = ['mobileStartSlider1', 'mobileStartSlider2', 'mobileStartSlider3'] as const;
	const MOBILE_SLIDER_ASSET_URL = assetPath('/assets/newui/newhud/MOBILE START SLIDER 1.png');

	declare global {
		interface Window {
			__maxwinStartScreenAudio?: HTMLAudioElement;
		}
	}

	const context = getContext();

	let { onstart }: { onstart?: () => void } = $props();

	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());

	let isMobileStart = $derived(usePhoneHudLayout(canvasSizes.width, canvasSizes.height));

	let mobileSlideIndex = $state(0);
	/** Natural W/H from first slider frame — preserves aspect when sizing */
	let sliderNaturalAspect = $state(1.55);

	let pressAlpha = $state(1);
	let pressBlink = $state(0);

	let mobilePressPhase = $state(0);

	let musicStarted = $state(false);
	let disposed = false;
	let started = false;
	let menuAudio: HTMLAudioElement | null = null;

	const designW = 1366;
	const designH = 768;
	const s = (px: number) => px * Math.min(canvasSizes.width / designW, canvasSizes.height / designH);

	let cx = $derived(canvasSizes.width / 2);

	let mobileLayout = $derived.by(() => {
		const cw = canvasSizes.width;
		const ch = canvasSizes.height;
		let w = Math.min(cw * 0.88, ch * 0.92);
		let h = w / sliderNaturalAspect;
		const maxH = ch * 0.38;
		if (h > maxH) {
			h = maxH;
			w = h * sliderNaturalAspect;
		}

		/** Large readable prompt (two lines); scaled up vs prior */
		const pressFs = Math.min(Math.max(cw * 0.092, s(22)), s(44));

		const gapSliderPress = s(26);
		const bottomSafe = s(48);
		const pressLineGap = s(12);

		const slideStepDown = Math.max(s(36), ch * 0.038);

		let sliderCY = ch * 0.34 + slideStepDown * 4;
		/** Vertical center between the two prompt lines — sits below slider art only */
		let pressY = sliderCY + h / 2 + gapSliderPress + pressFs * 1.05 + slideStepDown * 3;

		const linesFrom = (centerY: number) => ({
			pressLine1Y: centerY - pressFs * 0.62 - pressLineGap * 0.35,
			pressLine2Y: centerY + pressFs * 0.62 + pressLineGap * 0.35,
		});

		let lines = linesFrom(pressY);
		let padBottom = lines.pressLine2Y + pressFs * 0.58;
		if (padBottom > ch - bottomSafe) {
			const delta = padBottom - (ch - bottomSafe);
			sliderCY -= delta;
			pressY -= delta;
			lines = linesFrom(pressY);
		}
		const minTop = ch * 0.06 + h / 2;
		if (sliderCY < minTop) {
			const bump = minTop - sliderCY;
			sliderCY += bump;
			pressY += bump;
			lines = linesFrom(pressY);
			padBottom = lines.pressLine2Y + pressFs * 0.58;
			if (padBottom > ch - bottomSafe) {
				const delta = padBottom - (ch - bottomSafe);
				sliderCY -= delta;
				pressY -= delta;
				lines = linesFrom(pressY);
			}
		}

		return {
			sliderW: w,
			sliderH: h,
			sliderCY,
			pressY,
			pressFs,
			pressLine1Y: lines.pressLine1Y,
			pressLine2Y: lines.pressLine2Y,
		};
	});

	const promptText = 'PRESS ANYWHERE TO CONTINUE';

	const getMenuAudio = () => {
		if (!menuAudio) {
			window.__maxwinStartScreenAudio?.pause();
			if (window.__maxwinStartScreenAudio) {
				window.__maxwinStartScreenAudio.currentTime = 0;
			}
			menuAudio = registerAudioElement(new Audio(MENU_MUSIC_URL));
			menuAudio.loop = true;
			menuAudio.preload = 'auto';
			menuAudio.volume = 0.35;
			menuAudio.muted = audioManager.getMuted();
			window.__maxwinStartScreenAudio = menuAudio;
		}
		return menuAudio;
	};

	const stopLocalMenuMusic = () => {
		const audio = menuAudio ?? window.__maxwinStartScreenAudio ?? null;
		if (!audio) return;
		audio.pause();
		audio.currentTime = 0;
		if (window.__maxwinStartScreenAudio === audio) {
			window.__maxwinStartScreenAudio = undefined;
		}
	};

	const tryStartMusic = () => {
		if (disposed) return;
		if (musicStarted) return;
		audioManager.init();
		const audio = getMenuAudio();
		audio.muted = audioManager.getMuted();
		audio
			.play()
			.then(() => {
				musicStarted = true;
				pushAudioDebugEvent('start-screen local menu music started');
			})
			.catch(() => {
				pushAudioDebugEvent('start-screen local menu music failed to start');
			});
	};

	$effect(() => {
		if (disposed || musicStarted) return;
		tryStartMusic();
		const interval = setInterval(() => {
			tryStartMusic();
		}, 1200);
		return () => clearInterval(interval);
	});

	onDestroy(() => {
		disposed = true;
		stopLocalMenuMusic();
		audioManager.stopMenuMusic();
		pushAudioDebugEvent('start-screen destroyed and menu music stopped');
	});

	onMount(() => {
		const img = new Image();
		img.onload = () => {
			if (img.naturalWidth > 0 && img.naturalHeight > 0) {
				sliderNaturalAspect = img.naturalWidth / img.naturalHeight;
			}
		};
		img.src = MOBILE_SLIDER_ASSET_URL;

		const handleGlobalStart = () => handleTap();
		window.addEventListener('pointerup', handleGlobalStart);
		window.addEventListener('click', handleGlobalStart);
		window.addEventListener('touchend', handleGlobalStart);

		return () => {
			window.removeEventListener('pointerup', handleGlobalStart);
			window.removeEventListener('click', handleGlobalStart);
			window.removeEventListener('touchend', handleGlobalStart);
		};
	});

	/* Desktop / web: blink prompt only */
	$effect(() => {
		if (isMobileStart) return;
		const interval = setInterval(() => {
			pressBlink++;
			pressAlpha = 0.6 + Math.sin(pressBlink * 0.1) * 0.4;
		}, 50);
		return () => clearInterval(interval);
	});

	/* Mobile: auto-advance slider every 1s */
	$effect(() => {
		if (!isMobileStart || disposed) return;
		const id = window.setInterval(() => {
			mobileSlideIndex = (mobileSlideIndex + 1) % MOBILE_SLIDER_KEYS.length;
		}, 1000);
		return () => clearInterval(id);
	});

	/* Mobile: subtle pulse + glow on prompt only */
	$effect(() => {
		if (!isMobileStart) return;
		const interval = setInterval(() => {
			mobilePressPhase++;
		}, 50);
		return () => clearInterval(interval);
	});

	let mobilePressPulse = $derived(0.72 + Math.sin(mobilePressPhase * 0.09) * 0.28);
	let mobileGlowBlur = $derived(5 + Math.sin(mobilePressPhase * 0.08) * 4);

	function handleTap() {
		if (started) return;
		started = true;

		if (!musicStarted) tryStartMusic();

		disposed = true;
		stopLocalMenuMusic();
		pushAudioDebugEvent('start-screen tap -> enter game');
		try {
			audioManager.playButtonClick();
		} catch {
			pushAudioDebugEvent('start-screen button click sfx failed');
		}
		onstart?.();
	}
</script>

<!-- Full screen - click anywhere -->
<Container
	zIndex={500}
	eventMode="static"
	cursor="pointer"
	onpointerup={handleTap}
	onpointertap={handleTap}
>
	{#if isMobileStart}
		<Sprite
			key="mobileStartScreenBg"
			anchor={{ x: 0.5, y: 0.5 }}
			x={cx}
			y={canvasSizes.height / 2}
			width={canvasSizes.width}
			height={canvasSizes.height}
		/>

		{#key mobileSlideIndex}
			<Sprite
				key={MOBILE_SLIDER_KEYS[mobileSlideIndex]}
				anchor={{ x: 0.5, y: 0.5 }}
				x={cx}
				y={mobileLayout.sliderCY}
				width={mobileLayout.sliderW}
				height={mobileLayout.sliderH}
			/>
		{/key}

		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			x={cx}
			y={mobileLayout.pressLine1Y}
			text="PRESS ANYWHERE"
			alpha={mobilePressPulse}
			style={{
				fontFamily: 'Poppins',
				fontSize: mobileLayout.pressFs,
				fontWeight: '900',
				fill: 0xffffff,
				stroke: { color: 0x140814, width: 6 },
				letterSpacing: 8,
				dropShadow: {
					color: 0xffffff,
					blur: mobileGlowBlur,
					distance: 0,
					alpha: 0.4,
				},
			}}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			x={cx}
			y={mobileLayout.pressLine2Y}
			text="TO CONTINUE"
			alpha={mobilePressPulse}
			style={{
				fontFamily: 'Poppins',
				fontSize: mobileLayout.pressFs,
				fontWeight: '900',
				fill: 0xffffff,
				stroke: { color: 0x140814, width: 6 },
				letterSpacing: 8,
				dropShadow: {
					color: 0xffffff,
					blur: mobileGlowBlur,
					distance: 0,
					alpha: 0.4,
				},
			}}
		/>
	{:else}
		<Sprite
			key="menuBackground"
			anchor={{ x: 0.5, y: 0.5 }}
			x={cx}
			y={canvasSizes.height / 2}
			width={canvasSizes.width}
			height={canvasSizes.height}
		/>

		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			x={cx}
			y={canvasSizes.height / 2 + s(260)}
			text={promptText}
			alpha={pressAlpha}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.65,
				fontWeight: '900',
				fill: 0xffffff,
				letterSpacing: 8,
				dropShadow: {
					color: 0x000000,
					blur: 6,
					distance: 2,
					angle: Math.PI / 4,
				},
			}}
		/>
	{/if}
</Container>
