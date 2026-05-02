<script lang="ts">
	/**
	 * VideoSymbol — Renders an MP4 video as a PIXI sprite with green-screen chroma key.
	 * Used for animated symbol replacements (MaxWin CG symbol, Scatter S symbol).
	 * Optimized for symbol playback: one-time frame cache + texture playback.
	 */
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';
	import { applyGreenChromaToData } from '../game/chromaKeyGreen';

	type Props = {
		src: string;
		width: number;
		height: number;
		alpha?: number;
		visible?: boolean;
	};

	const {
		src,
		width: targetW,
		height: targetH,
		alpha = 1,
		visible = true,
	}: Props = $props();

	const parentContext = getContextParent();

	const CACHE_FPS = 14;
	const MAX_CACHE_FRAMES = 84;

	const chromaKeyImageData = (imgData: ImageData) => {
		applyGreenChromaToData(imgData.data);
	};

	const seekTo = (video: HTMLVideoElement, time: number) =>
		new Promise<void>((resolve) => {
			const onSeeked = () => resolve();
			video.addEventListener('seeked', onSeeked, { once: true });
			video.currentTime = time;
		});

	onMount(() => {
		let sprite: PIXI.Sprite | null = null;
		let rafId: number | null = null;
		let canvasSource: PIXI.CanvasSource | null = null;
		let canvas: HTMLCanvasElement | null = null;
		let ctx2d: CanvasRenderingContext2D | null = null;
		let cacheTextures: PIXI.Texture[] = [];
		let cacheReady = false;
		let cacheBuilding = false;
		let cacheFrameIndex = 0;
		let lastCacheFrameTime = 0;

		const video = document.createElement('video');
		video.loop = true;
		video.muted = true;
		video.playsInline = true;
		video.crossOrigin = 'anonymous';
		video.preload = 'auto';
		video.src = src;
		video.load();

		const onMeta = () => {
			if (!video.videoWidth || !video.videoHeight) return;

			const SCALE = 0.4;
			const w = Math.round(video.videoWidth * SCALE);
			const h = Math.round(video.videoHeight * SCALE);

			canvas = document.createElement('canvas');
			canvas.width = w;
			canvas.height = h;
			ctx2d = canvas.getContext('2d', { willReadFrequently: true })!;
			canvasSource = new PIXI.CanvasSource({ resource: canvas });
			const texture = new PIXI.Texture({ source: canvasSource as any });
			sprite = new PIXI.Sprite(texture);
			sprite.anchor.set(0.5, 0.5);
			sprite.width = targetW;
			sprite.height = targetH;
			parentContext.parent.addChild(sprite);

			video.currentTime = 0;
			video.play().catch((e) => console.warn('[VideoSymbol] play failed:', e));

			void buildFrameCache();
		};

		const buildFrameCache = async () => {
			if (!canvas || !ctx2d || cacheBuilding || cacheReady) return;
			if (!video.duration || !isFinite(video.duration)) return;

			cacheBuilding = true;
			const prevTime = video.currentTime;
			const wasPaused = video.paused;
			video.pause();

			try {
				const frameCount = Math.max(8, Math.min(MAX_CACHE_FRAMES, Math.floor(video.duration * CACHE_FPS)));
				for (let i = 0; i < frameCount; i++) {
					const t = Math.min(video.duration - 0.02, i / CACHE_FPS);
					await seekTo(video, t);
					ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
					const imgData = ctx2d.getImageData(0, 0, canvas.width, canvas.height);
					chromaKeyImageData(imgData);

					const frameCanvas = document.createElement('canvas');
					frameCanvas.width = canvas.width;
					frameCanvas.height = canvas.height;
					const frameCtx = frameCanvas.getContext('2d', { willReadFrequently: true });
					if (!frameCtx) continue;
					frameCtx.putImageData(imgData, 0, 0);
					cacheTextures.push(PIXI.Texture.from(frameCanvas));
				}

				cacheReady = cacheTextures.length > 0;
				cacheFrameIndex = 0;
			} finally {
				await seekTo(video, Math.min(prevTime, Math.max(0, video.duration - 0.02)));
				if (!wasPaused) {
					video.play().catch(() => {});
				}
				cacheBuilding = false;
			}
		};

		video.addEventListener('loadedmetadata', onMeta, { once: true });

		let frameSkipCounter = 0;
		const processFrame = (now: number) => {
			if (cacheReady && sprite && cacheTextures.length > 0) {
				if (!lastCacheFrameTime || now - lastCacheFrameTime >= 1000 / CACHE_FPS) {
					cacheFrameIndex = (cacheFrameIndex + 1) % cacheTextures.length;
					sprite.texture = cacheTextures[cacheFrameIndex];
					lastCacheFrameTime = now;
				}
				if (sprite) {
					sprite.visible = visible;
					sprite.alpha = alpha;
					sprite.width = targetW;
					sprite.height = targetH;
				}
				rafId = requestAnimationFrame(processFrame);
				return;
			}

			frameSkipCounter++;
			if (frameSkipCounter % 3 !== 0) {
				rafId = requestAnimationFrame(processFrame);
				return;
			}
			if (visible && canvas && ctx2d && canvasSource && sprite && video.readyState >= 2 && !video.seeking) {
				ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
				const imgData = ctx2d.getImageData(0, 0, canvas.width, canvas.height);
				chromaKeyImageData(imgData);
				ctx2d.putImageData(imgData, 0, 0);
				canvasSource.update();
			}

			if (sprite) {
				sprite.visible = visible;
				sprite.alpha = alpha;
				sprite.width = targetW;
				sprite.height = targetH;
			}

			rafId = requestAnimationFrame(processFrame);
		};

		rafId = requestAnimationFrame(processFrame);

		return () => {
			if (rafId !== null) cancelAnimationFrame(rafId);
			video.pause();
			video.src = '';
			for (const texture of cacheTextures) {
				texture.destroy(true);
			}
			cacheTextures = [];
			if (sprite) {
				parentContext.parent.removeChild(sprite);
				sprite.destroy();
			}
		};
	});
</script>
