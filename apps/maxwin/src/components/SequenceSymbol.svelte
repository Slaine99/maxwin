<script lang="ts">
	/**
	 * SequenceSymbol — FFmpeg / TexturePacker export: `frame_0001.png` … in a folder.
	 * Must use async `Assets.load` for each PNG — `Texture.from(url)` returns empty
	 * textures until decode in Pixi v8, so AnimatedSprite would not appear.
	 */
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';

	type Props = {
		basePath: string;
		frameCount: number;
		fps?: number;
		width: number;
		height: number;
		alpha?: number;
		visible?: boolean;
	};

	const {
		basePath,
		frameCount,
		fps = 20,
		width: targetW,
		height: targetH,
		alpha = 1,
		visible = true,
	}: Props = $props();

	const parentContext = getContextParent();

	const buildFramePaths = (base: string, count: number) => {
		const b = base.replace(/\/+$/, '');
		const paths: string[] = [];
		for (let i = 1; i <= count; i++) {
			paths.push(`${b}/frame_${String(i).padStart(4, '0')}.png`);
		}
		return paths;
	};

	/** Load in chunks so we do not stall the main thread with 100+ parallel requests. */
	async function loadAllTextures(paths: string[]): Promise<PIXI.Texture[]> {
		const chunk = 24;
		const out: PIXI.Texture[] = [];
		for (let i = 0; i < paths.length; i += chunk) {
			const batch = paths.slice(i, i + chunk);
			const loaded = await Promise.all(
				batch.map((p) => PIXI.Assets.load<PIXI.Texture>(p))
			);
			out.push(...loaded);
		}
		return out;
	}

	onMount(() => {
		let disposed = false;
		let sprite: PIXI.AnimatedSprite | null = null;
		let rafId: number | null = null;

		void (async () => {
			const paths = buildFramePaths(basePath, frameCount);
			if (paths.length === 0) return;
			try {
				const textures = await loadAllTextures(paths);
				if (disposed) return;
				const valid = textures.filter((t) => t?.source && (t.source.width > 0 || t.width > 0));
				if (valid.length === 0) {
					console.warn('[SequenceSymbol] No valid textures', paths[0], '…');
					return;
				}
				sprite = new PIXI.AnimatedSprite(valid);
				sprite.anchor.set(0.5, 0.5);
				sprite.loop = true;
				sprite.animationSpeed = fps / 60;
				sprite.play();
				parentContext.parent.addChild(sprite);
			} catch (e) {
				console.warn('[SequenceSymbol] Failed to load frames', basePath, e);
				return;
			}

			const tick = () => {
				if (disposed || !sprite) return;
				sprite.visible = visible;
				sprite.alpha = alpha;
				sprite.width = targetW;
				sprite.height = targetH;
				rafId = requestAnimationFrame(tick);
			};
			rafId = requestAnimationFrame(tick);
		})();

		return () => {
			disposed = true;
			if (rafId !== null) cancelAnimationFrame(rafId);
			if (sprite) {
				sprite.stop();
				parentContext.parent.removeChild(sprite);
				sprite.destroy();
			}
		};
	});
</script>
