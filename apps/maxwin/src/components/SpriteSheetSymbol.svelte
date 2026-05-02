<script lang="ts">
	/**
	 * TexturePacker JSON + one PNG: load JSON + sheet image, `new Spritesheet` + `parse()`.
	 * (Do not `Assets.load` the JSON and cast to Spritesheet — that fails on Stake. Do not
	 * `Texture.from` 100+ loose PNGs — too many requests / timing issues. Two URLs total.)
	 */
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';

	type Props = {
		sheetJsonPath: string;
		fps?: number;
		width: number;
		height: number;
		alpha?: number;
		visible?: boolean;
	};

	const props: Props = $props();
	let sheetJsonPath = $derived(props.sheetJsonPath);
	let fps = $derived(props.fps ?? 20);
	let targetW = $derived(props.width);
	let targetH = $derived(props.height);
	let alpha = $derived(props.alpha ?? 1);
	let visible = $derived(props.visible ?? true);

	const parentContext = getContextParent();
	const cache = new Map<string, Promise<PIXI.Texture[]>>();

	function resolveImageUrl(jsonUrl: string, imageFile: string): string {
		const base = jsonUrl.replace(/\/[^/]+$/, '/');
		return base + imageFile;
	}

	async function loadPlayTextures(jsonPath: string): Promise<PIXI.Texture[]> {
		if (cache.has(jsonPath)) return cache.get(jsonPath)!;

		const p = (async () => {
			const res = await fetch(jsonPath, { mode: 'cors' });
			if (!res.ok) {
				throw new Error(`[SpriteSheetSymbol] ${jsonPath} → ${res.status}`);
			}
			const data = (await res.json()) as {
				meta?: { image?: string };
				animations?: { play?: string[] };
				frames: Record<string, unknown>;
			};

			const imageName = data.meta?.image;
			if (!imageName) {
				throw new Error('[SpriteSheetSymbol] JSON missing meta.image');
			}

			const imageUrl = resolveImageUrl(jsonPath, imageName);
			let base: PIXI.Texture;
			try {
				base = await PIXI.Assets.load<PIXI.Texture>(imageUrl);
			} catch (e) {
				throw new Error(
					`[SpriteSheetSymbol] Failed to load sheet PNG (place next to JSON, same folder name as meta.image): ${imageUrl} — ${e}`
				);
			}
			const sheet = new PIXI.Spritesheet(base, data as ConstructorParameters<typeof PIXI.Spritesheet>[1]);
			await sheet.parse();

			const anims = sheet.animations as Record<string, PIXI.Texture[]>;
			const play = anims['play'];
			if (play?.length) {
				return play;
			}
			const names = data.animations?.play;
			if (names?.length) {
				return names
					.map((id) => sheet.textures[id])
					.filter((t: PIXI.Texture | undefined): t is PIXI.Texture => !!t);
			}
			return Object.values(sheet.textures);
		})();

		cache.set(jsonPath, p);
		return p;
	}

	onMount(() => {
		let sprite: PIXI.AnimatedSprite | null = null;
		let rafId: number | null = null;
		let disposed = false;

		void (async () => {
			try {
				const frameTextures = await loadPlayTextures(sheetJsonPath);
				if (disposed || frameTextures.length === 0) return;

				sprite = new PIXI.AnimatedSprite(frameTextures);
				sprite.anchor.set(0.5, 0.5);
				sprite.loop = true;
				sprite.animationSpeed = fps / 60;
				sprite.play();
				parentContext.parent.addChild(sprite);

				const tick = () => {
					if (disposed || !sprite) return;
					sprite.visible = visible;
					sprite.alpha = alpha;
					sprite.width = targetW;
					sprite.height = targetH;
					rafId = requestAnimationFrame(tick);
				};
				rafId = requestAnimationFrame(tick);
			} catch (e) {
				console.warn('[SpriteSheetSymbol] Failed', sheetJsonPath, e);
			}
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
