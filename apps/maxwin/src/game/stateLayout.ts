/**
 * MAX WIN - Layout Configuration
 */

import { createLayout } from 'utils-layout';

// ═══════════════════════════════════════════════════════════════════════════════
// ═══ SLOT_SCALE — Master size knob for the ENTIRE slot machine ═══════════════
// ═══════════════════════════════════════════════════════════════════════════════
//  1.0  = default size
//  0.9  = 90% (shrink slot — more padding around frame)
//  0.85 = 85% (noticeably smaller)
//  1.1  = 110% (bigger slot, fills more of the screen)
//  Maintains aspect ratio. Everything scales together: reels, frame, overlays.
const SLOT_SCALE = 1.0;
// ═══════════════════════════════════════════════════════════════════════════════

// Inversely scale the virtual coordinate space (bigger SLOT_SCALE → bigger visual)
const sz = (w: number, h: number) => ({ width: w / SLOT_SCALE, height: h / SLOT_SCALE });

export const { stateLayout, stateLayoutDerived } = createLayout({
	backgroundRatio: {
		normal: 2039 / 1000,
		portrait: 1242 / 2208,
	},
	mainSizesMap: {
		desktop: sz(1422, 800),
		tablet: sz(1000, 1000),
		landscape: sz(1600, 900),
		portrait: sz(800, 1422),
	},
});
