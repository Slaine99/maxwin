/**
 * Green-screen + spill + dark-green “shadow” removal.
 * Tuned to match the GPU filter in `greenChromaKeyFilter.ts` for sprite sheets.
 */
const TH = 0.03;
const SOFT = 0.09;
const SHADOW_LUMA = 0.45;
const SHADOW_DG = 0.06;

/**
 * Modifies RGBA in place (straight alpha; alpha reduced where green is keyed).
 */
export function applyGreenChromaToData(d: Uint8ClampedArray): void {
	for (let i = 0; i < d.length; i += 4) {
		const r = d[i] / 255;
		const g = d[i + 1] / 255;
		const b = d[i + 2] / 255;
		let a = d[i + 3] / 255;
		if (a <= 0) continue;

		const m = r > b ? r : b;
		const greenness = g - m;

		if (greenness > TH) {
			const t = (greenness - TH) / SOFT;
			a *= Math.max(0, 1 - t);
		}
		// Muddy / dark fringes: green is still highest channel but luma is low
		const luma = 0.299 * r + 0.587 * g + 0.114 * b;
		const gDom = g >= r - 0.01 && g >= b - 0.01;
		const gBias = g - 0.5 * (r + b);
		if (luma < SHADOW_LUMA && gDom && gBias > SHADOW_DG) {
			a *= Math.max(0, Math.min(1, luma / 0.28));
		}
		d[i + 3] = Math.round(a * 255);
	}
}
