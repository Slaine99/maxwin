/**
 * MAX WIN - Automatic God Mode
 * Game Configuration
 */

export default {
	providerName: 'stake_engine',
	gameName: 'MAX WIN',
	gameID: 'maxwin',
	rtp: 0.96,
	numReels: 5,
	numRows: [4, 4, 4, 4, 4], // five reels × four visible rows (RGS + math)
	maxWin: 5000,
	
	betModes: {
		base: {
			cost: 1.0,
			feature: false,
			buyBonus: false,
			rtp: 0.96,
			max_win: 5000,
		},
		maxwin: {
			cost: 750.0,
			feature: true,
			buyBonus: false,
			rtp: 0.96,
			max_win: 5000,
		},
		bonus: {
			cost: 100.0,
			feature: false,
			buyBonus: true,
			rtp: 0.96,
			max_win: 5000,
		},
	},
	
	// Symbol System - matches RGS math-sdk exactly
	// RGS sends: CG, OS, OE, SR, LM, AI, GC, PC, CC, DN, W, S, ST (`WILD` normalized to `W` on ingest)
	// H1-H5, L1-L3 are frontend aliases for the same paying symbols
	symbols: {
		// === RGS Symbol Names (primary — these come from the server) ===
		// CG = MAX WIN (H1) — Crown Glitch
		CG: {
			paytable: [{ '5': 50.0 }, { '4': 10.0 }, { '3': 2.0 }],
			displayName: 'Crown Glitch',
		},
		// OS = Crown (H2) — Override Sigil
		OS: {
			paytable: [{ '5': 25.0 }, { '4': 5.0 }, { '3': 1.0 }],
			displayName: 'Override Sigil',
		},
		// OE = Coin (H3) — Overseer Emblem
		OE: {
			paytable: [{ '5': 15.0 }, { '4': 3.0 }, { '3': 0.8 }],
			displayName: 'Overseer Emblem',
		},
		// SR = Ring (H4) — Signal Relay
		SR: {
			paytable: [{ '5': 10.0 }, { '4': 2.0 }, { '3': 0.5 }],
			displayName: 'Signal Relay',
		},
		// LM = Star (H5) — Lock Module
		LM: {
			paytable: [{ '5': 5.0 }, { '4': 1.0 }, { '3': 0.4 }],
			displayName: 'Lock Module',
		},
		// AI = Bell (L1) — AI Core
		AI: {
			paytable: [{ '5': 3.0 }, { '4': 0.8 }, { '3': 0.3 }],
			displayName: 'AI Core',
		},
		// GC = Heart (L2) — Graph Core
		GC: {
			paytable: [{ '5': 2.0 }, { '4': 0.5 }, { '3': 0.2 }],
			displayName: 'Graph Core',
		},
		// PC = Dice (L3) — Power Cell
		PC: {
			paytable: [{ '5': 1.0 }, { '4': 0.3 }, { '3': 0.1 }],
			displayName: 'Power Cell',
		},
		// CC = Clover (L4) — Circuit Chip
		CC: {
			paytable: [{ '5': 0.5 }, { '4': 0.15 }, { '3': 0.05 }],
			displayName: 'Circuit Chip',
		},
		// DN = Cocktail (L5) — Data Node
		DN: {
			paytable: [{ '5': 0.5 }, { '4': 0.15 }, { '3': 0.05 }],
			displayName: 'Data Node',
		},
		// === Frontend Aliases (same values, for components that use H/L naming) ===
		H1: {
			paytable: [{ '5': 50.0 }, { '4': 10.0 }, { '3': 2.0 }],
			displayName: 'Crown Glitch',
		},
		H2: {
			paytable: [{ '5': 25.0 }, { '4': 5.0 }, { '3': 1.0 }],
			displayName: 'Override Sigil',
		},
		H3: {
			paytable: [{ '5': 15.0 }, { '4': 3.0 }, { '3': 0.8 }],
			displayName: 'Overseer Emblem',
		},
		H4: {
			paytable: [{ '5': 10.0 }, { '4': 2.0 }, { '3': 0.5 }],
			displayName: 'Signal Relay',
		},
		H5: {
			paytable: [{ '5': 5.0 }, { '4': 1.0 }, { '3': 0.4 }],
			displayName: 'Lock Module',
		},
		L1: {
			paytable: [{ '5': 3.0 }, { '4': 0.8 }, { '3': 0.3 }],
			displayName: 'AI Core',
		},
		L2: {
			paytable: [{ '5': 2.0 }, { '4': 0.5 }, { '3': 0.2 }],
			displayName: 'Graph Core',
		},
		L3: {
			paytable: [{ '5': 1.0 }, { '4': 0.3 }, { '3': 0.1 }],
			displayName: 'Power Cell',
		},
		// SPECIAL — Wild (reel letter `W`; same PNG as symWild / GameUI paytable)
		W: {
			paytable: null,
			special_properties: ['wild'],
			displayName: 'Wild',
		},
		// SPECIAL - System Scatter
		S: {
			paytable: null,
			special_properties: ['scatter'],
			displayName: 'System Scatter',
		},
		// SPECIAL - Star Multiplier (retained during cascades)
		ST: {
			paytable: null,
			special_properties: ['multiplier'],
			displayName: 'Star Multiplier',
		},
	},
	
	paddingReels: {
		basegame: '',
		freegame: '',
	},
	
	// God Mode Configuration (thematic, not mechanical)
	godMode: {
		autoEnabled: true,
		winDensityBoost: true,
		lossStreakBreaker: true,
		maxWinAttractor: true,
	},
};
