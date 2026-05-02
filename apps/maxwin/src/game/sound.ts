/**
 * MAX WIN - Sound Configuration
 * Glitch synth audio theme
 */

import { createSound } from 'utils-sound';

export type MusicName =
	| 'bgm_main'
	| 'bgm_system_override'
	| 'bgm_bigwin'
	| 'bgm_megawin'
	| 'bgm_godmode'
	| 'bgm_maxwin';

export type SoundEffectName =
	// UI sounds
	| 'sfx_btn_general'
	| 'sfx_btn_spin'
	
	// Reel sounds
	| 'sfx_reel_stop_1'
	| 'sfx_reel_stop_2'
	| 'sfx_reel_stop_3'
	| 'sfx_reel_stop_4'
	| 'sfx_reel_stop_5'
	
	// Symbol sounds
	| 'sfx_scatter_stop_1'
	| 'sfx_scatter_stop_2'
	| 'sfx_scatter_stop_3'
	| 'sfx_scatter_stop_4'
	| 'sfx_scatter_stop_5'
	| 'sfx_wild_glitch'
	| 'sfx_crown_glitch_land'
	
	// Win sounds
	| 'sfx_winlevel_small'
	| 'sfx_winlevel_medium'
	| 'sfx_bigwin'
	| 'sfx_hugewin'
	| 'sfx_megawin'
	| 'sfx_godmode'
	| 'sfx_maxwin'
	| 'sfx_bigwin_coinloop'
	| 'sfx_winlevel_end'
	
	// System Override sounds
	| 'sfx_system_override_trigger'
	| 'sfx_system_override_intro'
	| 'sfx_override_complete'
	| 'jng_intro_override'
	
	// Effect sounds
	| 'sfx_anticipation'
	| 'sfx_anticipation_start'
	| 'sfx_glitch_effect'
	| 'sfx_screen_distort'
	| 'sfx_youwon_panel';

export type SoundName = MusicName | SoundEffectName;

const sound = createSound<SoundName>();

export { sound };
