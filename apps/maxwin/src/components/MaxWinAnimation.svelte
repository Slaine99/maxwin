<script lang="ts">
	/**
	 * MAX WIN - Max Win Animation Component
	 * Golden light burst, expanding rings, shimmer particles
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';
	import { audioManager } from '../game/audioManager';

	const context = getContext();
	
	let visible = $state(false);
	let animationPhase = $state<'burst' | 'rings' | 'shimmer' | 'text'>('burst');
	let frame = $state(0);
	let animating = $state(false);
	
	// Golden shimmer particles
	let particles = $state<{ x: number; y: number; vx: number; vy: number; size: number; alpha: number; color: number }[]>([]);
	// Expanding rings
	let rings = $state<{ radius: number; alpha: number; width: number; color: number }[]>([]);
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	
	// Position on the LEFT side, above/in front of the MAX WIN text
	const designW = 1366;
	const designH = 768;
	let scale = $derived(Math.min(canvasSizes.width / designW, canvasSizes.height / designH));
	const s = (px: number) => px * (Math.min(canvasSizes.width / designW, canvasSizes.height / designH));
	
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	let ml = $derived(layout);
	let pivotX = $derived(ml.width * 0.5);
	let pivotY = $derived(ml.height * 0.5);
	let boardCanvasX = $derived(ml.x + (boardLayout.x - pivotX) * ml.scale);
	let boardCanvasY = $derived(ml.y + (boardLayout.y - pivotY) * ml.scale);
	let boardCanvasW = $derived(boardLayout.width * ml.scale);
	
	// Left side of the board
	let cx = $derived(boardCanvasX - boardCanvasW / 2 - s(230));
	let cy = $derived(boardCanvasY - s(10));
	
	const generateParticles = () => {
		const pts: typeof particles = [];
		const colors = [0xffd700, 0xffaa00, 0xffee88, 0xffffff, 0xffcc33];
		for (let i = 0; i < 60; i++) {
			const angle = Math.random() * Math.PI * 2;
			const speed = 2 + Math.random() * 6;
			pts.push({
				x: 0, y: 0,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed,
				size: 2 + Math.random() * 5,
				alpha: 1,
				color: colors[Math.floor(Math.random() * colors.length)],
			});
		}
		return pts;
	};
	
	const startAnimation = () => {
		animating = true;
		frame = 0;
		const tick = () => {
			if (!animating) return;
			frame++;
			
			// Update particles
			particles = particles.map(p => ({
				...p,
				x: p.x + p.vx,
				y: p.y + p.vy,
				vy: p.vy + 0.05, // slight gravity
				alpha: Math.max(0, p.alpha - 0.008),
				size: p.size * 0.997,
			}));
			
			// Update rings
			rings = rings.map(r => ({
				...r,
				radius: r.radius + 3,
				alpha: Math.max(0, r.alpha - 0.012),
			}));
			
			requestAnimationFrame(tick);
		};
		tick();
	};
	
	// Subscribe to max win animation events
	context.eventEmitter.subscribeOnMount({
		spinStart: () => {
			// Force-stop animation if a new spin starts
			animating = false;
			visible = false;
			particles = [];
			rings = [];
		},
		maxWinAnimation: async () => {
			visible = true;
			animationPhase = 'burst';
			audioManager.playSfx('button3');
			
			// Phase 1: Light burst + rings (0.5s)
			rings = [
				{ radius: 10, alpha: 0.9, width: 6, color: 0xffd700 },
				{ radius: 5, alpha: 0.7, width: 4, color: 0xffaa00 },
			];
			particles = generateParticles();
			startAnimation();
			
			await new Promise(resolve => setTimeout(resolve, 500));
			animationPhase = 'rings';
			// Add more rings
			rings = [...rings,
				{ radius: 10, alpha: 0.8, width: 5, color: 0xffee88 },
				{ radius: 15, alpha: 0.6, width: 3, color: 0xffffff },
			];
			
			await new Promise(resolve => setTimeout(resolve, 500));
			animationPhase = 'shimmer';
			audioManager.playSfx('cardSound');
			// Fresh burst of particles
			particles = [...particles, ...generateParticles()];
			
			await new Promise(resolve => setTimeout(resolve, 500));
			animationPhase = 'text';
			
			// Phase 4: MAX WIN text (hold for 3s)
			await new Promise(resolve => setTimeout(resolve, 3000));
			animating = false;
			visible = false;
		},
	});
</script>

{#if visible}
	<Container
		x={cx}
		y={cy}
		zIndex={20}
	>
		<!-- Expanding golden rings -->
		<Graphics
			draw={(g) => {
				for (const ring of rings) {
					if (ring.alpha <= 0) continue;
					g.circle(0, 0, ring.radius);
					g.stroke({ width: ring.width, color: ring.color, alpha: ring.alpha });
				}
			}}
		/>
		
		<!-- Shimmer particles -->
		<Graphics
			draw={(g) => {
				for (const p of particles) {
					if (p.alpha <= 0) continue;
					// Diamond-shaped sparkle
					g.star(p.x, p.y, 4, p.size, p.size * 0.4, 0);
					g.fill({ color: p.color, alpha: p.alpha });
					// Soft halo
					g.circle(p.x, p.y, p.size * 2);
					g.fill({ color: p.color, alpha: p.alpha * 0.1 });
				}
			}}
		/>
		
		<!-- MAX WIN Text -->
		{#if animationPhase === 'text'}
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				text="MAX WIN"
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 6,
					fontWeight: '900',
					fill: COLORS.maxWin,
					letterSpacing: 12,
					dropShadow: true,
					dropShadowColor: COLORS.maxWin,
					dropShadowBlur: 30,
					dropShadowAlpha: 1,
					stroke: 0xffffff,
					strokeThickness: 4,
				}}
			/>
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={80}
				text="ACHIEVED"
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 2.5,
					fontWeight: '700',
					fill: 0xffffff,
					letterSpacing: 8,
					dropShadow: true,
					dropShadowColor: COLORS.maxWin,
					dropShadowBlur: 15,
					dropShadowAlpha: 0.8,
				}}
			/>
		{/if}
	</Container>
{/if}
