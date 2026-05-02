<script lang="ts">
	/**
	 * WinLines — Declarative pixi-svelte Graphics overlay for payline visualization.
	 * Uses pixi-svelte's <Graphics draw={...}> pattern (proven to work in AnimationEffects, etc.)
	 * with reactive $state to trigger redraws when win events fire.
	 */
	import { onMount } from 'svelte';
	import { Container, Graphics } from 'pixi-svelte';
	import { getContextParent } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';

	const parentContext = getContextParent();
	const context = getContext();

	type WinLineEntry = {
		lineIndex: number;
		matchCount: number;
		symbol: string;
		positions: { reel: number; row: number }[];
	};

	// Reactive state — triggers pixi-svelte Graphics $effect redraw
	let currentLines = $state<WinLineEntry[]>([]);
	let boardLayout = $derived(context.stateGameDerived.boardLayout());

	// Ensure parent sorts children by zIndex
	onMount(() => {
		parentContext.parent.sortableChildren = true;
	});

	context.eventEmitter.subscribeOnMount({
		winLineShow: (data: any) => {
			currentLines = [...currentLines, {
				lineIndex: data.lineIndex ?? -1,
				matchCount: data.matchCount ?? 0,
				symbol: data.symbol ?? '',
				positions: data.positions ?? [],
			}];
		},
		winLineClear: () => {
			currentLines = [];
		},
		winHighlightClear: () => { currentLines = []; },
		spinStart: () => { currentLines = []; },
	});

	// ═══════════════════════════════════════════════════════════════════════
	// Fallback geometry — first four rows match math active lines (0–3). Unused zigzag defs trimmed.
	const PAYLINES: number[][] = [
		[0, 0, 0, 0, 0],
		[1, 1, 1, 1, 1],
		[2, 2, 2, 2, 2],
		[3, 3, 3, 3, 3],
	];

	const PAYLINE_COLORS: number[] = [
		0xff1744, 0x2979ff, 0x00e676, 0xffd600,
	];

	/**
	 * Convert grid coordinates to pixel positions.
	 * Row 0-3 = visible rows (matching PAYLINES 0-based indexing).
	 * Server: row 1-4 = padded board rows for visible; or 0-3 = visible only — normalize to 0-3.
	 */
	function toVisibleRow0(row: number): number {
		if (row >= 1 && row <= 4) return row - 1;
		if (row >= 0 && row <= 3) return row;
		return Math.max(0, Math.min(3, row));
	}

	function gridToPixel(reel: number, row: number): { x: number; y: number } {
		const r = toVisibleRow0(row);
		return {
			x: reel * SYMBOL_SIZE + SYMBOL_SIZE / 2,
			y: r * SYMBOL_SIZE + SYMBOL_SIZE / 2,
		};
	}

	/** One entry per reel (left-to-right wins); duplicates break segment counts vs matchCount. */
	function dedupePositionsByReel(positions: { reel: number; row: number }[]): { reel: number; row: number }[] {
		const sorted = [...positions].sort((a, b) => a.reel - b.reel || a.row - b.row);
		const seen = new Set<number>();
		const out: { reel: number; row: number }[] = [];
		for (const p of sorted) {
			if (seen.has(p.reel)) continue;
			seen.add(p.reel);
			out.push(p);
		}
		return out;
	}

	function drawPath(g: import('pixi.js').Graphics, pts: { x: number; y: number }[]) {
		g.moveTo(pts[0].x, pts[0].y);
		for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
	}

	function drawWinLines(g: import('pixi.js').Graphics) {
		if (!currentLines.length) return;

		for (const line of currentLines) {
			const count = Math.min(Math.max(line.matchCount, 0), 5);
			if (count < 2) continue;

			const colorIdx = line.lineIndex >= 0 ? line.lineIndex : 0;
			const color = PAYLINE_COLORS[colorIdx % PAYLINE_COLORS.length];

			const deduped = dedupePositionsByReel(line.positions);
			// Always prefer exact book cells — never substitute PAYLINE geometry when we have ≥2
			// server coords (fallback drew through symbols that did not participate in the win).
			let winPts: { x: number; y: number }[];
			let usedPaylineFallback = false;
			if (deduped.length >= 2) {
				const n = Math.min(count, deduped.length, 5);
				winPts = deduped.slice(0, n).map((p) => gridToPixel(p.reel, p.row));
			} else if (line.lineIndex >= 0 && line.lineIndex < PAYLINES.length) {
				usedPaylineFallback = true;
				const payline = PAYLINES[line.lineIndex];
				winPts = [];
				for (let r = 0; r < count; r++) winPts.push(gridToPixel(r, payline[r]));
			} else {
				continue;
			}

			// Faded tail only when the path itself came from PAYLINE template (not book coords).
			if (
				usedPaylineFallback &&
				line.lineIndex >= 0 &&
				line.lineIndex < PAYLINES.length &&
				winPts.length < 5
			) {
				const payline = PAYLINES[line.lineIndex];
				const last = winPts[winPts.length - 1];
				g.moveTo(last.x, last.y);
				for (let r = winPts.length; r < 5; r++) {
					const pt = gridToPixel(r, payline[r]);
					g.lineTo(pt.x, pt.y);
				}
				g.stroke({ width: 2, color, alpha: 0.18 });
			}

			// Layer 1: wide outer glow
			drawPath(g, winPts);
			g.stroke({ width: 24, color, alpha: 0.35 });

			// Layer 2: mid glow
			drawPath(g, winPts);
			g.stroke({ width: 12, color, alpha: 0.7 });

			// Layer 3: bright white core
			drawPath(g, winPts);
			g.stroke({ width: 5, color: 0xffffff, alpha: 0.95 });

			// Glowing node circles at each winning position
			for (const pt of winPts) {
				g.circle(pt.x, pt.y, 14);
				g.fill({ color, alpha: 0.6 });
				g.circle(pt.x, pt.y, 7);
				g.fill({ color: 0xffffff, alpha: 0.95 });
			}
		}
	}
</script>

<Container
	x={boardLayout.x - boardLayout.width / 2}
	y={boardLayout.y - boardLayout.height / 2}
	zIndex={189}
>
	<Graphics draw={drawWinLines} />
</Container>
