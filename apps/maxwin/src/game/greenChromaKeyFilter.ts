/**
 * WebGL pass for pre-baked sheet atlases (scatter / max win): softens residual green
 * after offline ffmpeg. With clean PNGs this barely runs; with older exports it hid fringes.
 */
import { Filter, GlProgram, defaultFilterVert } from 'pixi.js';

// Must stay in sync with `chromaKeyGreen.ts` constants
const frag = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;

void main(void)
{
  vec4 c = texture(uTexture, vTextureCoord);
  float r = c.r;
  float g = c.g;
  float b = c.b;
  float a = c.a;
  if (a <= 0.0001) {
    finalColor = c;
    return;
  }
  float m = max(r, b);
  float greenness = g - m;
  const float TH = 0.03;
  const float SOFT = 0.09;
  if (greenness > TH) {
    a *= max(0.0, 1.0 - (greenness - TH) / SOFT);
  }
  float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  bool gDom = (g >= r - 0.01) && (g >= b - 0.01);
  float gBias = g - 0.5 * (r + b);
  const float L = 0.45;
  const float B = 0.06;
  if (luma < L && gDom && gBias > B) {
    a *= max(0.0, min(1.0, luma / 0.28));
  }
  finalColor = vec4(c.rgb, a);
}
`;

export function createGreenChromaKeyFilter(): Filter {
	return new Filter({
		glProgram: GlProgram.from({
			vertex: defaultFilterVert,
			fragment: frag,
			name: 'green-chroma-key-sheet',
		}),
	});
}
