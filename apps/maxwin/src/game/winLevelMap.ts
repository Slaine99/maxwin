/**
 * MAX WIN - Win Level Mapping
 * Defines visual feedback levels based on win multipliers
 */

export type WinLevel = 'none' | 'small' | 'medium' | 'large' | 'huge' | 'mega' | 'epic' | 'max';

export type WinLevelData = {
	alias: WinLevel;
	type: 'none' | 'standard' | 'big' | 'mega' | 'epic' | 'max';
	minMultiplier: number;
	displayName?: string;
	displayColor?: number;
	bannerKey?: string;
	sound?: {
		sfx?: string;
		bgm?: string;
	};
	systemMessage?: string;
};

export const winLevelMap: Record<string, WinLevelData> = {
	'1': {
		alias: 'none',
		type: 'none',
		minMultiplier: 0,
	},
	'2': {
		alias: 'small',
		type: 'standard',
		minMultiplier: 0.5,
		sound: { sfx: 'sfx_winlevel_small' },
		systemMessage: 'SYSTEM STABLE',
	},
	'3': {
		alias: 'medium',
		type: 'standard',
		minMultiplier: 2,
		sound: { sfx: 'sfx_winlevel_medium' },
		systemMessage: 'SYSTEM ALERT',
	},
	'4': {
		alias: 'large',
		type: 'big',
		minMultiplier: 10,
		displayName: 'BIG WIN',
		displayColor: 0xffd700,
		bannerKey: 'bannerBigWin',
		sound: { sfx: 'sfx_bigwin', bgm: 'bgm_bigwin' },
		systemMessage: 'OVERRIDE DETECTED',
	},
	'5': {
		alias: 'huge',
		type: 'big',
		minMultiplier: 50,
		displayName: 'SUPER WIN',
		displayColor: 0xff6eb4,
		bannerKey: 'bannerSuperWin',
		sound: { sfx: 'sfx_hugewin', bgm: 'bgm_bigwin' },
		systemMessage: 'SYSTEM OVERRIDE',
	},
	'6': {
		alias: 'mega',
		type: 'mega',
		minMultiplier: 150,
		displayName: 'MEGA WIN',
		displayColor: 0x00ccff,
		bannerKey: 'bannerMegaWin',
		sound: { sfx: 'sfx_megawin', bgm: 'bgm_megawin' },
		systemMessage: 'OVERRIDE SUSTAINED',
	},
	'7': {
		alias: 'epic',
		type: 'max',
		minMultiplier: 500,
		sound: { sfx: 'sfx_maxwin', bgm: 'bgm_maxwin' },
	},
	'8': {
		alias: 'max',
		type: 'max',
		minMultiplier: 5000,
		sound: { sfx: 'sfx_maxwin', bgm: 'bgm_maxwin' },
	},
	'9': {
		alias: 'max',
		type: 'max',
		minMultiplier: 10000,
		sound: { sfx: 'sfx_maxwin', bgm: 'bgm_maxwin' },
	},
	/** Some books / wincap paths use 10; treat as top max tier */
	'10': {
		alias: 'max',
		type: 'max',
		minMultiplier: 10000,
		sound: { sfx: 'sfx_maxwin', bgm: 'bgm_maxwin' },
	},
};

export type WinLevelKey = keyof typeof winLevelMap;
