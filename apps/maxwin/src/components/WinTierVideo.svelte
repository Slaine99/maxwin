<script lang="ts">
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';
	import { applyGreenChromaToData } from '../game/chromaKeyGreen';

	type Props = {
		x: number;
		y: number;
		/**
		 * CPU green-screen key (getImageData loop). Only star / keyed clips need this.
		 * Tier banners (BIG/SUPER/MEGA) are rendered clips — leave false for smooth playback.
		 */
		greenScreen?: boolean;
		/** Upload resolution = video dimension × this (0–1). Lower = faster CPU upload & chroma work. */
		textureScale?: number;
		/** Target canvas pixel height (uniform scale). Omit when using `intrinsicScale`. */
		height?: number;
		/**
		 * Uniform scale from uploaded frame height (`canvas.height`): displayed height = `th * intrinsicScale * (scale ?? 1)`.
		 * Use `0.5` for “half natural size” without forcing a layout-pixel height.
		 */
		intrinsicScale?: number;
		scale?: number;
		src: string;
		/** false = play once and stay on last frame (good for static “awake” holds) */
		loop?: boolean;
		/** Skip opening frames (e.g. tier banners sync with character — default 0). */
		playbackStartSeconds?: number;
		visible?: boolean;
		zIndex?: number;
	};

	// Do not destructure $props() — in Svelte 5 that breaks reactivity; the rAF loop
	// would keep the initial src/xy and never switch videos or follow layout.
	const props: Props = $props();

	const parentContext = getContextParent();

	/** Set inside onMount — `$effect` calls this whenever layout props change (fixes stuck tiny scale when board layout settles later). */
	let applySpriteLayoutRef: (() => void) | null = null;

	$effect(() => {
		props.height;
		props.intrinsicScale;
		props.scale;
		props.x;
		props.y;
		props.visible;
		props.zIndex;
		props.greenScreen;
		props.textureScale;
		props.playbackStartSeconds;
		applySpriteLayoutRef?.();
	});

	onMount(() => {
		let sprite: PIXI.Sprite | null = null;
		let rafId: number | null = null;
		let canvasSource: PIXI.CanvasSource | null = null;
		let canvas: HTMLCanvasElement | null = null;
		let ctx2d: CanvasRenderingContext2D | null = null;
		let activeVid: HTMLVideoElement | null = null;
		let currentSrc = '';

		const textureScale = () => {
			const manual = props.textureScale;
			if (typeof manual === 'number' && Number.isFinite(manual) && manual > 0 && manual <= 1) {
				return manual;
			}
			return props.greenScreen ? 0.48 : 0.38;
		};

		const video = document.createElement('video');
		video.loop = props.loop ?? true;
		video.muted = true;
		video.volume = 1;
		video.playsInline = true;
		video.crossOrigin = 'anonymous';
		video.preload = 'auto';

		function applySpriteLayout() {
			if (!sprite || !activeVid?.videoWidth || !activeVid?.videoHeight) return;
			// Prefer canvas backing dimensions — Pixi texture `orig` can disagree with CanvasTexture half-res uploads.
			const th = canvas?.height ?? sprite.texture.height;
			if (!th) return;

			const intrinsic = props.intrinsicScale;
			let dispH: number;
			if (typeof intrinsic === 'number' && Number.isFinite(intrinsic) && intrinsic > 0) {
				// Natural frame height `th`, then scale (e.g. 0.5 = half-size, aspect preserved via uniform scale).
				const vs = props.scale ?? 1;
				dispH = th * intrinsic * vs;
			} else {
				// IMPORTANT: never use `|| 64` on height — small targets (e.g. 4–8px star chip) are falsy and exploded to 64px.
				const rawH = props.height;
				const baseH =
					typeof rawH === 'number' && Number.isFinite(rawH) && rawH > 0 ? rawH : 24;
				const vs = props.scale ?? 1;
				dispH = baseH * vs;
			}
			if (!Number.isFinite(dispH) || dispH < 0.5) {
				sprite.visible = false;
				return;
			}
			dispH = Math.max(3, Math.min(dispH, 1400));

			// Uniform scale from texture pixel size → desired canvas height `dispH`
			const u = dispH / th;
			sprite.scale.set(u, u);
			sprite.x = props.x;
			sprite.y = props.y;
			sprite.visible = props.visible !== false;
			sprite.zIndex = props.zIndex ?? 0;
		}

		applySpriteLayoutRef = applySpriteLayout;

		function switchTo(nextSrc: string) {
			if (!nextSrc || nextSrc === currentSrc) return;
			currentSrc = nextSrc;

			video.pause();
			video.onended = null;
			video.src = nextSrc;
			video.load();

			const onMeta = () => {
				if (!video.videoWidth || !video.videoHeight) return;

				const shouldLoop = props.loop ?? true;
				video.loop = shouldLoop;
				if (!shouldLoop) {
					video.onended = () => {
						video.pause();
						const endT = Math.max(0, (video.duration || 0) - 0.04);
						try {
							video.currentTime = endT;
						} catch {
							/* ignore */
						}
					};
				} else {
					video.onended = null;
				}

				const SCALE = textureScale();
				const w = Math.round(video.videoWidth * SCALE);
				const h = Math.round(video.videoHeight * SCALE);

				if (!canvas || !ctx2d || !canvasSource || !sprite) {
					canvas = document.createElement('canvas');
					canvas.width = w;
					canvas.height = h;
					ctx2d = canvas.getContext('2d', {
						willReadFrequently: !!(props.greenScreen ?? false),
					})!;
					canvasSource = new PIXI.CanvasSource({ resource: canvas });
					const texture = new PIXI.Texture({ source: canvasSource as any });
					sprite = new PIXI.Sprite(texture);
					sprite.anchor.set(0.5, 0.5);
					parentContext.parent.addChild(sprite);
					parentContext.parent.sortableChildren = true;
					parentContext.parent.sortChildren();
				} else {
					if (canvas.width !== w || canvas.height !== h) {
						canvas.width = w;
						canvas.height = h;
						canvasSource.resize(w, h);
						sprite.texture = new PIXI.Texture({ source: canvasSource as any });
					}
				}

				activeVid = video;
				applySpriteLayout();

				const dur = Number(video.duration);
				let startAt = Math.max(0, props.playbackStartSeconds ?? 0);
				if (Number.isFinite(dur) && dur > 0) {
					startAt = Math.min(startAt, Math.max(0, dur - 0.06));
				}

				const playFromStart = () => {
					video.play().catch((e) => console.warn('[WinTierVideo] play failed:', e));
				};

				if (startAt > 0.001) {
					const onSeeked = () => {
						video.removeEventListener('seeked', onSeeked);
						playFromStart();
					};
					video.addEventListener('seeked', onSeeked);
					try {
						video.currentTime = startAt;
					} catch {
						video.removeEventListener('seeked', onSeeked);
						video.currentTime = 0;
						playFromStart();
					}
				} else {
					video.currentTime = 0;
					playFromStart();
				}
			};

			video.addEventListener('loadedmetadata', onMeta, { once: true });
		}

		let chromaFrameSkip = 0;
		const processFrame = () => {
			const chroma = props.greenScreen ?? false;
			if (chroma) {
				chromaFrameSkip++;
				if (chromaFrameSkip & 1) {
					rafId = requestAnimationFrame(processFrame);
					return;
				}
			}
			video.loop = props.loop ?? true;
			if (props.src && props.src !== currentSrc) {
				switchTo(props.src);
			}
			if (props.visible === false) {
				applySpriteLayout();
				rafId = requestAnimationFrame(processFrame);
				return;
			}
			if (canvas && ctx2d && canvasSource && activeVid && activeVid.readyState >= 2 && !activeVid.seeking) {
				const SCALE = textureScale();
				const expectedW = Math.round(activeVid.videoWidth * SCALE);
				const expectedH = Math.round(activeVid.videoHeight * SCALE);
				if (expectedW > 0 && expectedH > 0 && canvas.width === expectedW && canvas.height === expectedH) {
					ctx2d.drawImage(activeVid, 0, 0, canvas.width, canvas.height);
					if (chroma) {
						const imgData = ctx2d.getImageData(0, 0, canvas.width, canvas.height);
						applyGreenChromaToData(imgData.data);
						ctx2d.putImageData(imgData, 0, 0);
					}
					canvasSource.update();
				}
			}
			applySpriteLayout();
			rafId = requestAnimationFrame(processFrame);
		};

		switchTo(props.src);
		rafId = requestAnimationFrame(processFrame);

		return () => {
			applySpriteLayoutRef = null;
			if (rafId !== null) {
				cancelAnimationFrame(rafId);
				rafId = null;
			}
			video.pause();
			video.src = '';
			if (sprite) {
				parentContext.parent.removeChild(sprite);
				sprite.destroy();
				sprite = null;
			}
		};
	});
</script>
