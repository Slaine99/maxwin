<script lang="ts">
	/**
	 * MAX WIN - Animation Effects Manager
	 * Handles: Screen shake, glitch transitions, crown cascade, streak meter, near-miss
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS, BOARD_SIZES, FRAME_PADDING, SYMBOL_SIZE } from '../game/constants';
	import { audioManager } from '../game/audioManager';

	const context = getContext();
	
	// Screen shake state
	let shakeX = $state(0);
	let shakeY = $state(0);
	let isShaking = $state(false);
	
	// Spin glow effect state
	let showSpinGlow = $state(false);
	let spinGlowAlpha = $state(0);
	let spinGlowFrame = $state(0);
	
	// Energy particles during spin
	let showSpinParticles = $state(false);
	let spinParticles = $state<{ x: number; y: number; vx: number; vy: number; size: number; alpha: number; color: number; life: number }[]>([]);
	
	// Crown cascade state (for MAX WIN) — golden sparkle rain
	let showCrownCascade = $state(false);
	let sparkles = $state<{ x: number; y: number; size: number; rotation: number; speed: number; alpha: number; color: number; wobble: number }[]>([]);
	
	// Miss streak meter state
	let missStreak = $state(0);
	let showStreakMeter = $state(true);
	const STREAK_THRESHOLD = 3; // When skull shows
	
	// Near-miss effect state
	let showNearMiss = $state(false);
	let nearMissText = $state('SO CLOSE!');
	let nearMissAlpha = $state(1);
	
	// ── Scatter Star Burst ────────────────────────────────────────────────────
	let showScatterStars = $state(false);
	let scatterStarRafId: number | null = null;
	type ScatterStar = {
		x: number; y: number;
		vx: number; vy: number;
		size: number; alpha: number;
		color: number; rotation: number;
		rotSpeed: number; life: number; maxLife: number;
		twinklePhase: number; twinkleSpeed: number;
	};
	let scatterStars = $state<ScatterStar[]>([]);
	
	// ── Ambient Background Particles ──────────────────────────────────────────
	let showAmbient = $state(false);
	let ambientRafId: number | null = null;
	type AmbientOrb = {
		x: number; y: number;
		vx: number; vy: number;
		size: number; alpha: number; baseAlpha: number;
		color: number; phase: number; phaseSpeed: number;
	};
	let ambientOrbs = $state<AmbientOrb[]>([]);	
	// ── Falling Stars — streaking across the pink background ───────────────────
	let showFallingStars = $state(false);
	let fallingStarRafId: number | null = null;
	type FallingStar = {
		x: number; y: number;
		vx: number; vy: number;
		length: number; size: number;
		alpha: number; maxAlpha: number;
		color: number; life: number; maxLife: number;
	};
	let fallingStars = $state<FallingStar[]>([]);
	
	// ── Scatter/MaxWin Glow Rings — expanding concentric rings ─────────────────
	let showGlowRings = $state(false);
	let glowRingRafId: number | null = null;
	type GlowRing = {
		x: number; y: number;
		radius: number; maxRadius: number;
		alpha: number; color: number;
		width: number; speed: number;
	};
	let glowRings = $state<GlowRing[]>([]);
	
	// ── Heart Burst — cute heart particles from center ─────────────────────────
	let showHeartBurst = $state(false);
	let heartBurstRafId: number | null = null;
	type HeartParticle = {
		x: number; y: number;
		vx: number; vy: number;
		size: number; alpha: number;
		color: number; rotation: number;
		rotSpeed: number; life: number; maxLife: number;
	};
	let heartParticles = $state<HeartParticle[]>([]);	
	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	
	// Near-miss detection - check for 2+ matching high symbols in first reels
	const checkNearMiss = (): boolean => {
		const board = context.stateGame.board;
		if (!board || board.length < 3) return false;
		
		// Check first 2-3 reels for matching high symbols
		const symbolCounts: Record<string, number> = {};
		
		for (let reelIdx = 0; reelIdx < 3; reelIdx++) {
			const reel = board[reelIdx];
			if (!reel?.reelState?.symbols) continue;
			
			for (let symIdx = 1; symIdx <= 4; symIdx++) { // Visible rows
				const sym = reel.reelState.symbols[symIdx];
				if (!sym?.rawSymbol?.name) continue;
				const name = sym.rawSymbol.name;
				// Only track high symbols
				if (name.startsWith('H') || name === 'W') {
					symbolCounts[name] = (symbolCounts[name] || 0) + 1;
				}
			}
		}
		
		// Near-miss if 3+ of same high symbol in first 3 reels
		return Object.values(symbolCounts).some(count => count >= 3);
	};
	
	// Trigger near-miss effect
	const triggerNearMiss = () => {
		const messages = ['SO CLOSE!', 'ALMOST!', 'JUST MISSED!', 'ONE MORE!'];
		nearMissText = messages[Math.floor(Math.random() * messages.length)];
		nearMissAlpha = 1;
		showNearMiss = true;
		audioManager.playSfx('button4');
		
		// Fade out
		let frame = 0;
		const fadeOut = () => {
			if (frame >= 20) {
				showNearMiss = false;
				return;
			}
			nearMissAlpha = 1 - (frame / 20);
			frame++;
			requestAnimationFrame(fadeOut);
		};
		
		setTimeout(fadeOut, 500); // Show for 0.5s then fade
	};
	
	// Generate energy particles around the board
	const generateSpinParticles = () => {
		const bx = boardLayout.x;
		const by = boardLayout.y;
		const hw = BOARD_SIZES.width / 2 + 30;
		const hh = BOARD_SIZES.height / 2 + 30;
		const particles: typeof spinParticles = [];
		const colors = [0x00d4ff, 0xff6ec7, 0xffdd00, 0x00ff88, 0xaa66ff];
		for (let i = 0; i < 8; i++) {
			// Spawn along the border of the board
			const side = Math.floor(Math.random() * 4);
			let px = bx, py = by;
			if (side === 0) { px = bx - hw + Math.random() * hw * 2; py = by - hh; }
			else if (side === 1) { px = bx - hw + Math.random() * hw * 2; py = by + hh; }
			else if (side === 2) { px = bx - hw; py = by - hh + Math.random() * hh * 2; }
			else { px = bx + hw; py = by - hh + Math.random() * hh * 2; }
			particles.push({
				x: px, y: py,
				vx: (Math.random() - 0.5) * 3,
				vy: (Math.random() - 0.5) * 3 - 1.5,
				size: 2 + Math.random() * 4,
				alpha: 0.8 + Math.random() * 0.2,
				color: colors[Math.floor(Math.random() * colors.length)],
				life: 30 + Math.floor(Math.random() * 30),
			});
		}
		return particles;
	};
	
	// Generate golden sparkles for celebration rain
	const generateSparkles = () => {
		const newSparkles: typeof sparkles = [];
		const colors = [0xffd700, 0xffaa00, 0xffee88, 0xffffff, 0xffcc33, 0xff6ec7];
		for (let i = 0; i < 15; i++) {
			newSparkles.push({
				x: Math.random() * canvasSizes.width,
				y: -50 - Math.random() * 400,
				size: 3 + Math.random() * 6,
				rotation: Math.random() * Math.PI * 2,
				speed: 2 + Math.random() * 4,
				alpha: 0.7 + Math.random() * 0.3,
				color: colors[Math.floor(Math.random() * colors.length)],
				wobble: Math.random() * Math.PI * 2,
			});
		}
		return newSparkles;
	};
	
	// Screen shake animation
	const triggerShake = (intensity: number = 1) => {
		if (isShaking) return;
		isShaking = true;
		let frame = 0;
		const maxFrames = 15;
		
		const shake = () => {
			if (frame >= maxFrames) {
				shakeX = 0;
				shakeY = 0;
				isShaking = false;
				return;
			}
			
			const decay = 1 - (frame / maxFrames);
			shakeX = (Math.random() - 0.5) * 10 * intensity * decay;
			shakeY = (Math.random() - 0.5) * 10 * intensity * decay;
			frame++;
			requestAnimationFrame(shake);
		};
		
		shake();
	};
	
	// Spin glow animation — pulsing border around the board during spin
	// Uses interval instead of RAF to reduce overhead
	let spinGlowIntervalId: ReturnType<typeof setInterval> | null = null;
	const triggerSpinGlow = () => {
		showSpinGlow = true;
		spinGlowFrame = 0;
		spinGlowAlpha = 0;
		if (spinGlowIntervalId) clearInterval(spinGlowIntervalId);
		spinGlowIntervalId = setInterval(() => {
			if (!showSpinGlow) { clearInterval(spinGlowIntervalId!); spinGlowIntervalId = null; return; }
			spinGlowFrame++;
			spinGlowAlpha = 0.25 + Math.sin(spinGlowFrame * 0.15) * 0.2;
		}, 67); // ~15fps is enough for a subtle glow
	};
	
	const stopSpinGlow = () => {
		showSpinGlow = false;
		spinGlowAlpha = 0;
		if (spinGlowIntervalId) { clearInterval(spinGlowIntervalId); spinGlowIntervalId = null; }
	};
	
	// Energy particles flying around the board edges
	const triggerSpinParticles = () => {
		showSpinParticles = true;
		spinParticles = generateSpinParticles();
		
		const animate = () => {
			if (!showSpinParticles) return;
			
			let anyAlive = false;
			for (const p of spinParticles) {
				p.life--;
				if (p.life <= 0) { p.alpha = 0; continue; }
				anyAlive = true;
				p.x += p.vx;
				p.y += p.vy;
				p.alpha = Math.min(p.alpha, p.life / 15);
			}
			// Trigger reactivity
			spinParticles = spinParticles;
			
			if (!anyAlive) {
				// Respawn if still spinning
				if (showSpinGlow) {
					spinParticles = generateSpinParticles();
				} else {
					showSpinParticles = false;
					return;
				}
			}
			requestAnimationFrame(animate);
		};
		animate();
	};
	
	// Golden sparkle cascade animation
	const triggerCrownCascade = () => {
		showCrownCascade = true;
		sparkles = generateSparkles();
		audioManager.playSfx('cardSound');
		
		const animate = () => {
			if (!showCrownCascade) return;
			
			let allGone = true;
			const maxY = canvasSizes.height + 100;
			for (const s of sparkles) {
				s.y += s.speed;
				s.rotation += 0.08;
				s.x += Math.sin(s.y * 0.02 + s.wobble) * 1.5;
				s.alpha *= 0.998;
				if (s.y < maxY) allGone = false;
			}
			sparkles = sparkles;
			
			if (allGone) {
				showCrownCascade = false;
			} else {
				requestAnimationFrame(animate);
			}
		};
		
		animate();
	};
	
	// ── Scatter Star Burst — stars erupt from frame edges ──────────────────────
	// Frame dimensions matching FrameBorder.svelte
	const BORDER_SCALE = 1.03;
	const frameBaseW = BOARD_SIZES.width + FRAME_PADDING * 2;
	const frameBaseH = frameBaseW / (4764 / 3596);
	const frameBorderW = frameBaseW * BORDER_SCALE;
	const frameBorderH = frameBaseH * BORDER_SCALE;
	
	const generateScatterStars = (bx: number, by: number): ScatterStar[] => {
		const stars: ScatterStar[] = [];
		const hw = frameBorderW / 2;
		const hh = frameBorderH / 2;
		const STAR_COLORS = [
			0xffd700, 0xffee88, 0xffaa00, 0xffffff, 0x7ab4ff,
			0xff6eb4, 0xaa66ff, 0x00d4ff,
		];
		const TOTAL = 60;
		
		for (let i = 0; i < TOTAL; i++) {
			// Spawn along frame edges
			const side = Math.floor(Math.random() * 4);
			let px = bx, py = by;
			const edgeT = Math.random(); // 0..1 along that edge
			
			if (side === 0) { // top edge
				px = bx - hw + edgeT * hw * 2;
				py = by - hh;
			} else if (side === 1) { // bottom edge
				px = bx - hw + edgeT * hw * 2;
				py = by + hh;
			} else if (side === 2) { // left edge
				px = bx - hw;
				py = by - hh + edgeT * hh * 2;
			} else { // right edge
				px = bx + hw;
				py = by - hh + edgeT * hh * 2;
			}
			
			// Velocity: burst outward from center, plus some random spread
			const dx = px - bx;
			const dy = py - by;
			const dist = Math.sqrt(dx * dx + dy * dy) || 1;
			const speed = 3 + Math.random() * 6;
			const spreadAngle = (Math.random() - 0.5) * 0.8;
			const angle = Math.atan2(dy, dx) + spreadAngle;
			
			const maxLife = 50 + Math.floor(Math.random() * 70);
			stars.push({
				x: px,
				y: py,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed - 1.5, // slight upward bias
				size: 2 + Math.random() * 5,
				alpha: 0.9 + Math.random() * 0.1,
				color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
				rotation: Math.random() * Math.PI * 2,
				rotSpeed: (Math.random() - 0.5) * 0.2,
				life: maxLife,
				maxLife,
				twinklePhase: Math.random() * Math.PI * 2,
				twinkleSpeed: 0.15 + Math.random() * 0.15,
			});
		}
		return stars;
	};
	
	const triggerScatterStars = () => {
		if (scatterStarRafId) { cancelAnimationFrame(scatterStarRafId); scatterStarRafId = null; }
		const bx = boardLayout.x;
		const by = boardLayout.y;
		showScatterStars = true;
		scatterStars = generateScatterStars(bx, by);
		
		const animate = () => {
			let anyAlive = false;
			for (const s of scatterStars) {
				s.life--;
				if (s.life <= 0) { s.alpha = 0; continue; }
				anyAlive = true;
				
				// Decelerate gently
				s.vx *= 0.985;
				s.vy *= 0.985;
				s.vy += 0.03; // light gravity
				s.x += s.vx;
				s.y += s.vy;
				s.rotation += s.rotSpeed;
				
				// Twinkle: pulsing brightness
				s.twinklePhase += s.twinkleSpeed;
				const twinkle = 0.6 + Math.sin(s.twinklePhase) * 0.4;
				
				// Fade out in last 30% of life
				const lifeRatio = s.life / s.maxLife;
				s.alpha = lifeRatio < 0.3 ? (lifeRatio / 0.3) * twinkle : twinkle;
			}
			scatterStars = scatterStars; // trigger reactivity
			
			if (anyAlive) {
				scatterStarRafId = requestAnimationFrame(animate);
			} else {
				showScatterStars = false;
				scatterStarRafId = null;
			}
		};
		scatterStarRafId = requestAnimationFrame(animate);
	};
	
	const stopScatterStars = () => {
		showScatterStars = false;
		if (scatterStarRafId) { cancelAnimationFrame(scatterStarRafId); scatterStarRafId = null; }
		scatterStars = [];
	};
	
	// ── Ambient Background Particles — slow drifting sparkles ──────────────────
	const initAmbientOrbs = () => {
		const orbs: AmbientOrb[] = [];
		const cw = canvasSizes.width;
		const ch = canvasSizes.height;
		const ORB_COLORS = [
			0x7ab4ff, 0xff6eb4, 0xaa66ff, 0xffd700,
			0x00d4ff, 0xff9ee0, 0xffffff,
		];
		const COUNT = 25;
		
		for (let i = 0; i < COUNT; i++) {
			const baseAlpha = 0.08 + Math.random() * 0.18;
			orbs.push({
				x: Math.random() * cw,
				y: Math.random() * ch,
				vx: (Math.random() - 0.5) * 0.3,
				vy: -0.15 - Math.random() * 0.35, // drift upward
				size: 3 + Math.random() * 8,
				alpha: baseAlpha,
				baseAlpha,
				color: ORB_COLORS[Math.floor(Math.random() * ORB_COLORS.length)],
				phase: Math.random() * Math.PI * 2,
				phaseSpeed: 0.01 + Math.random() * 0.02,
			});
		}
		return orbs;
	};
	
	const startAmbient = () => {
		if (showAmbient) return;
		showAmbient = true;
		ambientOrbs = initAmbientOrbs();
		
		const animate = () => {
			if (!showAmbient) return;
			const cw = canvasSizes.width;
			const ch = canvasSizes.height;
			
			for (const o of ambientOrbs) {
				o.phase += o.phaseSpeed;
				o.x += o.vx + Math.sin(o.phase) * 0.3;
				o.y += o.vy;
				
				// Pulsing alpha (gentle breathe)
				o.alpha = o.baseAlpha * (0.5 + Math.sin(o.phase * 1.3) * 0.5);
				
				// Wrap around when off-screen
				if (o.y < -20) { o.y = ch + 10; o.x = Math.random() * cw; }
				if (o.x < -20) o.x = cw + 10;
				if (o.x > cw + 20) o.x = -10;
			}
			ambientOrbs = ambientOrbs; // trigger reactivity
			ambientRafId = requestAnimationFrame(animate);
		};
		ambientRafId = requestAnimationFrame(animate);
	};
	
	// ── Falling Stars — continuous shooting stars across the screen ────────────
	const STAR_COLORS = [
		0xffffff, 0xffd6e8, 0xffe4f0, 0xffc8dd,
		0xffeef5, 0xffb3d9, 0xe8c4ff, 0xfff0f5,
	];
	const MAX_FALLING_STARS = 12;
	
	const spawnFallingStar = (): FallingStar => {
		const cw = canvasSizes.width;
		const ch = canvasSizes.height;
		// Start from top/right area, fall toward bottom/left
		const fromRight = Math.random() > 0.4;
		const x = fromRight ? cw * (0.3 + Math.random() * 0.7) : Math.random() * cw * 0.6;
		const y = -10 - Math.random() * ch * 0.2;
		const angle = Math.PI * (0.55 + Math.random() * 0.25); // ~100-145 degrees
		const speed = 1.5 + Math.random() * 2.5;
		const maxAlpha = 0.15 + Math.random() * 0.35;
		return {
			x, y,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed,
			length: 20 + Math.random() * 40,
			size: 1 + Math.random() * 2.5,
			alpha: 0, maxAlpha,
			color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
			life: 0,
			maxLife: 120 + Math.random() * 180, // frames
		};
	};
	
	const startFallingStars = () => {
		if (showFallingStars) return;
		showFallingStars = true;
		fallingStars = [];
		// Seed a few initial stars
		for (let i = 0; i < 5; i++) {
			const s = spawnFallingStar();
			s.life = Math.random() * s.maxLife * 0.5; // partially into life
			s.y += s.vy * s.life;
			s.x += s.vx * s.life;
			fallingStars.push(s);
		}
		
		const animate = () => {
			if (!showFallingStars) return;
			const cw = canvasSizes.width;
			const ch = canvasSizes.height;
			
			for (const s of fallingStars) {
				s.life++;
				s.x += s.vx;
				s.y += s.vy;
				
				// Fade in/out based on life
				const lifeRatio = s.life / s.maxLife;
				if (lifeRatio < 0.15) {
					s.alpha = s.maxAlpha * (lifeRatio / 0.15);
				} else if (lifeRatio > 0.7) {
					s.alpha = s.maxAlpha * (1 - (lifeRatio - 0.7) / 0.3);
				} else {
					s.alpha = s.maxAlpha;
				}
			}
			
			// Remove dead stars, spawn new ones
			fallingStars = fallingStars.filter(s => s.life < s.maxLife && s.y < ch + 50);
			
			// Randomly spawn new stars
			if (fallingStars.length < MAX_FALLING_STARS && Math.random() < 0.06) {
				fallingStars.push(spawnFallingStar());
			}
			
			fallingStars = fallingStars; // trigger reactivity
			fallingStarRafId = requestAnimationFrame(animate);
		};
		fallingStarRafId = requestAnimationFrame(animate);
	};
	
	// ── Glow Rings — concentric expanding rings from board center ──────────────
	const RING_COLORS = [0xff6eb4, 0xffd700, 0xff9ee0, 0xaa66ff, 0x00d4ff, 0xffffff];
	
	const triggerGlowRings = (positions?: { reel: number; row: number }[]) => {
		if (glowRingRafId) { cancelAnimationFrame(glowRingRafId); glowRingRafId = null; }
		showGlowRings = true;
		const bx = boardLayout.x;
		const by = boardLayout.y;
		const rings: GlowRing[] = [];
		const maxR = Math.max(canvasSizes.width, canvasSizes.height) * 0.6;
		
		// Determine center points: scatter positions if provided, else board center
		const centers: { x: number; y: number }[] = [];
		if (positions && positions.length > 0) {
			for (const pos of positions) {
				centers.push({
					x: bx - BOARD_SIZES.width / 2 + pos.reel * SYMBOL_SIZE + SYMBOL_SIZE / 2,
					y: by - BOARD_SIZES.height / 2 + (pos.row - 1) * SYMBOL_SIZE + SYMBOL_SIZE / 2,
				});
			}
		} else {
			centers.push({ x: bx, y: by });
		}
		
		// Generate rings for each center
		for (const center of centers) {
			const ringCount = Math.min(3, Math.max(2, 5 - centers.length)); // fewer rings per point when many scatters
			for (let i = 0; i < ringCount; i++) {
				rings.push({
					x: center.x, y: center.y,
					radius: -i * 25,
					maxRadius: maxR,
					alpha: 0.6 - i * 0.1,
					color: RING_COLORS[i % RING_COLORS.length],
					width: 3 - i * 0.3,
					speed: 4 + Math.random() * 2,
				});
			}
		}
		glowRings = rings;
		
		const animate = () => {
			let anyAlive = false;
			for (const r of glowRings) {
				r.radius += r.speed;
				if (r.radius < 0) { anyAlive = true; continue; }
				if (r.radius > r.maxRadius) { r.alpha = 0; continue; }
				anyAlive = true;
				const progress = r.radius / r.maxRadius;
				r.alpha = (1 - progress) * 0.5;
			}
			glowRings = glowRings;
			if (anyAlive) {
				glowRingRafId = requestAnimationFrame(animate);
			} else {
				showGlowRings = false;
				glowRingRafId = null;
			}
		};
		glowRingRafId = requestAnimationFrame(animate);
	};
	
	// ── Heart Burst — cute heart particles erupting from center ────────────────
	const HEART_COLORS = [0xff6eb4, 0xff9ee0, 0xffc8dd, 0xffd6e8, 0xff85c8, 0xffaacc];
	
	const triggerHeartBurst = () => {
		if (heartBurstRafId) { cancelAnimationFrame(heartBurstRafId); heartBurstRafId = null; }
		showHeartBurst = true;
		const bx = boardLayout.x;
		const by = boardLayout.y;
		const hearts: HeartParticle[] = [];
		
		for (let i = 0; i < 30; i++) {
			const angle = (Math.PI * 2 * i) / 30 + (Math.random() - 0.5) * 0.5;
			const speed = 2 + Math.random() * 5;
			const ml = 60 + Math.floor(Math.random() * 60);
			hearts.push({
				x: bx, y: by,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed - 2,
				size: 4 + Math.random() * 8,
				alpha: 0.9,
				color: HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)],
				rotation: (Math.random() - 0.5) * 0.5,
				rotSpeed: (Math.random() - 0.5) * 0.1,
				life: ml, maxLife: ml,
			});
		}
		heartParticles = hearts;
		
		const animate = () => {
			let anyAlive = false;
			for (const h of heartParticles) {
				h.life--;
				if (h.life <= 0) { h.alpha = 0; continue; }
				anyAlive = true;
				h.vx *= 0.98;
				h.vy *= 0.98;
				h.vy += 0.04; // gentle gravity
				h.x += h.vx;
				h.y += h.vy;
				h.rotation += h.rotSpeed;
				const ratio = h.life / h.maxLife;
				h.alpha = ratio < 0.3 ? ratio / 0.3 : 0.9;
			}
			heartParticles = heartParticles;
			if (anyAlive) {
				heartBurstRafId = requestAnimationFrame(animate);
			} else {
				showHeartBurst = false;
				heartBurstRafId = null;
			}
		};
		heartBurstRafId = requestAnimationFrame(animate);
	};
	
	// Listen for events
	context.eventEmitter.subscribeOnMount({
		spinStart: () => {
			// Start glow + energy particles during spin
			triggerSpinGlow();
			triggerSpinParticles();
		},
		spinEnd: () => {
			// Stop spin effects
			stopSpinGlow();
			
			// Check game state
			const systemState = context.stateGameDerived.systemState();
			const isMaxWin = systemState === 'maxwin';
			
			if (isMaxWin) {
				// Reset streak on win
				missStreak = 0;
				// Trigger win effects
				triggerShake(2);
				triggerCrownCascade();
			} else {
				// Track misses
				missStreak++;
				// Small shake on loss
				if (missStreak >= 2) {
					triggerShake(0.5);
				}
				// Check for near-miss
				if (checkNearMiss()) {
					triggerNearMiss();
					triggerShake(0.8);
				}
			}
		},
		maxWinTriggered: () => {
			triggerShake(3);
			triggerCrownCascade();
			triggerGlowRings();
			triggerHeartBurst();
		},
		// ── Scatter star burst from frame edges ───────────────────────────
		scatterHitStart: ({ positions }: { positions?: { reel: number; row: number }[] }) => {
			triggerScatterStars();
			triggerGlowRings(positions);
			triggerHeartBurst();
			triggerShake(1.2);
		},
		freeSpinOutroShow: () => {
			stopScatterStars();
		},
	});
	
	// ── Start ambient background particles once layout is ready ───────────
	$effect(() => {
		if (canvasSizes.width > 0 && canvasSizes.height > 0) {
			startAmbient();
			startFallingStars();
		}
	});
</script>

<!-- Spin glow border removed -->

<!-- Energy Particles — sparkles flying along the board edges during spin -->
{#if showSpinParticles}
	<Container zIndex={9}>
		<Graphics
			draw={(g) => {
				for (const p of spinParticles) {
					if (p.alpha <= 0) continue;
					g.circle(p.x, p.y, p.size);
					g.fill({ color: p.color, alpha: p.alpha });
					// Soft glow halo
					g.circle(p.x, p.y, p.size * 2.5);
					g.fill({ color: p.color, alpha: p.alpha * 0.15 });
				}
			}}
		/>
	</Container>
{/if}

<!-- Golden Sparkle Rain (MAX WIN celebration) -->
{#if showCrownCascade}
	<Container zIndex={350}>
		<Graphics
			draw={(g) => {
				for (const s of sparkles) {
					if (s.alpha <= 0) continue;
					// Diamond-shaped sparkle
					g.star(s.x, s.y, 4, s.size, s.size * 0.35, s.rotation);
					g.fill({ color: s.color, alpha: s.alpha });
					// Soft glow halo
					g.circle(s.x, s.y, s.size * 2);
					g.fill({ color: s.color, alpha: s.alpha * 0.1 });
				}
			}}
		/>
	</Container>
{/if}

<!-- Cold streak meter removed -->

<!-- Near-Miss Flash Effect — disabled (was causing visual artifacts) -->

<!-- ── Scatter Star Burst — magical stars erupting from frame edges ── -->
{#if showScatterStars}
	<Container zIndex={195}>
		<Graphics
			draw={(g) => {
				for (const s of scatterStars) {
					if (s.alpha <= 0.01) continue;
					// 4-point star sparkle
					g.star(s.x, s.y, 4, s.size, s.size * 0.3, s.rotation);
					g.fill({ color: s.color, alpha: s.alpha });
					// Inner bright core
					g.circle(s.x, s.y, s.size * 0.4);
					g.fill({ color: 0xffffff, alpha: s.alpha * 0.7 });
					// Outer glow halo
					g.circle(s.x, s.y, s.size * 3);
					g.fill({ color: s.color, alpha: s.alpha * 0.08 });
				}
			}}
		/>
	</Container>
{/if}

<!-- ── Ambient Background Particles — subtle drifting sparkles ── -->
{#if showAmbient}
	<Container zIndex={-8}>
		<Graphics
			draw={(g) => {
				for (const o of ambientOrbs) {
					if (o.alpha <= 0.005) continue;
					// Soft glowing orb
					g.circle(o.x, o.y, o.size);
					g.fill({ color: o.color, alpha: o.alpha * 0.6 });
					// Larger diffuse glow
					g.circle(o.x, o.y, o.size * 2.5);
					g.fill({ color: o.color, alpha: o.alpha * 0.15 });
					// Tiny bright center point
					g.circle(o.x, o.y, o.size * 0.3);
					g.fill({ color: 0xffffff, alpha: o.alpha * 0.8 });
				}
			}}
		/>
	</Container>
{/if}

<!-- ── Falling Stars — streaking across the pink background ── -->
{#if showFallingStars}
	<Container zIndex={-7}>
		<Graphics
			draw={(g) => {
				for (const s of fallingStars) {
					if (s.alpha <= 0.01) continue;
					const speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1;
					const tailX = s.x - (s.vx / speed) * s.length;
					const tailY = s.y - (s.vy / speed) * s.length;
					g.moveTo(tailX, tailY);
					g.lineTo(s.x, s.y);
					g.stroke({ width: s.size * 0.5, color: s.color, alpha: s.alpha * 0.3 });
					g.moveTo(s.x - (s.vx / speed) * s.length * 0.4, s.y - (s.vy / speed) * s.length * 0.4);
					g.lineTo(s.x, s.y);
					g.stroke({ width: s.size, color: s.color, alpha: s.alpha * 0.6 });
					g.circle(s.x, s.y, s.size * 1.2);
					g.fill({ color: 0xffffff, alpha: s.alpha * 0.9 });
					g.circle(s.x, s.y, s.size * 2.5);
					g.fill({ color: s.color, alpha: s.alpha * 0.2 });
				}
			}}
		/>
	</Container>
{/if}

<!-- ── Glow Rings — expanding concentric rings on scatter/maxwin ── -->
{#if showGlowRings}
	<Container zIndex={180}>
		<Graphics
			draw={(g) => {
				for (const r of glowRings) {
					if (r.alpha <= 0.01 || r.radius <= 0) continue;
					g.circle(r.x, r.y, r.radius);
					g.stroke({ width: r.width, color: r.color, alpha: r.alpha });
					// Soft outer glow
					g.circle(r.x, r.y, r.radius);
					g.stroke({ width: r.width * 4, color: r.color, alpha: r.alpha * 0.15 });
				}
			}}
		/>
	</Container>
{/if}

<!-- ── Heart Burst — cute hearts erupting from center ── -->
{#if showHeartBurst}
	<Container zIndex={196}>
		<Graphics
			draw={(g) => {
				for (const h of heartParticles) {
					if (h.alpha <= 0.01) continue;
					// Draw a simple heart shape using circles + triangle
					const s = h.size;
					const hx = h.x;
					const hy = h.y;
					// Two circles for the top bumps
					g.circle(hx - s * 0.3, hy - s * 0.15, s * 0.4);
					g.fill({ color: h.color, alpha: h.alpha });
					g.circle(hx + s * 0.3, hy - s * 0.15, s * 0.4);
					g.fill({ color: h.color, alpha: h.alpha });
					// Triangle for the bottom point
					g.moveTo(hx - s * 0.65, hy);
					g.lineTo(hx + s * 0.65, hy);
					g.lineTo(hx, hy + s * 0.7);
					g.closePath();
					g.fill({ color: h.color, alpha: h.alpha });
					// Bright center
					g.circle(hx, hy, s * 0.15);
					g.fill({ color: 0xffffff, alpha: h.alpha * 0.5 });
				}
			}}
		/>
	</Container>
{/if}
