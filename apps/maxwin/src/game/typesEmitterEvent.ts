/**
 * MAX WIN - Game Emitter Event Types
 */

import type { Position, SystemState, RawSymbol } from './types';
import type { WinLevelData } from './winLevelMap';

export type EmitterEventGame =
	// Bet/Spin events
	| { type: 'bet' }
	| { type: 'autoBet' }
	| { type: 'resumeBet' }
	
	// Spin button state
	| { type: 'spinStart' }
	| { type: 'spinEnd' }
	| { type: 'reelsMoving' }
	| { type: 'errorOverlayReady' }
	| { type: 'spinButtonDisable' }
	| { type: 'spinButtonEnable' }
	
	// Sound events
	| { type: 'soundOnce'; name: string; forcePlay?: boolean }
	| { type: 'soundLoop'; name: string }
	| { type: 'soundStop'; name: string }
	| { type: 'soundMusic'; name: string }
	| { type: 'soundScatterCounterIncrease' }
	| { type: 'soundScatterCounterClear' }
	
	// Board events
	| { type: 'boardShow' }
	| { type: 'boardHide' }
	| { type: 'boardSettle'; board: RawSymbol[][] }
	| { type: 'boardWithAnimateSymbols'; symbolPositions: Position[] }
	| { type: 'stopButtonClick' }
	
	// UI events
	| { type: 'uiShow' }
	| { type: 'uiHide' }
	| { type: 'stopButtonEnable' }
	| { type: 'stopButtonDisable' }
	
	// Win display events
	| { type: 'winShow' }
	| { type: 'winHide' }
	| { type: 'winUpdate'; amount: number; winLevelData: WinLevelData }
	| { type: 'winInfoReveal'; symbol: string; kind: number; win: number; multiplier: number; runningTotal: number }
	| { type: 'winInfoClear' }
	/** Incremental tumble win since previous `updateTumbleWin` in the same round (reveal resets the base). */
	| { type: 'tumbleWinIncremental'; incremental: number; cumulative: number }
	
	// Free spin (System Override) events
	| { type: 'freeSpinIntroShow' }
	| { type: 'freeSpinIntroHide' }
	| { type: 'freeSpinIntroUpdate'; totalFreeSpins: number }
	| { type: 'freeSpinIntroContinue' }
	| { type: 'freeSpinCounterShow' }
	| { type: 'freeSpinCounterHide' }
	| { type: 'freeSpinCounterUpdate'; current?: number; total: number }
	| { type: 'freeSpinOutroShow' }
	| { type: 'freeSpinOutroHide' }
	| { type: 'freeSpinOutroCountUp'; amount: number; winLevelData: WinLevelData }
	
	// Visual effects
	| { type: 'transition' }
	| { type: 'boardFrameGlowShow' }
	| { type: 'boardFrameGlowHide' }
	| { type: 'drawerButtonShow' }
	| { type: 'drawerButtonHide' }
	| { type: 'drawerFold' }
	| { type: 'drawerUnfold' }
	
	// MAX WIN specific events
	| { type: 'systemStateUpdate'; state: SystemState }
	| { type: 'godModeFlash' }
	| { type: 'screenGlitch'; intensity: number }
	| { type: 'maxWinAnimation'; amount?: number }
	| { type: 'maxWinTriggered'; amount?: number; multiplier?: number }
	| { type: 'maxWinEnd' }
	| { type: 'crownGlitchFullScreen' }
	| { type: 'stopAutoSpin' }
	| { type: 'turboOn' }
	| { type: 'turboOff' }
	
	// Win tier celebration
	| { type: 'winTierCelebration'; winLevelData: WinLevelData; amount: number }
	/** Awaited by book flow — character money-shoot clip; resolves when the clip ends */
	| { type: 'winTierPlayMoneyShoot'; winLevelData: WinLevelData; amount: number }
	
	// Scatter hit (triggers bouncy animation + full effects on scatter symbols)
	| { type: 'scatterHitStart'; positions?: Position[] }
	
	// Scatter landed during free spins (not necessarily a trigger, just visual highlight)
	| { type: 'scatterLand' }
	
	// Scatter sequence events
	| { type: 'scatterGoldFrameShow' }
	| { type: 'scatterGoldFrameHide' }
	| { type: 'scatterSpinButtonGlow'; active: boolean }
	| { type: 'scatterAwaitSpin' }
	| { type: 'scatterFreeSpinsMessage'; count: number }
	| { type: 'scatterFreeSpinsMessageHide' }
	
	// Cascade symbol disappear effect
	| { type: 'winSymbolsDisappear'; symbolPositions: Position[] }
	
	// Win line highlight (draw connecting lines between winning positions)
	| { type: 'winLineShow'; positions: Position[]; symbol: string; lineIndex: number; matchCount: number }
	| { type: 'winLineClear' }
	| { type: 'winHighlightClear' }
	
	// Tumble/cascade: remaining symbols fall down, new symbols fill from top
	| { type: 'tumbleCascade'; symbolPositions: Position[] }
	
	// Tumble drop animation: symbols slide down to new positions
	| { type: 'tumbleDrop'; dropDistances: Record<string, number> }
	
	// Character animation control
	| { type: 'characterShowExcited' }
	| { type: 'characterShowIdle' }
	| { type: 'characterResumeIdleAfterWinTierBanner' }
	
	// Star multiplier feature
	| { type: 'starRetain'; positions: Position[]; multipliers: number[] }
	| { type: 'starMultiplierApply'; totalMultiplier: number; preStarWin: number; finalWin: number }
	| { type: 'starClear' }
	
	// Symbol multiplier collection (winning symbols with multiplier badges)
	| { type: 'symbolMultipliersCollected'; collected: { reel: number; row: number; multiplier: number }[]; runningTotal: number }
	
	// MAXWIN mode (buy feature) toggle
	| { type: 'maxwinModeEnter' }
	| { type: 'maxwinModeExit' }

	// Scatter retrigger during free spins
	| { type: 'freeSpinRetrigger'; added: number };
