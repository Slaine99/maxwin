/**
 * Reference layouts (QA):
 *   Popout S 400×225 | Popout L 800×450
 *   Mobile S 320×568 | Mobile M 375×667 | Mobile L 425×812
 *
 * Used to scale/position the character + star (and nudge mobile MAX text) for small viewports.
 *
 * Layout split (see `usePhoneHudLayout` vs portrait-only stack):
 *   - **Phone HUD** — full-width bar + `barW` fraction columns; used in portrait and on phone landscape
 *   - **Top stack** (MAX / WIN / star) — portrait only; landscape keeps desktop-style positions
 */

export type ViewportTier =
	| 'mobileS'
	| 'mobileM'
	| 'mobileL'
	| 'popoutS'
	| 'popoutL'
	| 'popout'
	| 'laptop'
	| 'desktop';

/**
 * Classify canvas so character/star can match the reference breakpoints above.
 */
export function getViewportTier(vw: number, vh: number): ViewportTier {
	const portrait = vh > vw;
	if (portrait) {
		if (vw <= 340) return 'mobileS';
		if (vw <= 400) return 'mobileM';
		if (vw <= 480) return 'mobileL';
		return 'mobileL';
	}
	// landscape / popout
	if (vh <= 280 && vw <= 520) return 'popoutS';
	if (vh <= 500 && vw <= 920) return 'popoutL';
	if (vw < 1024) return 'popout';
	if (vw < 1200) return 'laptop';
	return 'desktop';
}

/**
 * Use compact bottom HUD (6:1-style bar, `getHudXPositions` mobile branch) for:
 *   - Any portrait canvas, and
 *   - Phone-sized **landscape** (short side ≤ 480, long side ≤ 932) so controls stay readable
 *     instead of the narrow desktop/ popout number offsets.
 */
export function usePhoneHudLayout(vw: number, vh: number): boolean {
	if (vh > vw) return true;
	const shortSide = Math.min(vw, vh);
	const longSide = Math.max(vw, vh);
	return shortSide <= 480 && longSide <= 932;
}

/**
 * Tiny reel-chip multiplier star (above slots, WinTierVideo intrinsic-scale path) vs full desktop-scale star.
 * Phone HUD chrome applies to **all** portrait canvases (including laptops/tablets), but only narrow phone-sized
 * viewports should use the chip; wider portrait uses {@link desktopStarMultiplierVideoHeightCanvasPx} sizing.
 */
export function useCompactMultiplierStarChip(vw: number, vh: number): boolean {
	return usePhoneHudLayout(vw, vh) && Math.min(vw, vh) <= 480;
}

/** Only for portrait mobile tiers: narrow S/M vs wider L. Returns null for non-mobile tiers. */
export type MobileLayoutId = 'compact' | 'comfortable';

export function getMobileLayoutId(tier: ViewportTier): MobileLayoutId | null {
	if (tier === 'mobileS' || tier === 'mobileM') return 'compact';
	if (tier === 'mobileL') return 'comfortable';
	return null;
}

/**
 * Phone HUD: span **~full canvas width**; height from baked art aspect (~6333×1055, use 5.85–5.95:1).
 * (Older `min(..., s(1000))` tied width to design-scale and left empty margins on phones.)
 */
export function mobileHudBarDimensions(vw: number, vh: number): { barW: number; barH: number } {
	const barW = Math.min(vw, Math.max(0, vw - 2));
	const shortSide = Math.min(vw, vh);
	const portrait = vh > vw;
	// Portrait phones: slightly taller bar (lower divisor ≈ larger barH) — closer to reference HUD proportions
	let aspect: number;
	if (portrait) {
		aspect = shortSide <= 340 ? 5.35 : shortSide <= 400 ? 5.42 : 5.48;
	} else {
		aspect = shortSide <= 340 ? 5.85 : shortSide <= 400 ? 5.9 : 5.95;
	}
	return { barW, barH: barW / aspect };
}

/**
 * Canvas pixel height for the multiplier star (WinTierVideo) on **desktop / laptop / popout**
 * when phone HUD is off: same formula the game always used (`indicator × display scale`).
 */
export function desktopStarMultiplierVideoHeightCanvasPx(
	viewportTier: ViewportTier,
	isPopout: boolean,
	s: (designPx: number) => number,
): number {
	const indicatorSize = s(starIndicatorSizeDesignPx(viewportTier, false, isPopout));
	return indicatorSize * starVideoDisplayHeightScale(false, isPopout);
}

/**
 * Mobile compact chip uses roughly half a symbol row (`symbolCellCanvasPx * 0.5` in StarMultiplierDisplay) —
 * desktop/laptop targets a similar visual weight vs the reel row plus enough pixels for multi-digit multipliers inside the MP4 badge.
 */
export function resolvedDesktopStarMultiplierVideoHeightCanvasPx(
	viewportTier: ViewportTier,
	isPopout: boolean,
	s: (designPx: number) => number,
	vh: number,
	vw: number,
	symbolCellCanvasPx: number,
): number {
	const base = desktopStarMultiplierVideoHeightCanvasPx(viewportTier, isPopout, s);
	/** Mirrors compact-phone chip (~½ row) as a soft baseline; floors below enforce readable desktop size */
	const mobileAnalog = symbolCellCanvasPx * 0.52;

	let floor = Math.max(
		symbolCellCanvasPx * 1.52,
		mobileAnalog * 2.85,
		Math.min(vh * 0.138, vw * 0.172),
	);

	if (viewportTier === 'popoutS' || viewportTier === 'popoutL' || viewportTier === 'popout') {
		floor = Math.max(floor, symbolCellCanvasPx * 1.38, Math.min(vh * 0.124, vw * 0.158));
	}
	if (viewportTier === 'laptop') {
		floor = Math.max(floor, vh * 0.121, vw * 0.138, symbolCellCanvasPx * 1.58);
	}
	if (viewportTier === 'desktop') {
		floor = Math.max(floor, vh * 0.132, vw * 0.152, symbolCellCanvasPx * 1.68);
	}

	const cap = Math.min(vh * 0.34, vw * 0.3);
	return Math.min(cap, Math.max(base, floor));
}

/** Mobile portrait: char height in *design* px before `s()` (~1.5× prior sizes for hero read) */
function mobileCharHeightDesignPx(tier: ViewportTier): number {
	switch (tier) {
		case 'mobileS':
			return 450;
		case 'mobileM':
			return 525;
		case 'mobileL':
			return 720;
		default:
			return 550;
	}
}

/** Landscape popout: height as a fraction of viewport height */
function popoutCharHeightVhFraction(tier: ViewportTier): number {
	switch (tier) {
		case 'popoutS':
			return 0.46;
		case 'popoutL':
			return 0.52;
		case 'popout':
			return 0.54;
		default:
			return 0.55;
	}
}

/**
 * Full character height in **canvas** px (same formula as `GameUI` / `StarMultiplierDisplay`).
 */
export function getCharacterHeightCanvas(
	tier: ViewportTier,
	isMobile: boolean,
	isPopout: boolean,
	isLaptop: boolean,
	s: (px: number) => number,
	vh: number,
): number {
	if (isMobile) {
		const h = s(mobileCharHeightDesignPx(tier));
		// Keep feet clear of the HUD / bottom safe area without shrinking the 1.5× hero too aggressively
		return Math.min(h, vh * 0.58);
	}
	if (isPopout) {
		return vh * popoutCharHeightVhFraction(tier);
	}
	if (isLaptop) {
		return s(400);
	}
	return s(440);
}

/** Extra nudge for mobile anchor (positive = further below fold, in design px) */
/** Negative = move character up (feet higher, away from HUD). */
export function mobileCharAnchorOffsetDesignPx(tier: ViewportTier): number {
	switch (tier) {
		case 'mobileS':
			return -52;
		case 'mobileM':
			return -60;
		case 'mobileL':
			return -68;
		default:
			return 12;
	}
}

/** Popout: horizontal inset from right edge, as fraction of viewport height */
export function popoutCharXRightInsetVh(tier: ViewportTier): number {
	switch (tier) {
		case 'popoutS':
			return 0.22;
		case 'popoutL':
			return 0.25;
		default:
			return 0.26;
	}
}

/** Landscape (non-popout): character center distance from right edge, design px — smaller = further right. */
const LAPTOP_CHAR_RIGHT_INSET_DESIGN_PX = 108;
const DESKTOP_CHAR_RIGHT_INSET_DESIGN_PX = 124;

/**
 * Character horizontal anchor (shared by `GameUI` + `StarMultiplierDisplay`).
 * Portrait = center; popout = vh-based inset; laptop/desktop = fixed right inset (tuned separately from mobile).
 */
export function characterAnchorX(
	canvasWidth: number,
	tier: ViewportTier,
	isMobile: boolean,
	isPopout: boolean,
	isLaptop: boolean,
	vh: number,
	s: (designPx: number) => number,
): number {
	if (isMobile) return canvasWidth / 2;
	if (isPopout) return canvasWidth - vh * popoutCharXRightInsetVh(tier);
	if (isLaptop) return canvasWidth - s(LAPTOP_CHAR_RIGHT_INSET_DESIGN_PX);
	return canvasWidth - s(DESKTOP_CHAR_RIGHT_INSET_DESIGN_PX);
}

/**
 * WinTierVideo is taller than `indicatorSize`; scale down on mobile so the center-anchored clip
 * does not cover the character. Popout/desktop use a slightly larger multiplier.
 */
export function starVideoDisplayHeightScale(isMobile: boolean, isPopout: boolean): number {
	// Mobile: 2× smaller again; portrait star Y is under MAX/WIN; phone landscape stays above frame
	if (isMobile) return 0.13;
	if (isPopout) return 1.38;
	// Laptop / desktop: badge tall enough for multi-digit × values beside the reels / character
	return 1.88;
}

/** Star diameter-ish size in design px (passed through `s()`) */
export function starIndicatorSizeDesignPx(tier: ViewportTier, isMobile: boolean, isPopout: boolean): number {
	if (isMobile) {
		switch (tier) {
			case 'mobileS':
				return 3;
			case 'mobileM':
				return 3;
			case 'mobileL':
				return 4;
			default:
				return 4;
		}
	}
	if (isPopout) {
		if (tier === 'popoutS') return 46;
		if (tier === 'popoutL') return 56;
		return 52;
	}
	switch (tier) {
		case 'desktop':
			return 128;
		case 'laptop':
			return 118;
		case 'popout':
			return 72;
		default:
			return 76;
	}
}

/** Gap above character head to star (design px) */
export function starAboveHeadOffsetDesignPx(tier: ViewportTier, isMobile: boolean, isPopout: boolean): number {
	if (isMobile) {
		// Star sprite is anchor-center; offset must clear ~½ display height (see `starVideoDisplayHeightScale`)
		switch (tier) {
			case 'mobileS':
				return 62;
			case 'mobileM':
				return 56;
			case 'mobileL':
				return 50;
			default:
				return 52;
		}
	}
	if (isPopout) {
		if (tier === 'popoutS') return 26;
		if (tier === 'popoutL') return 32;
		return 34;
	}
	if (tier === 'laptop') return 50;
	if (tier === 'desktop') return 55;
	return 46;
}

/**
 * MAX / WIN sprite box sizes for portrait (must match `GameUI.svelte` gameMaxwin1/2 `width`/`height`).
 */
export function mobileMaxWinSpriteHeights(
	tier: ViewportTier,
	s: (designPx: number) => number,
): { w: number; h1: number; h2: number } {
	/** Portrait phone: larger legible word-art — 1.5× prior design px, same PNG aspect via h1/h2 */
	const z = 1.5;
	return {
		w: tier === 'mobileS' ? s(Math.round(218 * z)) : tier === 'mobileM' ? s(Math.round(238 * z)) : s(Math.round(252 * z)),
		h1: tier === 'mobileS' ? s(Math.round(74 * z)) : tier === 'mobileM' ? s(Math.round(80 * z)) : s(Math.round(86 * z)),
		h2: tier === 'mobileS' ? s(Math.round(92 * z)) : tier === 'mobileM' ? s(Math.round(100 * z)) : s(Math.round(108 * z)),
	};
}

/**
 * Mobile portrait: vertical centers for MAX then WIN (multiplier star is anchored above reels in `StarMultiplierDisplay`).
 */
export function mobileMaxWinStarStackY(
	vh: number,
	tier: ViewportTier,
	s: (designPx: number) => number,
	h1: number,
	h2: number,
): { maxY: number; winY: number } {
	const lineGap = s(4);
	const maxY = Math.max(vh * (tier === 'mobileS' ? 0.034 : tier === 'mobileM' ? 0.036 : 0.038), h1 * 0.5 + s(8));
	const winY = maxY + h1 * 0.5 + lineGap + h2 * 0.5;
	return { maxY, winY };
}

export type HudXPositions = {
	crownCenterX: number;
	crownSize: number;
	burgerX: number;
	balanceX: number;
	winX: number;
	stakeX: number;
	stakeArrowsX: number;
	spinX: number;
	autoTurboX: number;
};

/**
 * Poppins label / value sizes (canvas px) for phone HUD: scale with `barH`, clamp so labels
 * never exceed the bar chrome on very short `barH` devices.
 */
export function phoneHudFontSizes(barH: number): { label: number; value: number } {
	return {
		label: Math.min(10.5, Math.max(7.8, barH * 0.158)),
		// Single size for BALANCE / WIN / STAKE values — clamp ≥11px so tiny fonts don’t rasterize into mush on mobile.
		value: Math.min(13.5, Math.max(11.2, barH * 0.196)),
	};
}

/**
 * Desktop HUD keeps label offsets from the bar; **phone** uses `barW` fractions.
 * `compact` nudges columns on the narrowest widths so spin/auto don’t sit on top of each other.
 */
export function getHudXPositions(
	usePhoneHud: boolean,
	barLeft: number,
	barW: number,
	barH: number,
	mainBarStart: number,
	darkRightX: number,
	s: (designPx: number) => number,
): HudXPositions {
	if (!usePhoneHud) {
		return {
			crownCenterX: barLeft + barH * 0.32,
			crownSize: barH * 0.5,
			burgerX: mainBarStart - s(24),
			balanceX: mainBarStart + s(36),
			winX: mainBarStart + s(230),
			stakeX: darkRightX + s(40),
			stakeArrowsX: darkRightX + s(115),
			spinX: darkRightX + s(200),
			autoTurboX: darkRightX + s(275),
		};
	}
	const compact = barW < 360;
	// Crown biased left inside slot; columns spaced so BALANCE clears burger; stake/arrows/auto sit further right with tight stacks
	const crownSlotW = barW * (compact ? 0.132 : 0.128);
	const crownSize = Math.min(barH * 0.52, crownSlotW * 0.68);
	const crownBias = crownSlotW * 0.38;
	return {
		crownCenterX: barLeft + crownBias,
		crownSize,
		burgerX: barLeft + barW * (compact ? 0.146 : 0.142),
		balanceX: barLeft + barW * (compact ? 0.266 : 0.258),
		winX: barLeft + barW * (compact ? 0.398 : 0.392),
		stakeX: barLeft + barW * (compact ? 0.548 : 0.544),
		stakeArrowsX: barLeft + barW * (compact ? 0.642 : 0.638),
		spinX: barLeft + barW * (compact ? 0.758 : 0.752),
		autoTurboX: barLeft + barW * (compact ? 0.898 : 0.892),
	};
}
