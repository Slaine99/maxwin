<script lang="ts">
	/**
	 * MAX WIN - Reel Symbol Component
	 * Uses image assets for symbols with neon glow effects
	 * Features: Idle floating animation, glow on land, win pulse
	 */
	import { Container, Graphics, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';
	import { getContext } from '../game/context';
	import { SYMBOL_SIZE, COLORS, BOARD_DIMENSIONS, COLUMN_SPACING, ROW_SPACING, DEBUG_SHOW_TILE_BORDERS, ICON_SCALE } from '../game/constants';
	import { assetPath } from '../game/assetPath';
	import SpriteSheetSymbol from './SpriteSheetSymbol.svelte';
	import type { ReelSymbol as ReelSymbolType } from '../game/stateGame.svelte';
	import { lastErrorOverlay, getUncoveredRows } from '../game/roundRuntimeState';

	type Props = {
		reelIndex: number;
		symbolIndex: number;
		symbol: ReelSymbolType;
		introRevealed?: boolean;
	};

	const { reelIndex, symbolIndex, symbol, introRevealed = true }: Props = $props();
	const context = getContext();
	
	// Symbol to asset key mapping — ONE sprite per symbol, uniform and clean.
	// Each RGS symbol maps to exactly one unique visual. No solid/transparent swapping.
	// Dimming non-winners is handled via alpha only, not sprite replacement.
	const SYMBOL_KEYS: Record<string, { key: string; glow: number }> = {
		// Premium symbols (High pay)
		H1: { key: 'symCrown',       glow: 0xff6eb4 },  // MAX WIN (reel: sheet only; key = rare fallback)
		H2: { key: 'symCrown',        glow: 0xffe066 },  // Crown
		H3: { key: 'symCoin',        glow: 0xffb347 },  // Coin
		H4: { key: 'symRing',        glow: 0xc8a2c8 },  // Ring
		H5: { key: 'symStar',        glow: 0x7ab4ff },  // Star
		// Low pay symbols
		L1: { key: 'symBell',        glow: 0xffe066 },  // Bell
		L2: { key: 'symHeart',       glow: 0xff6eb4 },  // Heart
		L3: { key: 'symDice',        glow: 0x9effe0 },  // Dice
		// Special symbols
		S:  { key: 'symRing',        glow: 0xffe066 },  // Scatter (reel: sheet only; key = rare fallback)
		W:  { key: 'symWild',        glow: 0x88ffee },  // Wild — art: static/assets/newui/start/WILD.png (symWild)
		WILD: { key: 'symWild',      glow: 0x88ffee }, // alias if name slips through before normalize
		// RGS symbol name aliases (sent by stake engine math layer)
		CG: { key: 'symCrown',       glow: 0xff6eb4 },  // H1 - MAX WIN (reel: sheet)
		OS: { key: 'symCrown',        glow: 0xffe066 },  // H2 - Crown
		OE: { key: 'symCoin',        glow: 0xffb347 },  // H3 - Coin
		SR: { key: 'symRing',        glow: 0xc8a2c8 },  // H4 - Ring
		LM: { key: 'symStar',        glow: 0x7ab4ff },  // H5 - Star
		AI: { key: 'symBell',        glow: 0xffe066 },  // L1 - Bell
		GC: { key: 'symHeart',       glow: 0xff6eb4 },  // L2 - Heart
		PC: { key: 'symDice',        glow: 0x9effe0 },  // L3 - Dice
		CC: { key: 'symClover',      glow: 0xc77dff },  // Filler — Clover (non-paying)
		DN: { key: 'symCocktail',    glow: 0xff7eb3 },  // Filler — Cocktail (non-paying)
		// Star Multiplier feature symbol
		ST: { key: 'symStar',        glow: 0xffee44 },  // Star Multiplier (retained during cascades)
	};
	
	// Padding: index 0 is top padding, last index is bottom padding
	// Only show indices 1 through BOARD_DIMENSIONS.y (4 visible rows)
	const VISIBLE_START = 1;
	const VISIBLE_END = BOARD_DIMENSIONS.y; // indices 1-4 are visible
	let isVisible = $derived(symbolIndex >= VISIBLE_START && symbolIndex <= VISIBLE_END);
	
	// Safety checks for rawSymbol — normalize host aliases so textures match math ids (`W` not `WILD`)
	let symbolName = $derived((() => {
		let n = String(symbol.rawSymbol?.name ?? 'L1')
			.trim()
			.toUpperCase();
		if (n === 'WILD') n = 'W';
		return n;
	})());
	let symbolData = $derived(SYMBOL_KEYS[symbolName] ?? SYMBOL_KEYS.L1);
	// isWinning checks both the reactive $state prop AND a local event-driven flag
	// We read symbol.symbolState directly in derivations to avoid Svelte batching delays
	let isWinningFromEvent = $state(false);
	let isWinning = $derived(symbol.symbolState === 'win' || isWinningFromEvent);
	
	// Track if ANY symbol on the board is winning — used to dim non-winners
	let hasAnyWin = $state(false);
	let isPartialWin = $state(false);
	let isScatterHit = $state(false);
	let isCoveredByOverlay = $state(false);
	
	// Always use the same sprite key regardless of game state.
	// Dimming is handled via alpha only.
	// ST “awake” sprite on Max Win Spin only — no xN text on symbols in any mode (chip/star HUD handles mult elsewhere).
	let showMaxwinStarAwakeArt = $derived(stateBet.activeBetModeKey === 'MAXWIN');
	let starIsAwake = $derived(
		showMaxwinStarAwakeArt &&
			symbolName === 'ST' &&
			(symbol.rawSymbol?.multiplier ?? 0) > 1,
	);
	let activeKey = $derived(starIsAwake ? 'symStar2' : symbolData.key);
	
	// Alpha: dim non-winning symbols when there's a win for stronger contrast
	// Covered symbols stay full alpha — the overlay hides them, no need to dim
	let symbolAlpha = $derived(
		(hasAnyWin && !isWinning && !isCoveredByOverlay) ? 0.25 : 1.0
	);
	
	// Calculate position - offset by -1 to account for padding row
	// Visible symbols are at indices 1-4, map to rows 0-3
	const visibleRowIndex = $derived(symbolIndex - VISIBLE_START);
	// Standard grid positioning
	let x = $derived(reelIndex * SYMBOL_SIZE + SYMBOL_SIZE / 2);
	let y = $derived(symbol.symbolY?.current ?? (visibleRowIndex * SYMBOL_SIZE + SYMBOL_SIZE / 2));
	
	// Symbol sizing — ICON_SCALE controls how much of the cell the icon fills
	const boxSize = SYMBOL_SIZE * ICON_SCALE;
	const halfBox = boxSize / 2;
	// Scatter image is wider than tall (~1.35:1); preserve its natural aspect ratio
	const SCATTER_ASPECT = 1.35;
	const SCATTER_SCALE = 1.18;
	const CLOVER_SCALE = 1.12;
	
	// Packed atlas: one PNG + JSON (SpriteSheetSymbol — fetch JSON + Assets.load sheet PNG + Spritesheet.parse).
	const SHEET_BY_ID = {
		S:  { sheetJsonPath: assetPath('/assets/newui/newhud/optimized/scatter_symbol_sheet.json'), fps: 20 },
		CG: { sheetJsonPath: assetPath('/assets/newui/newhud/optimized/maxwin_symbol_sheet.json'), fps: 20 },
	} as const;
	type SheetId = keyof typeof SHEET_BY_ID;
	/** Scatter sheet only for symbol name `S`. CG/H1 uses max-win sheet regardless of RGS flags. */
	const resolveSheetId = (name: string): SheetId | null => {
		if (name === 'S') return 'S';
		if (name === 'CG' || name === 'H1') return 'CG';
		return null;
	};
	let sheetId = $derived(resolveSheetId(symbolName));
	/** Book may coerce bonus-entry CG→`S` before spin; only `S` is scatter reel behavior */
	let isScatterReel = $derived(symbolName === 'S');
	
	let spriteW = $derived(
		sheetId === 'S' ? boxSize * SCATTER_SCALE : symbolName === 'CC' ? boxSize * CLOVER_SCALE : boxSize
	);
	let spriteH = $derived(
		sheetId === 'S' ? (boxSize / SCATTER_ASPECT) * SCATTER_SCALE : symbolName === 'CC' ? boxSize * CLOVER_SCALE : boxSize
	);
	
	// Animation states
	let idleFrame = $state(0);
	let landGlowAlpha = $state(0);
	let isSpinning = $state(false);
	let justLanded = $state(false);
	
	// Disappear animation for cascade wins (item 11)
	let isDisappearing = $state(false);
	let hasDisappeared = $state(false);
	let disappearScale = $state(1);
	let disappearAlpha = $state(1);
	
	// Cascade drop animation — Y offset that animates from negative to 0
	let cascadeDropY = $state(0);
	let cascadeAlpha = $state(1); // fade-in for new symbols entering from top
	
	// Coin flip animation — scaleX squish to simulate 3D Y-axis rotation on land
	let coinFlipScaleX = $state(1);
	let isCoinFlipping = $state(false);
	
	// Intro pop-in animation
	let introScale = $state(0);
	let introAlpha = $state(0);
	let introGlow = $state(0);
	let introComplete = $state(false);
	
	$effect(() => {
		if (!introRevealed || introComplete) return;
		
		// Stagger within the row based on reel index
		const staggerDelay = reelIndex * 50;
		
		const t = setTimeout(() => {
			const DURATION = 260; // ms (was ~252ms via 14 frames × 18ms)
			const start = performance.now();
			let raf: number;
			const animate = (now: number) => {
				const progress = Math.min((now - start) / DURATION, 1);
				
				if (progress >= 1) {
					introScale = 1;
					introAlpha = 1;
					introGlow = 0;
					introComplete = true;
					return;
				}
				
				// Ease-out cubic — starts fast, decelerates to 1.0 (no overshoot)
				const ease = 1 - Math.pow(1 - progress, 3);
				introScale = ease;
				introAlpha = Math.min(progress * 2.5, 1);
				// Brief glow flash on appear
				introGlow = progress < 0.4 ? progress * 2.5 : Math.max(0, 1.5 - progress * 2.5);
				raf = requestAnimationFrame(animate);
			};
			raf = requestAnimationFrame(animate);
		}, staggerDelay);
		
		return () => clearTimeout(t);
	});
	
	// Idle floating animation - subtle breathing effect
	let idleOffsetY = $derived(isSpinning ? 0 : Math.sin(idleFrame * 0.14 + reelIndex * 0.5 + symbolIndex * 0.3) * 3);
	let idleScale = $derived(isSpinning ? 1 : 1 + Math.sin(idleFrame * 0.10 + reelIndex * 0.3) * 0.025);
	
	// Win animation scale — dramatic for max win, bouncy for partial win or scatter hit
	let winPulseFrame = $state(0);
	let useBouncy = $derived(isPartialWin || isScatterHit);
	let winScale = $derived(
		isWinning
			? useBouncy
				? 1.05 + Math.sin(winPulseFrame * 0.18 + reelIndex * 0.7) * 0.06   // Bouncy for partial/scatter
				: 1.1 + Math.sin(winPulseFrame * 0.3) * 0.08    // Big pulse for max win
			: idleScale
	);

	// Twist/wobble rotation for partial win or scatter hit winning symbols
	let winRotation = $derived(
		(isWinning && useBouncy)
			? Math.sin(winPulseFrame * 0.2 + reelIndex * 1.1) * 0.18   // ~10° swing
			: 0
	);

	// Vertical bounce offset for partial win or scatter hit
	let winBounceY = $derived(
		(isWinning && useBouncy)
			? Math.sin(winPulseFrame * 0.22 + reelIndex * 0.9) * 4
			: 0
	);
	
	// Idle + win animation loop — skip during spin to save CPU, throttle to ~15fps (67ms)
	$effect(() => {
		if (isSpinning) return;  // No idle/win animation needed during spin
		let raf: number;
		let last = performance.now();
		const tick = (now: number) => {
			if (now - last >= 67) {
				idleFrame++;
				if (isWinning) winPulseFrame++;
				last = now;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
	
	// Land glow effect - smooth fade out via rAF
	$effect(() => {
		if (justLanded) {
			landGlowAlpha = 1;
			let raf: number;
			const start = performance.now();
			const DURATION = 500; // ms
			const fade = (now: number) => {
				const t = Math.min((now - start) / DURATION, 1);
				landGlowAlpha = 1 - t;
				if (t < 1) {
					raf = requestAnimationFrame(fade);
				} else {
					landGlowAlpha = 0;
					justLanded = false;
				}
			};
			raf = requestAnimationFrame(fade);
			return () => cancelAnimationFrame(raf);
		}
	});
	
	// Listen for spin events
	context.eventEmitter.subscribeOnMount({
		spinStart: () => {
			isSpinning = true;
			hasAnyWin = false;
			isPartialWin = false;
			isScatterHit = false;
			isCoveredByOverlay = false;
			isWinningFromEvent = false;
			hasDisappeared = false;
			disappearScale = 1;
			disappearAlpha = 1;
			cascadeDropY = 0;
		},
		// Fires right after runtime state sets `lastErrorOverlay`, while reels are still spinning.
		// Hide covered symbols immediately so they're invisible as they fall into place.
		errorOverlayReady: () => {
			if (lastErrorOverlay) {
				const uncovered = getUncoveredRows(lastErrorOverlay);
				const myVisibleRow = symbolIndex - 1;
				isCoveredByOverlay = !uncovered.includes(myVisibleRow);
			}
		},
		spinEnd: () => {
			isSpinning = false;
			// Determine coverage immediately on spinEnd so land glow can be suppressed
			if (lastErrorOverlay) {
				const uncovered = getUncoveredRows(lastErrorOverlay);
				const myVisibleRow = symbolIndex - 1;
				isCoveredByOverlay = !uncovered.includes(myVisibleRow);
			}
			// Only play land glow for symbols NOT hidden under the overlay
			if (!isCoveredByOverlay) justLanded = true;
			
			// Coin flip animation on land — only for scatter symbols
			if (!isCoveredByOverlay && isScatterReel) {
				const flipDelay = reelIndex * 60;
				setTimeout(() => {
					isCoinFlipping = true;
					coinFlipScaleX = 1;
					const start = performance.now();
					const DURATION = 350;
					let raf: number;
					const animate = (now: number) => {
						const t = Math.min((now - start) / DURATION, 1);
						// Simulate Y-axis rotation: scaleX goes 1 → 0 → -1 → 0 → 1
						coinFlipScaleX = Math.cos(t * Math.PI * 2);
						if (t < 1) {
							raf = requestAnimationFrame(animate);
						} else {
							coinFlipScaleX = 1;
							isCoinFlipping = false;
						}
					};
					raf = requestAnimationFrame(animate);
				}, flipDelay);
			}
		},
		boardWithAnimateSymbols: ({ symbolPositions }: { symbolPositions: { reel: number; row: number }[] }) => {
			hasAnyWin = true;
			isPartialWin = lastErrorOverlay !== null;
			
			// Mark this symbol as winning if it's in the win positions (belt-and-suspenders with symbolState)
			if (symbolPositions.some(p => p.reel === reelIndex && p.row === symbolIndex)) {
				isWinningFromEvent = true;
			}
			
			// For partial wins, figure out if THIS symbol is under the error overlay
			if (isPartialWin && lastErrorOverlay) {
				const uncovered = getUncoveredRows(lastErrorOverlay);
				const myVisibleRow = symbolIndex - 1;
				isCoveredByOverlay = !uncovered.includes(myVisibleRow);
			}
		},
		scatterHitStart: ({
			positions,
		}: {
			positions?: { reel: number; row: number }[];
		}) => {
			if (!isScatterReel) return;
			if (positions?.length) {
				const here = positions.some((p) => p.reel === reelIndex && p.row === symbolIndex);
				if (!here) return;
			}
			isScatterHit = true;
		},
		scatterLand: () => {
			if (isScatterReel) isScatterHit = true;
		},
		scatterCoinFlip: () => {
			// Dedicated scatter flip before free spins cover
			if (isScatterReel && !isCoveredByOverlay) {
				const flipDelay = reelIndex * 60;
				setTimeout(() => {
					isCoinFlipping = true;
					coinFlipScaleX = 1;
					const start = performance.now();
					const DURATION = 400;
					let raf: number;
					const animate = (now: number) => {
						const t = Math.min((now - start) / DURATION, 1);
						coinFlipScaleX = Math.cos(t * Math.PI * 2);
						if (t < 1) {
							raf = requestAnimationFrame(animate);
						} else {
							coinFlipScaleX = 1;
							isCoinFlipping = false;
						}
					};
					raf = requestAnimationFrame(animate);
				}, flipDelay);
			}
		},
		winHighlightClear: () => {
			hasAnyWin = false;
			isWinningFromEvent = false;
			isPartialWin = false;
			isCoveredByOverlay = false;
			isScatterHit = false;
		},
		winSymbolsDisappear: ({ symbolPositions }: { symbolPositions: { reel: number; row: number }[] }) => {
			// Only animate winning symbols that match this position
			if (symbolPositions.some(p => p.reel === reelIndex && p.row === symbolIndex)) {
				isDisappearing = true;
				disappearScale = 1;
				disappearAlpha = 1;
				const start = performance.now();
				const DURATION = 350; // quick visible pop-out
				const animate = (now: number) => {
					// Guard: stop if tumbleDrop already reset our state
					if (!isDisappearing) return;
					const t = Math.min((now - start) / DURATION, 1);
					// Scale up then shrink, alpha fades out
					disappearScale = t < 0.3 ? 1 + t * 1.5 : 1.45 * (1 - (t - 0.3) / 0.7);
					disappearAlpha = 1 - t * t;
					if (t < 1) {
						requestAnimationFrame(animate);
					} else {
						// Keep symbol disappeared until cascade replaces it
						isDisappearing = false;
						disappearScale = 0;
						disappearAlpha = 0;
						hasDisappeared = true;
					}
				};
				requestAnimationFrame(animate);
			}
			// Clear win state for non-winning symbols
			hasAnyWin = false;
			isWinningFromEvent = false;
		},
		tumbleDrop: ({ dropDistances }: { dropDistances: Record<string, number> }) => {
			// Reset disappear state so symbols become visible again
			hasDisappeared = false;
			disappearScale = 1;
			disappearAlpha = 1;
			isDisappearing = false;
			hasAnyWin = false;
			isWinningFromEvent = false;
			
			// Check if this symbol position has a drop animation
			const key = `${reelIndex}_${symbolIndex}`;
			const dropRows = dropDistances[key];
			if (dropRows !== undefined && dropRows > 0) {
				// Stagger per-reel for sequential cascade feel
				const reelDelay = reelIndex * 60;
				cascadeDropY = -dropRows * SYMBOL_SIZE;
				// New symbols entering from above start transparent
				const isNewSymbol = symbolIndex <= dropRows;
				if (isNewSymbol) cascadeAlpha = 0;
				setTimeout(() => {
					const start = performance.now();
					const DURATION = 450;
					let raf: number;
					const animate = (now: number) => {
						const t = Math.min((now - start) / DURATION, 1);
						// Ease-out with subtle bounce at the end
						let ease: number;
						if (t < 0.7) {
							// Main drop: ease-out cubic
							const t1 = t / 0.7;
							ease = 1 - Math.pow(1 - t1, 3);
						} else {
							// Bounce settle: small overshoot and return
							const t2 = (t - 0.7) / 0.3;
							ease = 1 + Math.sin(t2 * Math.PI) * 0.04;
						}
						cascadeDropY = -dropRows * SYMBOL_SIZE * (1 - ease);
						// Fade in new symbols during first 40% of animation
						if (isNewSymbol) {
							cascadeAlpha = Math.min(t / 0.4, 1);
						}
						if (t < 1) {
							raf = requestAnimationFrame(animate);
						} else {
							cascadeDropY = 0;
							cascadeAlpha = 1;
						}
					};
					raf = requestAnimationFrame(animate);
				}, reelDelay);
			} else {
				cascadeDropY = 0;
				cascadeAlpha = 1;
			}
		},
	});
</script>

{#if isVisible && (introRevealed || introComplete)}
	{@const introS = introComplete ? 1 : introScale}
	{@const introA = introComplete ? 1 : introAlpha}
	{@const dScale = isDisappearing ? disappearScale : hasDisappeared ? 0 : 1}
	{@const dAlpha = isDisappearing ? disappearAlpha : hasDisappeared ? 0 : 1}
	{@const flipX = isCoinFlipping ? coinFlipScaleX : 1}
	{@const finalScaleX = winScale * introS * dScale * flipX}
	{@const finalScaleY = winScale * introS * dScale}
	<Container {x} y={y + idleOffsetY + winBounceY + cascadeDropY} scale={{ x: finalScaleX, y: finalScaleY }} rotation={winRotation} alpha={introA * dAlpha * cascadeAlpha * (isSpinning && isCoveredByOverlay ? 0 : 1)}>
		<!-- DEBUG: Tile border for sizing analysis -->
		{#if DEBUG_SHOW_TILE_BORDERS}
			<Graphics
				draw={(g) => {
					// Full tile boundary (SYMBOL_SIZE)
					g.rect(-SYMBOL_SIZE / 2, -SYMBOL_SIZE / 2, SYMBOL_SIZE, SYMBOL_SIZE);
					g.stroke({ width: 2, color: 0x00ff00, alpha: 0.8 });
					
					// Symbol box boundary (boxSize)
					g.rect(-halfBox, -halfBox, boxSize, boxSize);
					g.stroke({ width: 1, color: 0xff0000, alpha: 0.6 });
					
					// Center crosshair
					g.moveTo(-10, 0);
					g.lineTo(10, 0);
					g.moveTo(0, -10);
					g.lineTo(0, 10);
					g.stroke({ width: 1, color: 0xffff00, alpha: 0.8 });
				}}
			/>
		{/if}
		
		<!-- Intro glow flash (shows briefly when symbol pops in) -->
		{#if introGlow > 0 && !introComplete && !isCoveredByOverlay}
			<Graphics
				draw={(g) => {
					g.circle(0, 0, halfBox + 10);
					g.fill({ color: symbolData.glow, alpha: introGlow * 0.4 });
					g.circle(0, 0, halfBox + 25);
					g.fill({ color: symbolData.glow, alpha: introGlow * 0.15 });
				}}
			/>
		{/if}
		
		<!-- Disappear glow flash (burst of light when winning symbols pop out) -->
		{#if isDisappearing}
			<Graphics
				draw={(g) => {
					const glowR = halfBox + 20 * disappearScale;
					g.circle(0, 0, glowR);
					g.fill({ color: 0xffffff, alpha: disappearAlpha * 0.6 });
					g.circle(0, 0, glowR * 1.5);
					g.fill({ color: symbolData.glow, alpha: disappearAlpha * 0.3 });
				}}
			/>
		{/if}
		
		<!-- Land glow effect (shows briefly when symbols land) -->
		{#if landGlowAlpha > 0 && !isSpinning && !isCoveredByOverlay}
			<Graphics
				draw={(g) => {
					g.circle(0, 0, halfBox + 5);
					g.fill({ color: symbolData.glow, alpha: landGlowAlpha * 0.5 });
				}}
			/>
		{/if}
		
		<!-- Glow effect behind winning symbols — full glow for max win, subtle for partial/scatter -->
		{#if isWinning && !useBouncy}
			<Graphics
				draw={(g) => {
					const glowSize = halfBox + 15;
					const pulseAlpha = 0.5 + Math.sin(winPulseFrame * 0.15) * 0.2;
					g.circle(0, 0, glowSize * 1.4);
					g.fill({ color: symbolData.glow, alpha: pulseAlpha * 0.15 });
					g.circle(0, 0, glowSize * 1.1);
					g.fill({ color: symbolData.glow, alpha: pulseAlpha * 0.25 });
					g.circle(0, 0, glowSize * 0.8);
					g.fill({ color: symbolData.glow, alpha: pulseAlpha * 0.35 });
				}}
			/>
		{:else if isWinning && isPartialWin && !isScatterHit}
			<!-- Pulsing glow for partial win winning symbols (not during scatter) -->
			<Graphics
				draw={(g) => {
					const glowSize = halfBox + 8;
					const pulse = 0.35 + Math.sin(winPulseFrame * 0.18) * 0.2;
					g.circle(0, 0, glowSize * 1.2);
					g.fill({ color: symbolData.glow, alpha: pulse * 0.2 });
					g.circle(0, 0, glowSize * 0.8);
					g.fill({ color: symbolData.glow, alpha: pulse * 0.35 });
				}}
			/>
		{/if}
		
		<!-- Symbol: TexturePacker atlas (scatter + max-win) -->
		{#if sheetId}
			<SpriteSheetSymbol
				sheetJsonPath={SHEET_BY_ID[sheetId].sheetJsonPath}
				fps={SHEET_BY_ID[sheetId].fps}
				width={spriteW}
				height={spriteH}
				alpha={symbolAlpha}
				visible={true}
			/>
		{:else}
			<Sprite
				key={activeKey}
				anchor={{ x: 0.5, y: 0.5 }}
				width={spriteW}
				height={spriteH}
				alpha={symbolAlpha}
			/>
		{/if}
	</Container>
{/if}
