<script lang="ts">
	/**
	 * MAX WIN - Game UI Component (Kawaii Redesign)
	 * Uses new anime-style assets: background, character, spin/auto icons,
	 * demo balance/bet labels, up/down arrows, info/volume buttons.
	 * Features: Balance tick-up animation, SPIN button pulse
	 */
	import { Container, Sprite, Graphics, Text, Rectangle, REM } from 'pixi-svelte';
	import { OnHotkey } from 'components-shared';
	import CharacterVideo from './CharacterVideo.svelte';
	import SpriteSheetSymbol from './SpriteSheetSymbol.svelte';
	import { getContext } from '../game/context';
	import { assetPath } from '../game/assetPath';
	import {
		COLORS,
		CROWN_MENU_ACTIVATE_BTN_NATURAL_ASPECT,
		CROWN_SELECTOR_CARD_NATURAL_ASPECT,
		CROWN_SELECTOR_CARD_NATURAL_ASPECT_PHONE,
		CROWN_SELECTOR_CARD_HEIGHT_BONUS_DESIGN_PX,
		CROWN_SELECTOR_CARD_HEIGHT_BONUS_PHONE_DESIGN_PX,
		CROWN_MENU_BTN_EXTRA_UP_FRAC,
		FRAME_PADDING,
		CURRENCY_BET_CONFIG,
		HUD_WORD_ART_MAX_NATURAL_ASPECT,
		HUD_WORD_ART_WIN_NATURAL_ASPECT,
	} from '../game/constants';
	import {
		characterAnchorX,
		getHudXPositions,
		getViewportTier,
		getCharacterHeightCanvas,
		mobileCharAnchorOffsetDesignPx,
		mobileHudBarDimensions,
		mobileMaxWinSpriteHeights,
		mobileMaxWinStarStackY,
		phoneHudFontSizes,
		usePhoneHudLayout,
	} from '../game/viewportLayout';
	import { stateBet, stateBetDerived, stateModal, stateConfig, stateUrlDerived } from 'state-shared';
	import { stateBonus } from 'components-ui-html';
	import { bookEventAmountToNormalisedAmount, numberToCurrencyString } from 'utils-shared/amount';
	import { audioManager } from '../game/audioManager';
	const context = getContext();
	// Paytable: same atlas as reels
	const PAYTABLE_SHEET_MAX = assetPath('/assets/newui/newhud/optimized/maxwin_symbol_sheet.json');
	const PAYTABLE_SHEET_SCATTER = assetPath('/assets/newui/newhud/optimized/scatter_symbol_sheet.json');
	
	let spinning = $state(false);
	let disabled = $state(false);
	let autoSpinActive = $state(false);
	let autoHudPressed = $state(false);
	let muted = $state(false);
	let turbo = $state(false);
	let infoOpen = $state(false);
	let isMaxWinCelebrating = $state(false);
	let infoScrollY = $state(0);
	let infoDragging = $state(false);
	let infoDragLastY = $state(0);
	let betPopupOpen = $state(false);
	let crownMenuOpen = $state(false);
	let buyBonusPanelOpen = $state(false);
	
	// Mode toggle state
	let isMaxwinMode = $derived(stateBet.activeBetModeKey === 'MAXWIN');
	let modePressed = $state(false);
	let bonusPressed = $state(false);
	
	// Scatter sequence state
	let scatterSpinGlow = $state(false);
	let scatterFreeSpinsCount = $state(0);
	let showScatterMessage = $state(false);
	let scatterGlowFrame = $state(0);
	let scatterSpinResolver: (() => void) | null = null;
	
	// Free spin counter — RGS `updateFreeSpin.amount` is 1-based active spin index (see math book).
	let isFreeSpinMode = $state(false);
	let freeSpinCurrent = $state(0);
	let freeSpinTotal = $state(0);
	let freeSpinRetriggerMsg = $state('');
	let retriggerMsgTimer: ReturnType<typeof setTimeout> | null = null;

	// SPIN button pulse animation
	let spinPulseFrame = $state(0);
	// Global animation tick (always runs) — used for MAX/WIN text bob and spin disc rotation; must be declared before $deriveds that use it
	let spinAnimFrame = $state(0);
	$effect(() => {
		let raf: number;
		let last = performance.now();
		const tick = (now: number) => {
			if (now - last >= 16) {
				spinAnimFrame++;
				last = now;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
	let spinPulseGlow = $derived(!spinning && !disabled && !insufficientBalance ? 0.4 + Math.sin(spinPulseFrame * 0.1) * 0.3 : 0.2);
	let spinPulseScale = $derived(!spinning && !disabled && !insufficientBalance ? 1 + Math.sin(spinPulseFrame * 0.08) * 0.03 : 1);
	
	// Spin button idle rotation (slow continuous), fast during spin — uses always-running spinAnimFrame
	let spinIdleRotation = $derived(!spinning ? spinAnimFrame * 0.025 : spinAnimFrame * 0.35);
	// Yellow pulse ring on click (decays quickly)
	let spinClickPulse = $state(0);
	let spinClickAlpha = $derived(spinClickPulse > 0 ? Math.max(0, 1 - (spinPulseFrame - spinClickPulse) * 0.05) : 0);
	let spinClickRing = $derived(spinClickPulse > 0 ? Math.min(20, (spinPulseFrame - spinClickPulse) * 1.5) : 0);

	// Crown bounce animation (gentle continuous bounce)
	let crownBounceY = $derived(Math.sin(spinPulseFrame * 0.06) * 3);
	let crownBounceRot = $derived(Math.sin(spinPulseFrame * 0.04) * 0.05);
	let crownBounceScale = $derived(1 + Math.sin(spinPulseFrame * 0.07) * 0.04);
	
	// MAX / WIN text floating animation — use spinAnimFrame (always runs) so idle bob does not pause during spins
	let maxBobY = $derived(Math.sin(spinAnimFrame * 0.04) * 5);
	let winBobY = $derived(Math.sin(spinAnimFrame * 0.04 + 1.5) * 5);
	let maxRot = $derived(Math.sin(spinAnimFrame * 0.03) * 0.04);
	let winRot = $derived(Math.sin(spinAnimFrame * 0.03 + 1.2) * 0.04);
	
	// Balance tick-up animation
	let displayedBalance = $state(0);
	let targetBalance = $state(0);
	let isBalanceAnimating = $state(false);
	
	// Animate balance tick-up
	$effect(() => {
		const currentBalance = stateBet.balanceAmount;
		if (currentBalance !== targetBalance) {
			targetBalance = currentBalance;
			
			if (currentBalance > displayedBalance) {
				isBalanceAnimating = true;
				const diff = currentBalance - displayedBalance;
				const steps = Math.min(30, Math.max(8, Math.ceil(diff / 5)));
				const increment = diff / steps;
				
				let step = 0;
				const animate = () => {
					if (step >= steps) {
						displayedBalance = currentBalance;
						isBalanceAnimating = false;
						return;
					}
					displayedBalance = displayedBalance + increment;
					step++;
					setTimeout(animate, 50);
				};
				animate();
			} else {
				displayedBalance = currentBalance;
			}
		}
	});
	
	// Idle pulse animation — paused during spin (only needed for glow/scale, not rotation)
	$effect(() => {
		if (spinning && !scatterSpinGlow) return;
		let raf: number;
		let last = performance.now();
		const tick = (now: number) => {
			if (now - last >= 67) {
				spinPulseFrame++;
				if (scatterSpinGlow) scatterGlowFrame++;
				last = now;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
	
	context.eventEmitter.subscribeOnMount({
		spinStart: () => {
			spinning = true;
			betPopupOpen = false;
			crownMenuOpen = false;
			buyBonusPanelOpen = false;
			isMaxWinCelebrating = false;
		},
		spinEnd: () => { spinning = false; },
		spinButtonDisable: () => { disabled = true; },
		spinButtonEnable: () => { disabled = false; isMaxWinCelebrating = false; },
		maxWinTriggered: () => {
			isMaxWinCelebrating = true;
		},
		scatterSpinButtonGlow: ({ active }) => {
			scatterSpinGlow = active;
		},
		scatterFreeSpinsMessage: ({ count }) => {
			scatterFreeSpinsCount = count;
			showScatterMessage = true;
		},
		scatterFreeSpinsMessageHide: () => {
			showScatterMessage = false;
		},
		scatterAwaitSpin: () => {
			return new Promise<void>((resolve) => {
				scatterSpinResolver = resolve;
			});
		},
		// Free spin counter
		freeSpinCounterShow: () => {
			isFreeSpinMode = true;
			freeSpinCurrent = 0;
		},
		freeSpinCounterHide: () => {
			isFreeSpinMode = false;
			freeSpinCurrent = 0;
			freeSpinTotal = 0;
		},
		freeSpinCounterUpdate: ({ current: c, total: t }) => {
			if (c !== undefined) freeSpinCurrent = c;
			freeSpinTotal = t;
		},
		// Scatter retrigger message
		freeSpinRetrigger: ({ added }: { added: number }) => {
			freeSpinRetriggerMsg = `+${added} FREE SPINS!`;
			if (retriggerMsgTimer) clearTimeout(retriggerMsgTimer);
			retriggerMsgTimer = setTimeout(() => { freeSpinRetriggerMsg = ''; }, 2000);
		},
	});
	
	$effect(() => {
		autoSpinActive = context.stateGame.autoSpinActive || false;
	});

	// Stop autoplay when balance becomes insufficient
	$effect(() => {
		if (insufficientBalance && autoSpinActive) {
			context.eventEmitter.broadcast({ type: 'stopAutoSpin' });
		}
	});
	
	// Only ERR_IPB is insufficient balance per RGS. ERR_VAL is reused for validation (e.g. active round).
	$effect(() => {
		const modal = stateModal.modal;
		const errCode = (modal as any)?.error?.error;
		if (modal?.name === 'error' && errCode === 'ERR_IPB') {
			stateModal.modal = null;
			showInsufficientMsg = true;
		}
	});
	
	function handleSpin() {
		// Block spin while any popup/menu is open
		if (
			infoOpen ||
			betPopupOpen ||
			crownMenuOpen ||
			buyBonusPanelOpen ||
			showBonusFeatureConfirm ||
			stateModal.modal
		) {
			return;
		}
		// If scatter is waiting for player tap, resolve it
		if (scatterSpinResolver) {
			audioManager.playButtonClick();
			const resolver = scatterSpinResolver;
			scatterSpinResolver = null;
			resolver();
			return;
		}
		if (spinning || disabled) return;
		if (insufficientBalance) {
			showInsufficientMsg = true;
			return;
		}
		// Trigger yellow pulse ring
		spinClickPulse = spinPulseFrame;
		audioManager.playButtonClick();
		context.eventEmitter.broadcast({ type: 'bet' });
	}
	
	function handleAutoSpin() {
		audioManager.playButtonClick();
		infoOpen = false;
		betPopupOpen = false;
		crownMenuOpen = false;
		if (autoSpinActive) {
			context.eventEmitter.broadcast({ type: 'stopAutoSpin' });
		} else if (!spinning && !disabled && !insufficientBalance) {
			showAutoConfirm = true;
		}
	}

	function handleTurbo() {
		audioManager.playButtonClick();
		turbo = !turbo;
		if (turbo) {
			context.eventEmitter.broadcast({ type: 'turboOn' });
		} else {
			context.eventEmitter.broadcast({ type: 'turboOff' });
		}
	}
	
	// Bet adjustment — spin cost depends on active mode
	// Use server-provided bet levels (set during authentication per currency)
	let betLevels = $derived(stateConfig.betAmountOptions.length > 0 ? stateConfig.betAmountOptions : [1]);
	let MIN_BET = $derived(betLevels[0]);
	let MAX_BET = $derived(betLevels[betLevels.length - 1]);

	// Clamp betAmount to valid levels when currency or bet options change. Resume rounds
	// from /authenticate only snap to a valid level if the amount is not on the ladder.
	$effect(() => {
		const levels = betLevels;
		const currency = stateBet.currency;
		const current = stateBet.betAmount;
		const cfg = CURRENCY_BET_CONFIG[currency];

		if (stateBet.betToResume) {
			if (levels.length && !levels.some((l) => Math.abs(l - current) < 0.001)) {
				const clamped = levels.reduce((prev, curr) =>
					Math.abs(curr - current) < Math.abs(prev - current) ? curr : prev
				);
				stateBet.betAmount = clamped;
			}
			return;
		}

		// If betAmount is already a valid level, nothing to do
		if (levels.some((l) => Math.abs(l - current) < 0.001)) return;

		// Try defaultBetLevel from server
		if (stateConfig.defaultBetLevel > 0 && levels.some((l) => Math.abs(l - stateConfig.defaultBetLevel) < 0.001)) {
			stateBet.betAmount = stateConfig.defaultBetLevel;
			return;
		}

		// Try per-currency default
		if (cfg) {
			const defaultLevel = levels.find((l) => Math.abs(l - cfg.default) < 0.001);
			if (defaultLevel !== undefined) {
				stateBet.betAmount = defaultLevel;
				return;
			}
		}

		// Clamp to nearest valid level
		const clamped = levels.reduce((prev, curr) =>
			Math.abs(curr - current) < Math.abs(prev - current) ? curr : prev
		);
		stateBet.betAmount = clamped;
	});
	function increaseBet() {
		if (spinning) return;
		audioManager.playButtonClick();
		const currentIndex = betLevels.findIndex(l => Math.abs(l - stateBet.betAmount) < 0.001);
		if (currentIndex < betLevels.length - 1) {
			stateBet.betAmount = betLevels[currentIndex + 1];
		}
	}
	
	function decreaseBet() {
		if (spinning) return;
		audioManager.playButtonClick();
		const currentIndex = betLevels.findIndex(l => Math.abs(l - stateBet.betAmount) < 0.001);
		if (currentIndex > 0) {
			stateBet.betAmount = betLevels[currentIndex - 1];
		}
	}

	let atMaxBet = $derived(stateBet.betAmount >= MAX_BET);
	let atMinBet = $derived(stateBet.betAmount <= MIN_BET);
	let showInsufficientMsg = $state(false);
	let showAutoConfirm = $state(false);
	let showMaxwinStake = $state(false);
	/** Second-step confirmation for 100× bonus feature (required when feature cost multiplier is over 2×). */
	let showBonusFeatureConfirm = $state(false);

	/** Stake.US / social casino copy and URL flag — hide restricted terms in UI. */
	const isSocialCasino = $derived(
		!!stateConfig.jurisdiction?.socialCasino || stateUrlDerived.social(),
	);
	const baseAmountLineLabel = $derived(isSocialCasino ? 'PLAY AMOUNT' : 'BET');
	const insufficientTitle = $derived(
		isSocialCasino ? 'Not enough available balance' : 'Insufficient Balance',
	);
	const insufficientBody = $derived(
		isSocialCasino
			? 'This play amount is higher than your current balance'
			: 'Insufficient balance for this stake level',
	);
	const maxwinBaseLabel = $derived(isSocialCasino ? 'BASE AMOUNT' : 'BASE STAKE');
	const maxwinTotalLabel = $derived(isSocialCasino ? 'TOTAL PLAY COST' : 'TOTAL STAKE');

	// Button press feedback
	let upPressed   = $state(false);
	let downPressed = $state(false);

	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	let mainLayout = $derived(context.stateLayoutDerived.mainLayout());
	
	// Values from state
	let balance = $derived(displayedBalance);
	let betAmount = $derived(stateBet.betAmount);
	// Max Win mode costs 750x the base bet, base mode costs 1x
	let spinCostMultiplier = $derived(isMaxwinMode ? 750 : 1);
	let spinCost = $derived(stateBet.betAmount * spinCostMultiplier);
	// Use SDK canonical check (accounts for betModeMeta costMultiplier)
	let insufficientBalance = $derived(
		stateUrlDerived.replay() ? false : !stateBetDerived.isBetCostAvailable(),
	);
	let totalWin = $derived(
		bookEventAmountToNormalisedAmount(stateBet.winBookEventAmount ?? 0)
	);
	const formatCurrency = (value: number) => numberToCurrencyString(value);

	// Convert board coordinates from mainLayout space to canvas space
	// boardLayout.x/y are in mainLayout coordinate system (centered at mainLayout.width/2)
	// MainContainer applies: translate(mainLayout.x, mainLayout.y) then scale(mainLayout.scale) then pivot
	let ml = $derived(mainLayout);
	let pivotX = $derived(ml.width * 0.5);
	let pivotY = $derived(ml.height * 0.5);
	
	// Board position in canvas space
	let boardCanvasX = $derived(ml.x + (boardLayout.x - pivotX) * ml.scale);
	let boardCanvasY = $derived(ml.y + (boardLayout.y - pivotY) * ml.scale);
	let boardCanvasW = $derived(boardLayout.width * ml.scale);
	let boardCanvasH = $derived(boardLayout.height * ml.scale);
	
	// Design scale for UI elements (not board-related)
	const designW = 1366;
	const designH = 768;
	const s = (px: number) => px * (Math.min(canvasSizes.width / designW, canvasSizes.height / designH));

	// ── Viewport: portrait = top stack (MAX→WIN→star); phone HUD = compact bar + % columns
	let vw = $derived(canvasSizes.width);
	let vh = $derived(canvasSizes.height);
	let isPortrait = $derived(vh > vw);
	let usePhoneHud = $derived(usePhoneHudLayout(vw, vh));

	/** Phone HUD modals: pure `s()` can shrink copy below a comfortable size on narrow portrait canvases. */
	function phoneModalPx(designPx: number, minCanvasWFrac: number): number {
		if (!usePhoneHud) return s(designPx);
		return Math.max(s(designPx), vw * minCanvasWFrac);
	}

	/** Modal dialogs: avoid `phoneModalPx` vw-mins that blow up glyphs inside fixed-height panels (overlap). */
	function modalFontPx(designPx: number, minVwFrac = 0.028, maxVwFrac = 0.042): number {
		const base = s(designPx);
		if (!usePhoneHud) return base;
		return Math.min(Math.max(base, vw * minVwFrac), vw * maxVwFrac);
	}
	let isLaptop = $derived(!isPortrait && vw >= 1024 && vw < 1200);
	let isPopout = $derived(!isPortrait && vw < 1024);
	let viewportTier = $derived(getViewportTier(vw, vh));

	let mobileHudDims = $derived(usePhoneHud ? mobileHudBarDimensions(vw, vh) : null);
	let barW = $derived(mobileHudDims ? mobileHudDims.barW : s(920));
	let barH = $derived(mobileHudDims ? mobileHudDims.barH : barW / 6);
	let phoneFonts = $derived(usePhoneHud ? phoneHudFontSizes(barH) : null);
	/** Sharper raster for small Poppins numerals on high-DPI phones */
	let phoneHudValueTextResolution = $derived(usePhoneHud ? 2 : undefined);

	// ── Character positioning (tiers: Mobile S/M/L, Popout S/L — see `viewportLayout.ts`) ──
	let charHeight = $derived(getCharacterHeightCanvas(viewportTier, isPortrait, isPopout, isLaptop, s, vh));
	let charX = $derived(
		characterAnchorX(canvasSizes.width, viewportTier, isPortrait, isPopout, isLaptop, vh, s),
	);
	let charY = $derived(
		isPortrait
			? canvasSizes.height + s(mobileCharAnchorOffsetDesignPx(viewportTier))
			: canvasSizes.height - barH + s(60)
	);

	// ── MAX / WIN word-art sprites (floating) ──
	// Landscape: left of reels. Portrait: MAX → WIN stacked at top (same as before).
	let mobileMW = $derived(mobileMaxWinSpriteHeights(viewportTier, s));
	let mobileStackY = $derived(
		isPortrait ? mobileMaxWinStarStackY(vh, viewportTier, s, mobileMW.h1, mobileMW.h2) : null,
	);
	let maxwinX = $derived(
		isPortrait ? canvasSizes.width / 2
		: boardCanvasX - boardCanvasW / 2 - s(230)
	);
	let maxTextY = $derived(
		isPortrait && mobileStackY
			? mobileStackY.maxY + maxBobY
			: boardCanvasY - s(55) + maxBobY
	);
	let winTextY = $derived(
		isPortrait && mobileStackY
			? mobileStackY.winY + winBobY
			: boardCanvasY + s(30) + winBobY
	);
	/** Landscape laptop/desktop — shared width; heights from PNG aspects (no stretch). */
	let hudWordArtLandscapeW = $derived(isLaptop ? s(232) : s(248));
	let maxwinW = $derived(isPortrait ? mobileMW.w : hudWordArtLandscapeW);
	let maxwinH1 = $derived(
		isPortrait ? mobileMW.h1 : hudWordArtLandscapeW / HUD_WORD_ART_MAX_NATURAL_ASPECT,
	);
	let maxwinH2 = $derived(
		isPortrait ? mobileMW.h2 : hudWordArtLandscapeW / HUD_WORD_ART_WIN_NATURAL_ASPECT,
	);

	// Bottom bar — the NEW HUD BG image includes a square box on the far left for the crown.
	// Image natural aspect ratio 6333:1055 ≈ 6:1. Render at correct proportions.
	// The right ~35% has a darker inset where BET SIZE, spin, info, thunder go.
	let barCX = $derived(canvasSizes.width / 2);
	let barY = $derived(canvasSizes.height - barH / 2 + s(6));

	// Crown position / size: `hudX` (getHudXPositions) — mobile uses barW fractions; desktop barH.
	// Crown hover state
	let crownHovered = $state(false);
	let crownHoverScale = $derived(crownHovered ? (usePhoneHud ? 1.1 : 1.18) : 1.0);

	// Burger hover state
	let burgerHovered = $state(false);

	// Phone HUD: compact typography + tighter vertical stacks so arrows/auto/turbo stay inside chrome
	let spinSize = $derived(
		usePhoneHud
			? Math.min(Math.max(barH * 0.66, 22), Math.min(56, barW * 0.088))
			: s(80),
	);
	let phoneBurgerSize = $derived(
		usePhoneHud ? (burgerHovered ? barH * 0.34 : barH * 0.30) : 0,
	);
	let phoneStakeArrowSize = $derived(usePhoneHud ? Math.min(Math.max(barH * 0.18, 13), 20) : 0);
	let phoneAutoIconSize = $derived(usePhoneHud ? Math.min(Math.max(barH * 0.22, 14), 24) : 0);
	let phoneTurboIconSize = $derived(usePhoneHud ? Math.min(Math.max(barH * 0.20, 13), 22) : 0);
	let phoneStakeArrowOffsetY = $derived(usePhoneHud ? barH * 0.118 : s(18));
	let phoneAutoTurboOffsetY = $derived(usePhoneHud ? barH * 0.148 : s(19));

	// The darker right inset starts at about 65% of the bar width from left
	let darkRightX = $derived(barCX + barW * 0.10);

	let hudIconSize = $derived(s(32));

	// Computed positions for HUD layout
	let barLeftEdge = $derived(barCX - barW / 2);
	let mainBarStart = $derived(barLeftEdge + barH + s(20));
	/** Main HUD row geometry (`viewportLayout.getHudXPositions`). */
	let hudX = $derived(
		getHudXPositions(usePhoneHud, barLeftEdge, barW, barH, mainBarStart, darkRightX, s),
	);

	/** Crown overlay — card size from aspect + height bonus (`CROWN_SELECTOR_CARD_HEIGHT_BONUS_DESIGN_PX` via `s()`). */
	let crownMenuOverlayLayout = $derived.by(() => {
		const compactMenu = usePhoneHud || isPortrait || vw < 540;
		const cw = canvasSizes.width;
		const ch = canvasSizes.height;
		/** `cardH = cardW / ca + bonus`; lower `ca` in constants = taller card, healthier aspect for PNG body copy. */
		const ca = CROWN_SELECTOR_CARD_NATURAL_ASPECT;
		const crownCardExtraH = s(CROWN_SELECTOR_CARD_HEIGHT_BONUS_DESIGN_PX);

		const sizeFromWidth = (w: number, caLocal = ca, extraH = crownCardExtraH) => {
			const cardW = Math.max(8, w);
			const cardH = cardW / caLocal + extraH;
			return { cardW, cardH };
		};

		let cardW: number;
		let cardH: number;
		let cardGap: number;

		if (!compactMenu) {
			cardGap = s(26);
			const columnSlot = (cw - s(44)) / 2 - s(14);
			/** Taller cards (low ca): allow more width so body copy in PNG isn’t cramped. */
			({ cardW, cardH } = sizeFromWidth(Math.min(columnSlot, s(680))));
		} else if (usePhoneHud) {
			cardGap = s(6);
			const maxW = cw - s(8);
			const caPhone = CROWN_SELECTOR_CARD_NATURAL_ASPECT_PHONE;
			const extraPhone = s(CROWN_SELECTOR_CARD_HEIGHT_BONUS_PHONE_DESIGN_PX);
			/** Slightly tighter bottom margin → allow taller pair before width shrink. */
			const stackBudget = Math.max(ch - barH - s(30), cardGap + s(14));
			const minW = Math.max(s(236), cw * 0.66);
			let wFit = Math.min(maxW, cw * 0.978, s(880));
			({ cardW, cardH } = sizeFromWidth(wFit, caPhone, extraPhone));
			while (2 * cardH + cardGap > stackBudget && wFit > minW) {
				wFit -= Math.max(6, cw * 0.011);
				({ cardW, cardH } = sizeFromWidth(wFit, caPhone, extraPhone));
			}
		} else {
			cardGap = s(10);
			const bottomReserve = isPortrait ? barH + s(48) : s(64);
			const stackBudget = Math.max(ch - bottomReserve - s(28), cardGap + s(18));
			const minW = Math.max(s(240), cw * 0.6);
			let wFit = Math.min(cw - s(10), cw * 0.93, s(800));
			({ cardW, cardH } = sizeFromWidth(wFit));
			while (2 * cardH + cardGap > stackBudget && wFit > minW) {
				wFit -= Math.max(6, cw * 0.011);
				({ cardW, cardH } = sizeFromWidth(wFit));
			}
		}

		let btnW: number;
		if (!compactMenu) {
			btnW = Math.min(cardW * 0.64, s(268));
		} else if (usePhoneHud) {
			btnW = Math.min(cardW * 0.72, s(380));
		} else {
			btnW = Math.min(cardW * 0.58, s(300));
		}
		const btnH = btnW / CROWN_MENU_ACTIVATE_BTN_NATURAL_ASPECT;

		/* Larger frac → button sits higher in card; extra frac nudges Max Win / Buy Bonus CTAs up */
		const btnPadFrac = !compactMenu ? 0.118 : usePhoneHud ? 0.152 : 0.135;
		const btnCenterY =
			cardH / 2 -
			btnH / 2 -
			cardH * (btnPadFrac + CROWN_MENU_BTN_EXTRA_UP_FRAC);

		const btnLabelSize = compactMenu ? (usePhoneHud ? s(28) : s(18)) : s(17);

		const cmX = cw / 2;
		const cmY = ch / 2 - (compactMenu ? (usePhoneHud ? s(20) : s(14)) : s(40));
		const card1Y = compactMenu ? cmY - cardH / 2 - cardGap / 2 : cmY;
		const card2Y = compactMenu ? cmY + cardH / 2 + cardGap / 2 : cmY;
		const card1X = compactMenu ? cmX : cmX - cardW / 2 - cardGap / 2;
		const card2X = compactMenu ? cmX : cmX + cardW / 2 + cardGap / 2;

		return {
			compactMenu,
			cardW,
			cardH,
			cardGap,
			btnW,
			btnH,
			btnCenterY,
			btnLabelSize,
			cmX,
			cmY,
			card1X,
			card2X,
			card1Y,
			card2Y,
		};
	});

	/** 1-based spin index from `updateFreeSpin` (1…N). Countdown N-1…0 (e.g. 10 spins → 9…0). Clamped so it never goes negative. */
	let freeSpinScatterCountdown = $derived.by(() => {
		if (!isFreeSpinMode || freeSpinTotal < 1) return null;
		const tot = freeSpinTotal;
		const c = freeSpinCurrent;
		if (c == null || c < 1) return Math.max(0, tot - 1);
		return Math.max(0, tot - Math.min(c, tot));
	});
	// Portrait: beside character on the left at torso height (feet-level Y sat inside HUD / fold).
	let scatterCountX = $derived(isPortrait ? charX - charHeight * 0.42 : charX);
	let scatterCountY = $derived(
		isPortrait ? charY - charHeight * 0.46 : charY + s(14),
	);
	let showFreeSpinCountdown = $derived(
		isFreeSpinMode && freeSpinTotal > 0 && freeSpinScatterCountdown != null
	);
	/** Larger on phone HUD — reference logo asset is square */
	let hudLogoSize = $derived(usePhoneHud ? Math.min(Math.max(vw * 0.21, s(158)), s(205)) : s(115));
	/** Volume / mute — larger touch target on phone HUD (~2.5× desktop) */
	let volumeIconSize = $derived(usePhoneHud ? s(118) : s(46));
</script>

<!-- Spacebar to spin -->
<OnHotkey hotkey="Space" onpress={handleSpin} />

<!-- -- BACKGROUND ---------------------------------------------------------- -->
<Sprite
	key="gameBackground"
	anchor={{ x: 0.5, y: 0.5 }}
	x={canvasSizes.width / 2}
	y={canvasSizes.height / 2}
	width={canvasSizes.width}
	height={canvasSizes.height}
	zIndex={-10}
/>

<!-- -- STARS OVERLAY ------------------------------------------------------- -->
<Sprite
	key="gameStarsOverlay"
	anchor={{ x: 0.5, y: 0.5 }}
	x={canvasSizes.width / 2}
	y={canvasSizes.height / 2}
	width={canvasSizes.width}
	height={canvasSizes.height}
	alpha={0.3}
	zIndex={5}
/>

<!-- -- MAX / WIN icons (left of reels, stacked) --------------------------- -->
<!-- Maxwin 1.png = "MAX" word  (1608x544 ? ratio 2.96:1) — floating animation -->
<Sprite
	key="gameMaxwin1"
	anchor={{ x: 0.5, y: 0.5 }}
	x={maxwinX}
	y={maxTextY}
	rotation={maxRot}
	width={maxwinW}
	height={maxwinH1}
	zIndex={isPortrait ? 102 : 15}
/>
<!-- Maxwin 2.png = "WIN" word  (1264x548 ? ratio 2.31:1) — floating animation -->
<Sprite
	key="gameMaxwin2"
	anchor={{ x: 0.5, y: 0.5 }}
	x={maxwinX}
	y={winTextY}
	rotation={winRot}
	width={maxwinW}
	height={maxwinH2}
	zIndex={isPortrait ? 102 : 15}
/>

<!-- Frame is rendered by BoardFrame.svelte inside MainContainer -->

<!-- -- CHARACTER (right side) — MP4 with green screen chroma key ---------- -->
<CharacterVideo
	anchor={{ x: 0.5, y: 1.0 }}
	x={charX}
	y={charY}
	height={charHeight}
	zIndex={80}
/>

<!-- Free spin scatter-style countdown 9…0 (no base-game S counter) -->
{#if showFreeSpinCountdown}
	<Container x={scatterCountX} y={scatterCountY} zIndex={200}>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			text={String(freeSpinScatterCountdown)}
			style={{
				fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Arial Black", sans-serif',
				fontSize: isPortrait ? s(145) : s(68),
				fontWeight: '900',
				fill: 0xffe8a0,
				stroke: { color: 0x1a0a2e, width: isPortrait ? 16 : 7 },
			}}
		/>
	</Container>
{/if}
{#if isFreeSpinMode}
	{#if freeSpinRetriggerMsg}
		<Container
			x={charX}
			y={charY + s(50)}
			zIndex={201}
		>
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				text={freeSpinRetriggerMsg}
				style={{
					fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
					fontSize: s(12),
					fontWeight: '900',
					fill: 0x7aff7a,
					letterSpacing: 1,
					dropShadow: { color: 0x000000, blur: 6, distance: 2, alpha: 0.8 },
				}}
			/>
		</Container>
	{/if}
{/if}

<!-- -- R LOGO (top-right corner) — 452x452 square -------------------------- -->
<Sprite
	key="gameLogo"
	anchor={{ x: 1.0, y: 0.0 }}
	x={canvasSizes.width - s(10)}
	y={s(10)}
	width={hudLogoSize}
	height={hudLogoSize}
	zIndex={90}
/>

<!-- -- VOLUME button (top-left) ------------------------------------------- -->
<Sprite
	key="gameVolumeIcon"
	anchor={{ x: 0, y: 0 }}
	x={s(10)}
	y={s(10)}
	width={volumeIconSize}
	height={volumeIconSize}
	zIndex={95}
	eventMode="static"
	cursor="pointer"
	tint={muted ? 0x888888 : 0xffffff}
	onpointerup={() => { muted = audioManager.toggleMute(); }}
/>

<!-- -- NEW HUD BOTTOM BAR --------------------------------------------------- -->
<!-- New HUD BG: [Crown] | ☰ BALANCE WIN | dark: STAKE ↑↓ | SPIN | AUTO (autoplay art) / TURBO -->

<!-- Control Panel BG (full HUD image with built-in crown box) -->
<Sprite
	key="hudControlPanelBg"
	anchor={{ x: 0.5, y: 0.5 }}
	x={barCX}
	y={barY}
	width={barW}
	height={barH}
	zIndex={91}
/>

<!-- Crown button icon — placed inside the built-in left box of the HUD BG (bouncing + hover enlarge) -->
<Container
	x={hudX.crownCenterX}
	y={barY + crownBounceY}
	zIndex={96}
	scale={{ x: crownBounceScale * crownHoverScale, y: crownBounceScale * crownHoverScale }}
	rotation={crownBounceRot}
>
	<Sprite
		key="hudCrownButton"
		anchor={{ x: 0.5, y: 0.5 }}
		width={hudX.crownSize}
		height={hudX.crownSize}
		eventMode={spinning || disabled ? 'none' : 'static'}
		cursor={spinning || disabled ? 'default' : 'pointer'}
		alpha={spinning || disabled ? 0.5 : 1}
		onpointerover={() => { crownHovered = true; }}
		onpointerout={() => { crownHovered = false; }}
		onpointerup={() => {
			if (!spinning && !disabled) {
				audioManager.playButtonClick();
				crownMenuOpen = !crownMenuOpen;
				betPopupOpen = false;
				infoOpen = false;
			}
		}}
	/>
</Container>

<!-- Burger — opens Game Info (rules) -->
<Sprite
	key="hudBurgerIcon"
	anchor={{ x: 0.5, y: 0.5 }}
	x={hudX.burgerX}
	y={barY}
	width={usePhoneHud ? phoneBurgerSize : burgerHovered ? s(42) : s(38)}
	height={usePhoneHud ? phoneBurgerSize : burgerHovered ? s(42) : s(38)}
	zIndex={96}
	eventMode="static"
	cursor="pointer"
	tint={0xffffff}
	onpointerover={() => { burgerHovered = true; }}
	onpointerout={() => { burgerHovered = false; }}
	onpointerup={() => {
		audioManager.playButtonClick();
		infoOpen = !infoOpen;
		infoScrollY = 0;
		betPopupOpen = false;
		crownMenuOpen = false;
	}}
/>

<!-- BALANCE label + value (left section of main bar) -->
<Text
	anchor={{ x: 0.5, y: 1.0 }}
	x={hudX.balanceX}
	y={barY - (usePhoneHud ? barH * 0.036 : s(4))}
	text="BALANCE"
	style={{
		fontFamily: 'Poppins',
		fontSize: phoneFonts?.label ?? s(13),
		fontWeight: '600',
		fill: 0x999999,
		letterSpacing: 1,
	}}
	zIndex={96}
/>
<Text
	anchor={{ x: 0.5, y: 0 }}
	x={hudX.balanceX}
	y={barY + (usePhoneHud ? barH * 0.024 : s(2))}
	text={formatCurrency(balance)}
	resolution={phoneHudValueTextResolution}
	style={{
		fontFamily: 'Poppins',
		fontSize: phoneFonts?.value ?? s(19),
		fontWeight: '900',
		fill: isBalanceAnimating ? COLORS.maxWin : 0xffffff,
		dropShadow: { color: 0x000000, blur: 2, distance: 1, alpha: 0.5 },
	}}
	zIndex={96}
/>

<!-- WIN label + value (center of main bar) — TOTAL = cumulative round win incl. cascades -->
<Text
	anchor={{ x: 0.5, y: 1.0 }}
	x={hudX.winX}
	y={barY - (usePhoneHud ? barH * 0.036 : s(4))}
	text="WIN"
	style={{
		fontFamily: 'Poppins',
		fontSize: phoneFonts?.label ?? s(13),
		fontWeight: '600',
		fill: 0x999999,
		letterSpacing: 1,
	}}
	zIndex={96}
/>
<Text
	anchor={{ x: 0.5, y: 0 }}
	x={hudX.winX}
	y={barY + (usePhoneHud ? barH * 0.024 : s(2))}
	text={formatCurrency(totalWin)}
	resolution={phoneHudValueTextResolution}
	style={{
		fontFamily: 'Poppins',
		fontSize: phoneFonts?.value ?? s(19),
		fontWeight: '900',
		fill: totalWin > 0 ? COLORS.maxWin : 0xffffff,
		dropShadow: { color: 0x000000, blur: 2, distance: 1, alpha: 0.5 },
	}}
	zIndex={96}
/>

<!-- ── RIGHT DARK AREA: STAKE + arrows → SPIN → info / thunder ──────── -->

<!-- STAKE label + value (inside darker right area) -->
<Text
	anchor={{ x: 0.5, y: 1.0 }}
	x={hudX.stakeX}
	y={barY - (usePhoneHud ? barH * 0.036 : s(4))}
	text="STAKE"
	style={{
		fontFamily: 'Poppins',
		fontSize: phoneFonts?.label ?? s(13),
		fontWeight: '600',
		fill: 0x999999,
		letterSpacing: 1,
	}}
	zIndex={96}
/>
<Text
	anchor={{ x: 0.5, y: 0 }}
	x={hudX.stakeX}
	y={barY + (usePhoneHud ? barH * 0.024 : s(2))}
	text={formatCurrency(isMaxwinMode ? spinCost : betAmount)}
	resolution={phoneHudValueTextResolution}
	style={{
		fontFamily: 'Poppins',
		fontSize: phoneFonts?.value ?? s(19),
		fontWeight: '900',
		fill: isMaxwinMode ? 0xffd700 : 0xffffff,
		dropShadow: { color: 0x000000, blur: 2, distance: 1, alpha: 0.5 },
	}}
	zIndex={96}
/>

<!-- Bet UP arrow (right of bet value text) — opens bet popup -->
<Sprite
	key="hudUpArrow"
	anchor={{ x: 0.5, y: 0.5 }}
	x={hudX.stakeArrowsX}
	y={barY - (usePhoneHud ? phoneStakeArrowOffsetY : s(18))}
	width={usePhoneHud ? phoneStakeArrowSize : s(24)}
	height={usePhoneHud ? phoneStakeArrowSize : s(24)}
	zIndex={96}
	eventMode={spinning ? 'none' : 'static'}
	cursor="pointer"
	alpha={spinning ? 0.3 : 1}
	tint={upPressed ? 0x999999 : 0xffffff}
	onpointerdown={() => { upPressed = true; }}
	onpointerup={() => { upPressed = false; audioManager.playButtonClick(); betPopupOpen = !betPopupOpen; crownMenuOpen = false; infoOpen = false; }}
	onpointerleave={() => { upPressed = false; }}
/>
<!-- Tap anywhere to continue out of scatter (after intro); same as spin, not spin-only -->
{#if scatterSpinGlow}
	<Graphics
		draw={(g) => {
			g.rect(0, 0, canvasSizes.width, canvasSizes.height);
			g.fill({ color: 0x0a0a12, alpha: 0.15 });
		}}
		zIndex={268}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			if (scatterSpinResolver) {
				audioManager.playButtonClick();
				const r = scatterSpinResolver;
				scatterSpinResolver = null;
				r();
			}
		}}
	/>
{/if}
<!-- Bet DOWN arrow — opens bet popup -->
<Sprite
	key="hudDownArrow"
	anchor={{ x: 0.5, y: 0.5 }}
	x={hudX.stakeArrowsX}
	y={barY + (usePhoneHud ? phoneStakeArrowOffsetY : s(18))}
	width={usePhoneHud ? phoneStakeArrowSize : s(24)}
	height={usePhoneHud ? phoneStakeArrowSize : s(24)}
	zIndex={96}
	eventMode={spinning ? 'none' : 'static'}
	cursor="pointer"
	alpha={spinning ? 0.3 : 1}
	tint={downPressed ? 0x999999 : 0xffffff}
	onpointerdown={() => { downPressed = true; }}
	onpointerup={() => { downPressed = false; audioManager.playButtonClick(); betPopupOpen = !betPopupOpen; crownMenuOpen = false; infoOpen = false; }}
	onpointerleave={() => { downPressed = false; }}
/>

<!-- SPIN button — Large circular button (inside darker right area, with idle rotation + yellow pulse) -->
<Container
	x={hudX.spinX}
	y={barY}
	zIndex={100}
	scale={{ x: spinPulseScale, y: spinPulseScale }}
>
	<!-- Yellow pulse ring on click -->
	{#if spinClickAlpha > 0}
		<Graphics
			draw={(g) => {
				const r = spinSize / 2 + spinClickRing;
				g.circle(0, 0, r);
				g.stroke({ width: 3, color: 0xffe066, alpha: spinClickAlpha });
			}}
		/>
	{/if}
	{#if scatterSpinGlow}
		{@const shimmerAlpha = 0.6 + Math.sin(scatterGlowFrame * 0.25) * 0.4}
		<Graphics
			draw={(g) => {
				const r = spinSize / 2;
				g.circle(0, 0, r + s(6));
				g.fill({ color: 0xaaddff, alpha: shimmerAlpha * 0.25 });
				g.circle(0, 0, r + s(3));
				g.fill({ color: 0xeeffff, alpha: shimmerAlpha * 0.15 });
				g.circle(0, 0, r + s(1));
				g.stroke({ width: 3, color: 0xffffff, alpha: shimmerAlpha * 0.8 });
			}}
		/>
	{:else if !spinning && !disabled && !insufficientBalance}
		<Graphics
			draw={(g) => {
				g.circle(0, 0, spinSize / 2 + s(4));
				g.fill({ color: 0xffffff, alpha: spinPulseGlow * 0.15 });
				g.circle(0, 0, spinSize / 2 + s(2));
				g.stroke({ width: 2, color: 0xffffff, alpha: spinPulseGlow * 0.5 });
			}}
		/>
	{/if}
	<Sprite
		key="hudSpinIcon"
		anchor={{ x: 0.5, y: 0.5 }}
		width={spinSize}
		height={spinSize}
		rotation={spinIdleRotation}
		alpha={scatterSpinGlow ? 1 : (spinning || disabled || insufficientBalance ? 0.4 : 1)}
		tint={scatterSpinGlow ? 0xccddff : 0xffffff}
		eventMode="static"
		cursor={scatterSpinGlow ? 'pointer' : (spinning || disabled || insufficientBalance ? 'not-allowed' : 'pointer')}
		onpointerup={handleSpin}
	/>
</Container>

<!-- AUTO (autoplay art) — same stack position as the old info icon; opens confirm, then auto rounds -->
<Sprite
	key="hudAutoplayIcon"
	anchor={{ x: 0.5, y: 0.5 }}
	x={hudX.autoTurboX}
	y={barY - (usePhoneHud ? phoneAutoTurboOffsetY : s(19))}
	width={usePhoneHud ? phoneAutoIconSize : s(34)}
	height={usePhoneHud ? phoneAutoIconSize : s(34)}
	zIndex={96}
	tint={autoSpinActive ? 0xffd050 : (autoHudPressed ? 0x999999 : 0xffffff)}
	eventMode="static"
	cursor="pointer"
	onpointerdown={() => { autoHudPressed = true; }}
	onpointerup={() => {
		autoHudPressed = false;
		handleAutoSpin();
	}}
	onpointerleave={() => { autoHudPressed = false; }}
/>

<!-- LIGHTNING / TURBO button (below info, more vertical spacing) -->
<Sprite
	key="hudLightningIcon"
	anchor={{ x: 0.5, y: 0.5 }}
	x={hudX.autoTurboX}
	y={barY + (usePhoneHud ? phoneAutoTurboOffsetY : s(19))}
	width={usePhoneHud ? phoneTurboIconSize : s(28)}
	height={usePhoneHud ? phoneTurboIconSize : s(28)}
	zIndex={96}
	tint={turbo ? 0xff6eb4 : 0xffffff}
	eventMode="static"
	cursor="pointer"
	onpointerup={handleTurbo}
/>

<!-- ── CROWN MENU OVERLAY (Max Win + Buy Bonus selector) ─────────────────── -->
{#if crownMenuOpen && !spinning}
{@const cm = crownMenuOverlayLayout}
<!-- Dimmed backdrop (semi-transparent, no black box behind cards) -->
<Graphics
	draw={(g) => {
		g.rect(0, 0, canvasSizes.width, canvasSizes.height);
		g.fill({ color: 0x000000, alpha: 0.45 });
	}}
	zIndex={642}
	eventMode="static"
	onpointerup={() => { crownMenuOpen = false; }}
/>

<!-- MAX WIN Card — portrait: stacked; landscape: side by side -->
<Container x={cm.card1X} y={cm.card1Y} zIndex={645} eventMode="static">
	<Sprite
		key="crownMenuMaxWinCard"
		anchor={{ x: 0.5, y: 0.5 }}
		width={cm.cardW}
		height={cm.cardH}
	/>
	<!-- ACTIVATE button (gold/yellow) — inside card -->
	{#if isMaxwinMode}
	<!-- Already in Max Win mode — show DEACTIVATE -->
	<Graphics
		y={cm.btnCenterY}
		draw={(g) => {
			g.roundRect(-cm.btnW/2, -cm.btnH/2, cm.btnW, cm.btnH, s(8));
			g.fill({ color: 0x553355 });
			g.roundRect(-cm.btnW/2, -cm.btnH/2, cm.btnW, cm.btnH, s(8));
			g.stroke({ width: 2, color: 0xff6eb4, alpha: 0.8 });
		}}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			audioManager.playButtonClick();
			crownMenuOpen = false;
			stateBet.activeBetModeKey = 'BASE';
			context.eventEmitter.broadcast({ type: 'maxwinModeExit' });
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={cm.btnCenterY}
		text="DEACTIVATE"
		style={{ fontFamily: 'Poppins', fontSize: cm.btnLabelSize, fontWeight: '900', fill: 0xff6eb4, letterSpacing: 2 }}
		eventMode="none"
	/>
	{:else}
	<Sprite
		key="crownMenuMaxWinBtn"
		anchor={{ x: 0.5, y: 0.5 }}
		y={cm.btnCenterY}
		width={cm.btnW}
		height={cm.btnH}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			audioManager.playButtonClick();
			crownMenuOpen = false;
			stateBet.activeBetModeKey = 'MAXWIN';
			showMaxwinStake = true;
			context.eventEmitter.broadcast({ type: 'maxwinModeEnter' });
		}}
	/>
	{/if}
</Container>

<!-- BUY BONUS Card — portrait: below Max Win card -->
<Container x={cm.card2X} y={cm.card2Y} zIndex={645} eventMode="static" alpha={isMaxwinMode ? 0.4 : 1}>
	<Sprite
		key="crownMenuBuyBonusCard"
		anchor={{ x: 0.5, y: 0.5 }}
		width={cm.cardW}
		height={cm.cardH}
	/>
	<Sprite
		key="crownMenuBuyBonusBtn"
		anchor={{ x: 0.5, y: 0.5 }}
		y={cm.btnCenterY}
		width={cm.btnW}
		height={cm.btnH}
		eventMode="static"
		cursor={isMaxwinMode ? 'default' : 'pointer'}
		onpointerup={() => {
			if (isMaxwinMode) return;
			audioManager.playButtonClick();
			crownMenuOpen = false;
			buyBonusPanelOpen = true;
		}}
	/>
</Container>

{/if}

<!-- ── BUY BONUS PANEL (slides up from bottom above HUD) ──────────────── -->
{#if buyBonusPanelOpen && !spinning}
{@const panelW = usePhoneHud ? Math.min(canvasSizes.width * 0.96, s(760)) : isPortrait ? Math.min(canvasSizes.width * 0.94, s(720)) : s(520)}
{@const bbPad = s(usePhoneHud ? 14 : isPortrait ? 12 : 10)}
{@const arrowBtnSize = s(usePhoneHud ? 40 : isPortrait ? 46 : 40)}
{@const bbArrowInset = Math.min(s(usePhoneHud ? 42 : 40), panelW * 0.11)}
{@const bbTitleFs = usePhoneHud ? modalFontPx(18.5, 0.024, 0.034) : s(isPortrait ? 23 : 18)}
{@const bbCostFs = usePhoneHud ? modalFontPx(13.5, 0.02, 0.029) : s(isPortrait ? 18 : 15)}
{@const bbBetFs = usePhoneHud ? modalFontPx(11, 0.019, 0.027) : s(isPortrait ? 13 : 11)}
{@const bbGoFs = usePhoneHud ? modalFontPx(14.5, 0.022, 0.032) : s(isPortrait ? 20 : 17)}
{@const bbTitleLine = bbTitleFs * 1.22}
{@const bbCostLine = bbCostFs * 1.2}
{@const bbBetLine = bbBetFs * 1.2}
{@const bbCostRowH = Math.max(arrowBtnSize, bbCostLine)}
{@const bbGoBtnW = s(usePhoneHud ? 104 : isPortrait ? 102 : 88)}
{@const bbGoBtnH = s(usePhoneHud ? 40 : isPortrait ? 38 : 32)}
{@const bbGapTitleCost = s(usePhoneHud ? 10 : 8)}
{@const bbGapCostBet = s(usePhoneHud ? 6 : 5)}
{@const bbGapBetGo = s(usePhoneHud ? 11 : 9)}
{@const panelInnerH =
	bbTitleLine +
	bbGapTitleCost +
	bbCostRowH +
	bbGapCostBet +
	bbBetLine +
	bbGapBetGo +
	bbGoBtnH}
{@const panelH = bbPad * 2 + panelInnerH}
{@const panelX = canvasSizes.width / 2}
{@const panelY = barY - barH / 2 - panelH / 2 - s(usePhoneHud ? 26 : isPortrait ? 22 : 14)}
{@const panelTop = panelY - panelH / 2}
{@const bbTitleY = panelTop + bbPad + bbTitleLine / 2}
{@const bbCostRowY = bbTitleY + bbTitleLine / 2 + bbGapTitleCost + bbCostRowH / 2}
{@const bbBetY = bbCostRowY + bbCostRowH / 2 + bbGapCostBet + bbBetLine / 2}
{@const bbGoY = bbBetY + bbBetLine / 2 + bbGapBetGo + bbGoBtnH / 2}
{@const bbBetLevels = stateConfig.betAmountOptions.length > 0 ? stateConfig.betAmountOptions : [1]}
{@const bbCurrentIndex = bbBetLevels.findIndex((l) => Math.abs(l - stateBet.betAmount) < 0.001)}
{@const bbAtMin = bbCurrentIndex <= 0}
{@const bbAtMax = bbCurrentIndex >= bbBetLevels.length - 1}
{@const bbTotalCost = stateBet.betAmount * 100}
{@const bbCostLabel = numberToCurrencyString(bbTotalCost)}
{@const bbInsufficientBalance = stateBet.balanceAmount < bbTotalCost}
<!-- Dark panel background -->
<Graphics
	x={panelX}
	y={panelY}
	zIndex={280}
	draw={(g) => {
		g.roundRect(-panelW / 2, -panelH / 2, panelW, panelH, s(16));
		g.fill({ color: 0x0d0818, alpha: 0.95 });
		g.roundRect(-panelW / 2, -panelH / 2, panelW, panelH, s(16));
		g.stroke({ width: 2, color: 0x332244, alpha: 0.8 });
	}}
	eventMode="static"
/>
<!-- Down arrow button (decrease cost) -->
<Sprite
	key="hudDownArrow"
	anchor={{ x: 0.5, y: 0.5 }}
	x={panelX - panelW / 2 + bbArrowInset}
	y={bbCostRowY}
	width={arrowBtnSize}
	height={arrowBtnSize}
	zIndex={281}
	eventMode="static"
	cursor={bbAtMin ? 'default' : 'pointer'}
	alpha={bbAtMin ? 0.3 : 1}
	onpointerup={() => {
		if (bbAtMin) return;
		audioManager.playButtonClick();
		stateBet.betAmount = bbBetLevels[bbCurrentIndex - 1];
	}}
/>
<!-- BONUS title (all white, no "BUY") -->
<Text
	x={panelX}
	y={bbTitleY}
	anchor={{ x: 0.5, y: 0.5 }}
	text="BONUS"
	zIndex={281}
	style={{ fontFamily: 'Poppins', fontSize: bbTitleFs, fontWeight: '900', fill: 0xffffff, letterSpacing: 3 }}
	resolution={phoneHudValueTextResolution}
/>
<!-- Cost + Bet display -->
<Text
	x={panelX}
	y={bbCostRowY}
	anchor={{ x: 0.5, y: 0.5 }}
	text={`COST: ${bbCostLabel}`}
	zIndex={281}
	style={{ fontFamily: 'Poppins', fontSize: bbCostFs, fontWeight: '900', fill: 0xffd700, letterSpacing: 1 }}
	resolution={phoneHudValueTextResolution}
/>
<Text
	x={panelX}
	y={bbBetY}
	anchor={{ x: 0.5, y: 0.5 }}
	text={`${baseAmountLineLabel}: ${numberToCurrencyString(stateBet.betAmount)}`}
	zIndex={281}
	style={{ fontFamily: 'Poppins', fontSize: bbBetFs, fontWeight: '600', fill: 0x888899 }}
	resolution={phoneHudValueTextResolution}
/>
<!-- Up arrow button (increase cost) -->
<Sprite
	key="hudUpArrow"
	anchor={{ x: 0.5, y: 0.5 }}
	x={panelX + panelW / 2 - bbArrowInset}
	y={bbCostRowY}
	width={arrowBtnSize}
	height={arrowBtnSize}
	zIndex={281}
	eventMode="static"
	cursor={bbAtMax ? 'default' : 'pointer'}
	alpha={bbAtMax ? 0.3 : 1}
	onpointerup={() => {
		if (bbAtMax) return;
		audioManager.playButtonClick();
		stateBet.betAmount = bbBetLevels[bbCurrentIndex + 1];
	}}
/>
<!-- GO button -->
<Container
	x={panelX}
	y={bbGoY}
	zIndex={281}
	eventMode="static"
	cursor={bbInsufficientBalance ? 'default' : 'pointer'}
	alpha={bbInsufficientBalance ? 0.4 : 1}
	onpointerup={() => {
		if (bbInsufficientBalance) return;
		audioManager.playButtonClick();
		showBonusFeatureConfirm = true;
	}}
>
	<Graphics
		draw={(g) => {
			g.roundRect(-bbGoBtnW / 2, -bbGoBtnH / 2, bbGoBtnW, bbGoBtnH, s(10));
			g.fill({ color: 0x22b14c });
			g.stroke({ width: 2, color: 0x44ff88 });
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		text="GO"
		style={{ fontFamily: 'Poppins', fontSize: bbGoFs, fontWeight: '900', fill: 0xffffff, letterSpacing: 2 }}
		resolution={phoneHudValueTextResolution}
	/>
</Container>
<!-- X close button (larger, more visible) -->
<Container
	x={panelX + panelW / 2 - s(16)}
	y={panelTop + s(16)}
	zIndex={282}
	eventMode="static"
	cursor="pointer"
	onpointerup={() => {
		audioManager.playButtonClick();
		buyBonusPanelOpen = false;
		showBonusFeatureConfirm = false;
	}}
>
	<Graphics
		draw={(g) => {
			g.circle(0, 0, s(14));
			g.fill({ color: 0x000000, alpha: 0.001 });
			const sz = s(7);
			g.moveTo(-sz, -sz); g.lineTo(sz, sz);
			g.moveTo(sz, -sz); g.lineTo(-sz, sz);
			g.stroke({ width: 3, color: 0xffffff, alpha: 0.9 });
		}}
	/>
</Container>
{/if}

<!-- -- BONUS FEATURE (100×) SECOND CONFIRMATION (high cost multiplier) -- -->
{#if showBonusFeatureConfirm && !spinning}
{@const confirmCost = numberToCurrencyString(stateBet.betAmount * 100)}
{@const confirmBase = numberToCurrencyString(stateBet.betAmount)}
{@const cfmW = usePhoneHud ? Math.min(canvasSizes.width * 0.94, Math.max(s(520), vw * 0.9)) : isPortrait ? Math.min(canvasSizes.width * 0.9, s(400)) : s(340)}
{@const cfmH = usePhoneHud ? s(352) : isPortrait ? s(260) : s(210)}
{@const cfmTitleFs = usePhoneHud ? phoneModalPx(26, 0.068) : s(isPortrait ? 20 : 16)}
{@const cfmBodyFs = usePhoneHud ? phoneModalPx(20, 0.048) : s(isPortrait ? 14 : 11)}
{@const cfmBtnFs = usePhoneHud ? phoneModalPx(21, 0.054) : s(isPortrait ? 17 : 14)}
{@const cfmBtnW = usePhoneHud ? s(148) : s(128)}
{@const cfmBtnH = usePhoneHud ? s(48) : s(40)}
{@const cfmX = canvasSizes.width / 2}
{@const cfmY = canvasSizes.height / 2}
<Graphics
	draw={(g) => {
		g.rect(0, 0, canvasSizes.width, canvasSizes.height);
		g.fill({ color: 0x000000, alpha: 0.5 });
	}}
	zIndex={285}
	eventMode="static"
	onpointerup={() => { showBonusFeatureConfirm = false; }}
/>
<Container x={cfmX} y={cfmY} zIndex={288} eventMode="static">
	<Graphics
		draw={(g) => {
			g.roundRect(-cfmW / 2, -cfmH / 2, cfmW, cfmH, s(16));
			g.fill({ color: 0x0d0618, alpha: 0.98 });
			g.roundRect(-cfmW / 2, -cfmH / 2, cfmW, cfmH, s(16));
			g.stroke({ width: 2, color: 0x44aaff, alpha: 0.7 });
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={-cfmH / 2 + s(36)}
		text="CONFIRM FEATURE"
		style={{ fontFamily: 'Poppins', fontSize: cfmTitleFs, fontWeight: '900', fill: 0x88ddff, letterSpacing: 1 }}
		resolution={phoneHudValueTextResolution}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={-s(8)}
		text={isSocialCasino
			? `This feature has an entry of ${confirmCost} (100× your play amount, base ${confirmBase}).`
			: `This feature costs ${confirmCost} (100× your stake, base ${confirmBase}).`}
		style={{
			fontFamily: 'Poppins',
			fontSize: cfmBodyFs,
			fontWeight: '600',
			fill: 0xccdde8,
			align: 'center',
			wordWrap: true,
			wordWrapWidth: cfmW - s(36),
			lineHeight: usePhoneHud ? phoneModalPx(26, 0.062) : s(18),
		}}
		resolution={phoneHudValueTextResolution}
	/>
	<Graphics
		x={-cfmW / 4 - s(8)}
		y={cfmH / 2 - s(44)}
		draw={(g) => {
			g.roundRect(-cfmBtnW / 2, -cfmBtnH / 2, cfmBtnW, cfmBtnH, s(8));
			g.fill({ color: 0x228844 });
		}}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			if (stateBet.balanceAmount < stateBet.betAmount * 100) return;
			audioManager.playButtonClick();
			stateBonus.selectedBetModeKey = 'BONUS';
			stateBet.activeBetModeKey = 'BONUS';
			context.eventEmitter.broadcast({ type: 'bet' });
			buyBonusPanelOpen = false;
			showBonusFeatureConfirm = false;
		}}
	/>
	<Text
		x={-cfmW / 4 - s(8)}
		y={cfmH / 2 - s(44)}
		anchor={{ x: 0.5, y: 0.5 }}
		text="CONFIRM"
		style={{ fontFamily: 'Poppins', fontSize: cfmBtnFs, fontWeight: '800', fill: 0xffffff }}
		eventMode="none"
		resolution={phoneHudValueTextResolution}
	/>
	<Graphics
		x={cfmW / 4 + s(8)}
		y={cfmH / 2 - s(44)}
		draw={(g) => {
			g.roundRect(-cfmBtnW / 2, -cfmBtnH / 2, cfmBtnW, cfmBtnH, s(8));
			g.fill({ color: 0x1a0a1a });
			g.roundRect(-cfmBtnW / 2, -cfmBtnH / 2, cfmBtnW, cfmBtnH, s(8));
			g.stroke({ width: 1, color: 0x554466, alpha: 0.8 });
		}}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			showBonusFeatureConfirm = false;
		}}
	/>
	<Text
		x={cfmW / 4 + s(8)}
		y={cfmH / 2 - s(44)}
		anchor={{ x: 0.5, y: 0.5 }}
		text="CANCEL"
		style={{ fontFamily: 'Poppins', fontSize: cfmBtnFs, fontWeight: '700', fill: 0xaaaacc }}
		eventMode="none"
		resolution={phoneHudValueTextResolution}
	/>
</Container>
{/if}

<!-- -- INSUFFICIENT BALANCE MESSAGE ----------------------------------------- -->
{#if showInsufficientMsg}
{@const ibClamp = usePhoneHud || isPortrait}
{@const ibW = ibClamp ? Math.min(vw * 0.88, s(400)) : Math.min(Math.max(vw * 0.36, s(260)), s(400))}
{@const ibPad = s(ibClamp ? 18 : 14)}
{@const ibGap = s(ibClamp ? 12 : 10)}
{@const ibTitleFs = ibClamp ? modalFontPx(17, 0.026, 0.038) : s(15)}
{@const ibBodyFs = ibClamp ? modalFontPx(12.5, 0.022, 0.032) : s(12)}
{@const ibBodyLh = Math.round(ibBodyFs * 1.48)}
{@const ibTitleBlock = ibTitleFs * 1.28}
{@const ibBodyBlock = ibBodyLh * 3}
{@const ibH = ibPad * 2 + ibTitleBlock + ibGap + ibBodyBlock}
{@const ibTop = -ibH / 2 + ibPad}
{@const ibBodyTop = ibTop + ibTitleBlock + ibGap}
{@const ibX = canvasSizes.width / 2}
{@const ibY = canvasSizes.height / 2}
<!-- Dimmed backdrop -->
<Graphics
	draw={(g) => {
		g.rect(0, 0, canvasSizes.width, canvasSizes.height);
		g.fill({ color: 0x000000, alpha: 0.45 });
	}}
	zIndex={290}
	eventMode="static"
	onpointerup={() => {
		showInsufficientMsg = false;
	}}
/>
<Container x={ibX} y={ibY} zIndex={295} eventMode="static">
	<Graphics
		draw={(g) => {
			g.roundRect(-ibW / 2, -ibH / 2, ibW, ibH, s(ibClamp ? 18 : 14));
			g.fill({ color: 0x1a0a20, alpha: 0.97 });
			g.roundRect(-ibW / 2, -ibH / 2, ibW, ibH, s(ibClamp ? 18 : 14));
			g.stroke({ width: 2.5, color: 0xff3355, alpha: 0.9 });
		}}
		eventMode="static"
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={ibTop}
		text={insufficientTitle}
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: ibTitleFs,
			fontWeight: '800',
			fill: 0xff4466,
			letterSpacing: 0.5,
			align: 'center',
			wordWrap: true,
			wordWrapWidth: ibW - s(28),
		}}
		resolution={ibClamp ? phoneHudValueTextResolution : undefined}
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={ibBodyTop}
		text={insufficientBody}
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: ibBodyFs,
			fontWeight: '600',
			fill: 0xdde8f5,
			align: 'center',
			wordWrap: true,
			wordWrapWidth: ibW - s(28),
			lineHeight: ibBodyLh,
		}}
		resolution={ibClamp ? phoneHudValueTextResolution : undefined}
	/>
</Container>
{/if}

<!-- -- AUTOPLAY CONFIRMATION POPUP ----------------------------------------------- -->
{#if showAutoConfirm}
{@const acMob = usePhoneHud}
{@const acPad = s(acMob ? 18 : 14)}
{@const acBtnH = acMob ? s(46) : s(34)}
{@const acGap = s(acMob ? 12 : 10)}
{@const acW = acMob ? Math.min(canvasSizes.width * 0.88, s(400)) : s(300)}
{@const acTitleFs = acMob ? modalFontPx(17, 0.032, 0.046) : s(16)}
{@const acBodyFs = acMob ? modalFontPx(12.5, 0.024, 0.034) : s(10)}
{@const acBodyLh = Math.round(acBodyFs * 1.52)}
{@const acBtnFs = acMob ? modalFontPx(14, 0.028, 0.04) : s(13)}
{@const acTitleH = acTitleFs * (acMob ? 1.42 : 1.22)}
{@const acBodyH = acMob ? acBodyLh * 3.45 + s(14) : acBodyLh * 2.95}
{@const acH = acMob ? acPad + acTitleH + acGap + acBodyH + acGap + acBtnH + acPad : s(172)}
{@const acTop = -acH / 2 + acPad}
{@const acBodyTop = acTop + acTitleH + acGap}
{@const acBtnTop = acH / 2 - acPad - acBtnH}
{@const acBtnMidY = acBtnTop + acBtnH / 2}
{@const acX = canvasSizes.width / 2}
{@const acY = canvasSizes.height / 2}
<!-- Dimmed backdrop -->
<Graphics
	draw={(g) => {
		g.rect(0, 0, canvasSizes.width, canvasSizes.height);
		g.fill({ color: 0x000000, alpha: 0.5 });
	}}
	zIndex={290}
	eventMode="static"
	onpointerup={() => {
		showAutoConfirm = false;
	}}
/>
<Container x={acX} y={acY} zIndex={295} eventMode="static">
	<!-- Panel background -->
	<Graphics
		draw={(g) => {
			g.roundRect(-acW / 2, -acH / 2, acW, acH, s(acMob ? 18 : 14));
			g.fill({ color: 0x1a1028, alpha: 0.98 });
			g.roundRect(-acW / 2, -acH / 2, acW, acH, s(acMob ? 18 : 14));
			g.stroke({ width: acMob ? 2.5 : 2, color: 0x884466, alpha: 0.85 });
		}}
		eventMode="static"
	/>
	{#if acMob}
		<Graphics
			draw={(g) => {
				const ly = acBodyTop - s(6);
				g.moveTo(-acW / 2 + s(18), ly);
				g.lineTo(acW / 2 - s(18), ly);
				g.stroke({ width: 1, color: 0xff6eb4, alpha: 0.28 });
			}}
		/>
	{/if}
	<!-- Title — top-aligned so body/brcontrols never overlap -->
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={acTop}
		text="AUTOPLAY"
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: acTitleFs,
			fontWeight: '900',
			fill: 0xeeccff,
			letterSpacing: 1,
		}}
		resolution={acMob ? phoneHudValueTextResolution : undefined}
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={acBodyTop}
		text={'Runs spins until you stop.\nAutoplay pauses on MAX WIN.'}
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: acBodyFs,
			fontWeight: '600',
			fill: 0xdde8f5,
			align: 'center',
			wordWrap: true,
			wordWrapWidth: acW - s(32),
			lineHeight: acBodyLh,
		}}
		resolution={acMob ? phoneHudValueTextResolution : undefined}
	/>
	<!-- START -->
	<Graphics
		draw={(g) => {
			g.roundRect(-acW / 2 + s(14), acBtnTop, acW / 2 - s(20), acBtnH, s(acMob ? 10 : 8));
			g.fill({ color: 0x662288, alpha: 1 });
		}}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			showAutoConfirm = false;
			stateBet.autoSpinsCounter = Infinity;
			context.eventEmitter.broadcast({ type: 'autoBet' });
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		x={-acW / 4 + s(7)}
		y={acBtnMidY}
		text="START"
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: acBtnFs,
			fontWeight: '800',
			fill: 0xffffff,
		}}
		eventMode="none"
		resolution={acMob ? phoneHudValueTextResolution : undefined}
	/>
	<!-- CANCEL -->
	<Graphics
		draw={(g) => {
			g.roundRect(s(6), acBtnTop, acW / 2 - s(20), acBtnH, s(acMob ? 10 : 8));
			g.fill({ color: 0x221122, alpha: 1 });
			g.roundRect(s(6), acBtnTop, acW / 2 - s(20), acBtnH, s(acMob ? 10 : 8));
			g.stroke({ width: 1.5, color: 0x553366, alpha: 0.8 });
		}}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			showAutoConfirm = false;
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		x={acW / 4 - s(7)}
		y={acBtnMidY}
		text="CANCEL"
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: acBtnFs,
			fontWeight: '700',
			fill: 0xbbb8d8,
		}}
		eventMode="none"
		resolution={acMob ? phoneHudValueTextResolution : undefined}
	/>
</Container>
{/if}

<!-- -- MAX WIN MODE STAKE SETTINGS POPUP ---------------------------------- -->
{#if showMaxwinStake && isMaxwinMode && !spinning}
{@const fsMob = usePhoneHud}
{@const fsW = fsMob ? Math.min(canvasSizes.width * 0.88, s(400)) : isPortrait ? Math.min(canvasSizes.width * 0.92, s(440)) : s(340)}
{@const fsPad = s(fsMob ? 18 : 14)}
{@const fsGapSm = s(fsMob ? 8 : 6)}
{@const fsGapMd = s(fsMob ? 12 : 10)}
{@const fsGapLg = s(fsMob ? 16 : 12)}
{@const fsBtnR = s(fsMob ? 28 : isPortrait ? 26 : 20)}
{@const fsValW = s(fsMob ? 164 : isPortrait ? 148 : 120)}
{@const fsValH = s(fsMob ? 46 : isPortrait ? 44 : 38)}
{@const fsPlayH = s(fsMob ? 48 : isPortrait ? 44 : 38)}
{@const fsTitleSz = fsMob ? modalFontPx(17, 0.032, 0.046) : s(isPortrait ? 20 : 16)}
{@const fsMultSz = fsMob ? modalFontPx(12.5, 0.024, 0.034) : s(isPortrait ? 13 : 12)}
{@const fsLblSz = fsMob ? modalFontPx(11, 0.022, 0.031) : s(isPortrait ? 11 : 10)}
{@const fsAmtInBoxSz = fsMob ? modalFontPx(17, 0.028, 0.042) : s(isPortrait ? 18 : 16)}
{@const fsBigSz = fsMob ? modalFontPx(21, 0.034, 0.05) : s(isPortrait ? 22 : 20)}
{@const fsPlaySz = fsMob ? modalFontPx(15, 0.028, 0.04) : s(isPortrait ? 17 : 15)}
{@const fsRowH = Math.max(fsValH, fsBtnR * 2.15)}
	<!-- Block heights tuned above nominal line-height so bold PIXI labels do not collide on narrow portrait canvases -->
{@const fsTitleBlock = fsTitleSz * (fsMob ? 1.42 : 1.28)}
{@const fsMultBlock = fsMultSz * (fsMob ? 1.46 : 1.38)}
{@const fsBaseLblBlock = fsLblSz * (fsMob ? 1.32 : 1.22)}
{@const fsTotLblBlock = fsLblSz * (fsMob ? 1.28 : 1.2)}
{@const fsBigBlock = fsBigSz * (fsMob ? 1.4 : 1.28)}
{@const fsInnerBeforePlay =
	fsTitleBlock +
	fsGapMd +
	fsMultBlock +
	fsGapMd +
	fsBaseLblBlock +
	fsGapSm +
	fsRowH +
	fsGapLg +
	fsTotLblBlock +
	fsGapSm +
	fsBigBlock +
	fsGapMd}
{@const fsInnerH = fsInnerBeforePlay + fsPlayH}
{@const fsH = fsPad * 2 + fsInnerH}
{@const fsTop = -fsH / 2 + fsPad}
{@const fsYMult = fsTop + fsTitleBlock + fsGapMd}
{@const fsYBaseLbl = fsYMult + fsMultBlock + fsGapMd}
{@const fsYRowTop = fsYBaseLbl + fsBaseLblBlock + fsGapSm}
{@const fsYRowMid = fsYRowTop + fsRowH / 2}
{@const fsYBoxTop = fsYRowTop}
{@const fsYTotLbl = fsYRowTop + fsRowH + fsGapLg}
{@const fsYTotVal = fsYTotLbl + fsTotLblBlock + fsGapSm}
{@const fsYPlayTop = fsTop + fsInnerBeforePlay}
{@const fsX = canvasSizes.width / 2}
{@const fsY = canvasSizes.height / 2}
<!-- Dimmed backdrop -->
<Graphics
	draw={(g) => {
		g.rect(0, 0, canvasSizes.width, canvasSizes.height);
		g.fill({ color: 0x000000, alpha: 0.5 });
	}}
	zIndex={290}
	eventMode="static"
	onpointerup={() => {
		showMaxwinStake = false;
	}}
/>
<Container x={fsX} y={fsY} zIndex={295} eventMode="static">
	<Graphics
		draw={(g) => {
			g.roundRect(-fsW / 2, -fsH / 2, fsW, fsH, s(14));
			g.fill({ color: 0x1a0a20, alpha: 0.98 });
			g.roundRect(-fsW / 2, -fsH / 2, fsW, fsH, s(14));
			g.stroke({ width: 2.5, color: 0xff6eb4, alpha: 0.9 });
		}}
		eventMode="static"
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={fsTop}
		text="MAX WIN MODE"
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: fsTitleSz,
			fontWeight: '900',
			fill: 0xff6eb4,
			letterSpacing: 1,
		}}
		resolution={phoneHudValueTextResolution}
	/>
	<Graphics
		draw={(g) => {
			const ly = fsTop + fsTitleBlock - s(fsMob ? 3 : 2);
			g.moveTo(-fsW / 2 + s(16), ly);
			g.lineTo(fsW / 2 - s(16), ly);
			g.stroke({ width: 1, color: 0xff6eb4, alpha: 0.35 });
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={fsYMult}
		text="MULTIPLIER: 750×"
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: fsMultSz,
			fontWeight: '700',
			fill: 0xffe066,
			letterSpacing: 0.5,
		}}
		resolution={phoneHudValueTextResolution}
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={fsYBaseLbl}
		text={maxwinBaseLabel}
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: fsLblSz,
			fontWeight: '700',
			fill: 0xb8b4d4,
			letterSpacing: 0.5,
		}}
		resolution={phoneHudValueTextResolution}
	/>
	<Graphics
		x={-fsW / 2 + s(20) + fsBtnR}
		y={fsYRowMid}
		draw={(g) => {
			g.circle(0, 0, fsBtnR);
			g.fill({ color: atMinBet ? 0x2a1a2a : 0x3a1a30 });
			g.circle(0, 0, fsBtnR);
			g.stroke({ width: 2.5, color: atMinBet ? 0x553355 : 0xffffff, alpha: atMinBet ? 0.3 : 0.8 });
			const d = fsBtnR * 0.45;
			g.moveTo(-d, 0);
			g.lineTo(d, 0);
			g.stroke({ width: 3, color: atMinBet ? 0x553355 : 0xffffff, alpha: atMinBet ? 0.3 : 0.95 });
		}}
		eventMode={atMinBet ? 'none' : 'static'}
		cursor="pointer"
		onpointerup={() => {
			decreaseBet();
		}}
	/>
	<Graphics
		y={fsYBoxTop}
		draw={(g) => {
			g.roundRect(-fsValW / 2, 0, fsValW, fsValH, s(6));
			g.fill({ color: 0x0d0d1a });
			g.roundRect(-fsValW / 2, 0, fsValW, fsValH, s(6));
			g.stroke({ width: 1.5, color: 0x553350, alpha: 0.5 });
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={fsYRowMid}
		text={formatCurrency(betAmount)}
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: fsAmtInBoxSz,
			fontWeight: '900',
			fill: 0xffffff,
		}}
		resolution={phoneHudValueTextResolution}
	/>
	<Graphics
		x={fsW / 2 - s(20) - fsBtnR}
		y={fsYRowMid}
		draw={(g) => {
			g.circle(0, 0, fsBtnR);
			g.fill({ color: atMaxBet ? 0x2a1a2a : 0x1a3a20 });
			g.circle(0, 0, fsBtnR);
			g.stroke({ width: 2.5, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.8 });
			const d = fsBtnR * 0.45;
			g.moveTo(-d, 0);
			g.lineTo(d, 0);
			g.stroke({ width: 3, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.95 });
			g.moveTo(0, -d);
			g.lineTo(0, d);
			g.stroke({ width: 3, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.95 });
		}}
		eventMode={atMaxBet ? 'none' : 'static'}
		cursor="pointer"
		onpointerup={() => {
			increaseBet();
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={fsYTotLbl}
		text={maxwinTotalLabel}
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: fsLblSz,
			fontWeight: '700',
			fill: 0xb8b4d4,
			letterSpacing: 0.5,
		}}
		resolution={phoneHudValueTextResolution}
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={fsYTotVal}
		text={formatCurrency(spinCost)}
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: fsBigSz,
			fontWeight: '900',
			fill: 0xffd700,
		}}
		resolution={phoneHudValueTextResolution}
	/>
	<Graphics
		y={fsYPlayTop}
		draw={(g) => {
			const bw = Math.min(fsW - s(36), s(fsMob ? 220 : isPortrait ? 200 : 176));
			g.roundRect(-bw / 2, 0, bw, fsPlayH, s(10));
			g.fill({ color: 0xff6eb4 });
		}}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => {
			audioManager.playButtonClick();
			showMaxwinStake = false;
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={fsYPlayTop + fsPlayH / 2}
		text="PLAY"
		style={{
			fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
			fontSize: fsPlaySz,
			fontWeight: '900',
			fill: 0xffffff,
			letterSpacing: 1,
		}}
		eventMode="none"
		resolution={phoneHudValueTextResolution}
	/>
</Container>
{/if}

<!-- -- BET SETTINGS POPUP --------------------------------------------------- -->
{#if betPopupOpen && !spinning}
{@const ppW = s(280)}
{@const ppH = s(280)}
{@const ppX = canvasSizes.width / 2}
{@const ppY = canvasSizes.height / 2}
{@const btnR = s(20)}
{@const valW = s(120)}
{@const valH = s(38)}
{@const svLabelY = -ppH/2 + s(52)}
{@const svRowY = svLabelY + s(22)}
{@const tbLabelY = svRowY + valH + s(18)}
{@const tbRowY = tbLabelY + s(22)}
{@const bmY = tbRowY + valH + s(18)}
<!-- Dimmed backdrop (click to close) -->
<Graphics
	draw={(g) => {
		g.rect(0, 0, canvasSizes.width, canvasSizes.height);
		g.fill({ color: 0x000000, alpha: 0.5 });
	}}
	zIndex={190}
	eventMode="static"
	onpointerup={() => { betPopupOpen = false; }}
/>
<Container x={ppX} y={ppY} zIndex={195} eventMode="static">
	<!-- Panel background -->
	<Graphics draw={(g) => {
		g.roundRect(-ppW/2, -ppH/2, ppW, ppH, s(14));
		g.fill({ color: 0x1a1028, alpha: 0.98 });
		g.roundRect(-ppW/2, -ppH/2, ppW, ppH, s(14));
		g.stroke({ width: 2, color: 0x663355, alpha: 0.8 });
	}} eventMode="static" />

	<!-- Title -->
	<Text anchor={{ x: 0.5, y: 0 }} y={-ppH/2 + s(14)}
		text="PLAY SETTINGS"
		style={{ fontFamily: 'Poppins', fontSize: s(13), fontWeight: '900', fill: 0xff6eb4, letterSpacing: 2 }}
	/>

	<!-- Close X -->
	<Graphics
		x={ppW/2 - s(22)} y={-ppH/2 + s(22)}
		draw={(g) => {
			g.circle(0, 0, s(12));
			g.fill({ color: 0x000000, alpha: 0.001 });
			const sz = s(7);
			g.moveTo(-sz, -sz); g.lineTo(sz, sz);
			g.moveTo(sz, -sz); g.lineTo(-sz, sz);
			g.stroke({ width: 3, color: 0xffffff, alpha: 0.7 });
		}}
		eventMode="static" cursor="pointer"
		onpointerup={() => { betPopupOpen = false; }}
	/>

	<!-- Divider -->
	<Graphics draw={(g) => {
		g.moveTo(-ppW/2 + s(15), -ppH/2 + s(40));
		g.lineTo(ppW/2 - s(15), -ppH/2 + s(40));
		g.stroke({ width: 1, color: 0x663355, alpha: 0.6 });
	}} />

	<!-- -- SPIN VALUE ------------------------------ -->
	<Text anchor={{ x: 0.5, y: 0 }} y={svLabelY}
		text="SPIN VALUE"
		style={{ fontFamily: 'Poppins', fontSize: s(10), fontWeight: '700', fill: 0xaaaacc, letterSpacing: 2 }}
	/>
	<!-- Minus -->
	<Graphics x={-ppW/2 + s(20) + btnR} y={svRowY + valH/2}
		draw={(g) => {
			g.circle(0, 0, btnR);
			g.fill({ color: atMinBet ? 0x2a1a2a : 0x3a1a30 });
			g.circle(0, 0, btnR);
			g.stroke({ width: 2.5, color: atMinBet ? 0x553355 : 0xffffff, alpha: atMinBet ? 0.3 : 0.8 });
			const d = btnR * 0.45;
			g.moveTo(-d, 0); g.lineTo(d, 0);
			g.stroke({ width: 3, color: atMinBet ? 0x553355 : 0xffffff, alpha: atMinBet ? 0.3 : 0.95 });
		}}
		eventMode={atMinBet ? 'none' : 'static'} cursor="pointer"
		onpointerup={() => { decreaseBet(); }}
	/>
	<!-- Value box -->
	<Graphics y={svRowY} draw={(g) => {
		g.roundRect(-valW/2, 0, valW, valH, s(6));
		g.fill({ color: 0x0d0d1a });
		g.roundRect(-valW/2, 0, valW, valH, s(6));
		g.stroke({ width: 1.5, color: 0x553350, alpha: 0.5 });
	}} />
	<Text anchor={{ x: 0.5, y: 0.5 }} y={svRowY + valH/2}
		text={formatCurrency(betAmount)}
		style={{ fontFamily: 'Poppins', fontSize: s(16), fontWeight: '900', fill: 0xffffff }}
	/>
	<!-- Plus -->
	<Graphics x={ppW/2 - s(20) - btnR} y={svRowY + valH/2}
		draw={(g) => {
			g.circle(0, 0, btnR);
			g.fill({ color: atMaxBet ? 0x2a1a2a : 0x1a3a20 });
			g.circle(0, 0, btnR);
			g.stroke({ width: 2.5, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.8 });
			const d = btnR * 0.45;
			g.moveTo(-d, 0); g.lineTo(d, 0);
			g.stroke({ width: 3, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.95 });
			g.moveTo(0, -d); g.lineTo(0, d);
			g.stroke({ width: 3, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.95 });
		}}
		eventMode={atMaxBet ? 'none' : 'static'} cursor="pointer"
		onpointerup={() => { increaseBet(); }}
	/>

	<!-- -- TOTAL STAKE ------------------------------- -->
	<Text anchor={{ x: 0.5, y: 0 }} y={tbLabelY}
		text={stateUrlDerived.social() ? 'TOTAL PLAY' : 'TOTAL STAKE'}
		style={{ fontFamily: 'Poppins', fontSize: s(10), fontWeight: '700', fill: 0xaaaacc, letterSpacing: 2 }}
	/>
	<!-- Minus -->
	<Graphics x={-ppW/2 + s(20) + btnR} y={tbRowY + valH/2}
		draw={(g) => {
			g.circle(0, 0, btnR);
			g.fill({ color: atMinBet ? 0x2a1a2a : 0x3a1a30 });
			g.circle(0, 0, btnR);
			g.stroke({ width: 2.5, color: atMinBet ? 0x553355 : 0xffffff, alpha: atMinBet ? 0.3 : 0.8 });
			const d = btnR * 0.45;
			g.moveTo(-d, 0); g.lineTo(d, 0);
			g.stroke({ width: 3, color: atMinBet ? 0x553355 : 0xffffff, alpha: atMinBet ? 0.3 : 0.95 });
		}}
		eventMode={atMinBet ? 'none' : 'static'} cursor="pointer"
		onpointerup={() => { decreaseBet(); }}
	/>
	<!-- Value box -->
	<Graphics y={tbRowY} draw={(g) => {
		g.roundRect(-valW/2, 0, valW, valH, s(6));
		g.fill({ color: 0x0d0d1a });
		g.roundRect(-valW/2, 0, valW, valH, s(6));
		g.stroke({ width: 1.5, color: 0x553350, alpha: 0.5 });
	}} />
	<Text anchor={{ x: 0.5, y: 0.5 }} y={tbRowY + valH/2}
		text={formatCurrency(spinCost)}
		style={{ fontFamily: 'Poppins', fontSize: s(16), fontWeight: '900', fill: 0xffd700 }}
	/>
	<!-- Plus -->
	<Graphics x={ppW/2 - s(20) - btnR} y={tbRowY + valH/2}
		draw={(g) => {
			g.circle(0, 0, btnR);
			g.fill({ color: atMaxBet ? 0x2a1a2a : 0x1a3a20 });
			g.circle(0, 0, btnR);
			g.stroke({ width: 2.5, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.8 });
			const d = btnR * 0.45;
			g.moveTo(-d, 0); g.lineTo(d, 0);
			g.stroke({ width: 3, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.95 });
			g.moveTo(0, -d); g.lineTo(0, d);
			g.stroke({ width: 3, color: atMaxBet ? 0x553355 : 0x44dd77, alpha: atMaxBet ? 0.3 : 0.95 });
		}}
		eventMode={atMaxBet ? 'none' : 'static'} cursor="pointer"
		onpointerup={() => { increaseBet(); }}
	/>

	<!-- -- BET MAX button -------------------------- -->
	<Graphics y={bmY}
		draw={(g) => {
			g.roundRect(-s(55), 0, s(110), s(36), s(8));
			g.fill({ color: 0xe0447a });
		}}
		eventMode="static" cursor="pointer"
		onpointerup={() => { audioManager.playButtonClick(); stateBet.betAmount = MAX_BET; }}
	/>
	<Text anchor={{ x: 0.5, y: 0.5 }} y={bmY + s(18)}
		text="MAX"
		style={{ fontFamily: 'Poppins', fontSize: s(13), fontWeight: '900', fill: 0xffffff, letterSpacing: 1 }}
		eventMode="none"
	/>
</Container>
{/if}

<!-- -- INFO PANEL — GAME INFO ------------------------------------------------ -->
{#if infoOpen && !spinning}
{@const pw = s(460)}
{@const ph = s(580)}
{@const cx = canvasSizes.width / 2}
{@const cy = canvasSizes.height / 2}
{@const pad = s(18)}
{@const tw = pw - pad * 2}
{@const topBarH = s(42)}
{@const botBarH = s(52)}
{@const viewH = ph - topBarH - botBarH}
{@const totalH = s(4520)}
{@const maxScroll = Math.max(0, totalH - viewH)}
{@const hdr = { fontFamily: 'Poppins', fontWeight: '900' as const, letterSpacing: 2 }}
{@const body = { fontFamily: 'Poppins', fontWeight: '500' as const }}
{@const bodyB = { fontFamily: 'Poppins', fontWeight: '700' as const }}
{@const SYMBOLS = [
	{ key: 'symCrown',      name: 'Crown',    p3: '0.10x', p4: '0.20x', p5: '0.60x', color: 0xffe066 },
	{ key: 'symCoin',       name: 'Coin',     p3: '0.09x', p4: '0.18x', p5: '0.50x', color: 0xffb347 },
	{ key: 'symRing',       name: 'Ring',     p3: '0.08x', p4: '0.16x', p5: '0.40x', color: 0xc8a2c8 },
	{ key: 'symStar',       name: 'Star',     p3: '0.06x', p4: '0.12x', p5: '0.30x', color: 0x7ab4ff },
	{ key: 'symBell',       name: 'Bell',     p3: '0.05x', p4: '0.10x', p5: '0.25x', color: 0xffe066 },
	{ key: 'symHeart',      name: 'Heart',    p3: '0.04x', p4: '0.08x', p5: '0.20x', color: 0xff6eb4 },
	{ key: 'symDice',       name: 'Dice',     p3: '0.02x', p4: '0.05x', p5: '0.10x', color: 0x9effe0 },
	{ key: 'symClover',     name: 'Clover',   p3: '0.03x', p4: '0.06x', p5: '0.12x', color: 0xc77dff },
	{ key: 'symCocktail',   name: 'Cocktail', p3: '0.01x', p4: '0.03x', p5: '0.05x', color: 0xff7eb3 },
]}
<Container x={cx} y={cy} zIndex={200}>
	<!-- Panel background -->
	<Graphics draw={(g) => {
		g.roundRect(-pw / 2, -ph / 2, pw, ph, s(14));
		g.fill({ color: 0x110820, alpha: 0.97 });
		g.roundRect(-pw / 2, -ph / 2, pw, ph, s(14));
		g.stroke({ width: 2, color: COLORS.primary, alpha: 0.8 });
	}} />

	<!-- Fixed top bar: GAME INFO title -->
	<Text anchor={{ x: 0.5, y: 0.5 }} y={-ph / 2 + topBarH / 2}
		text="GAME INFO"
		style={{ ...hdr, fontSize: s(21), fill: COLORS.primary, letterSpacing: 4 }}
	/>
	<Graphics draw={(g) => {
		g.moveTo(-pw / 2 + pad, -ph / 2 + topBarH);
		g.lineTo(pw / 2 - pad, -ph / 2 + topBarH);
		g.stroke({ width: 1, color: COLORS.primary, alpha: 0.4 });
	}} />

	<!-- -- Scrollable viewport ---------------------------------------- -->
	<Container
		x={-pw / 2}
		y={-ph / 2 + topBarH}
		eventMode="static"
		onwheel={(e: any) => { infoScrollY = Math.max(-maxScroll, Math.min(0, infoScrollY - e.deltaY * 0.6)); }}
		onpointerdown={(e: any) => { infoDragging = true; infoDragLastY = e.globalY; }}
		onpointermove={(e: any) => { if (infoDragging) { const dy = e.globalY - infoDragLastY; infoScrollY = Math.max(-maxScroll, Math.min(0, infoScrollY + dy)); infoDragLastY = e.globalY; } }}
		onpointerup={() => { infoDragging = false; }}
		onpointerupoutside={() => { infoDragging = false; }}
	>
		<!-- Mask to clip scrollable area -->
		<Graphics isMask draw={(g) => { g.rect(0, 0, pw, viewH); g.fill(0xffffff); }} />
		<!-- Invisible hit area for pointer/wheel events -->
		<Graphics draw={(g) => { g.rect(0, 0, pw, viewH); g.fill({ color: 0x000000, alpha: 0.001 }); }} />

		<!-- Scroll content -->
		<Container y={infoScrollY}>
			{@const lx = pad}
			{@const rx = pw - pad}
			{@const colW = rx - lx}
			{@const fs = s(16)}
			{@const lh = s(26)}

			<!-- --- GAME OVERVIEW --------------------------------------- -->
			<Text x={lx} y={s(18)}
				text="GAME OVERVIEW"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>
			<Text x={lx} y={s(46)}
				text={"Five reels × four visible rows. Wins use ways (1024 paths):\nleft-to-right, same paying symbol once per reel on any row.\nStars (ST) and reel wilds (W) substitute on those paths.\nBadge multipliers apply to paying tiles only; star totals\nboost the tumble once at cascade end (server book).\n\nMode costs (stake / play amount = base level):\n• Base — 1× cost. Tumbles and wins from the RGS book.\n• Max Win Spin — 750× cost. Row-style play with an\nerror-style overlay; a 1-in-7 chance in that mode to hit\nthe 5,000× cap. Autoplay pauses for any max-win sheet.\n• Bonus feature — 100× cost. Awards 10 free spins;\na two-step confirm before entry. Scatters on the\nboard start the free-spin round as in the event book.\n\nTumbles: wins explode and refill. Star multipliers apply\non Max Win Spin (750×) per the round book.\n\nCrown (left) opens Max Win and Bonus feature picks.\nFree-spin retriggers and scatter counts follow the\nserver book for each event."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- --- WINTABLE -------------------------------------------- -->
			<Graphics draw={(g) => {
				g.moveTo(lx, s(490)); g.lineTo(rx, s(490));
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={s(502)}
				text="WINTABLE  (× BASE LEVEL)"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>

			<!-- Column headers -->
			<Text x={lx + s(45)} y={s(535)}
				text="SYMBOL"
				style={{ ...bodyB, fontSize: s(16), fill: 0x6677aa, letterSpacing: 1 }}
			/>
			<Text anchor={{ x: 0.5, y: 0 }} x={lx + s(200)} y={s(535)}
				text="3x"
				style={{ ...bodyB, fontSize: s(16), fill: 0x6677aa }}
			/>
			<Text anchor={{ x: 0.5, y: 0 }} x={lx + s(290)} y={s(535)}
				text="4x"
				style={{ ...bodyB, fontSize: s(16), fill: 0x6677aa }}
			/>
			<Text anchor={{ x: 0.5, y: 0 }} x={lx + s(380)} y={s(535)}
				text="5x"
				style={{ ...bodyB, fontSize: s(16), fill: 0x6677aa }}
			/>
			<Graphics draw={(g) => {
				g.moveTo(lx, s(556)); g.lineTo(rx, s(556));
				g.stroke({ width: 1, color: 0xffffff, alpha: 0.08 });
			}} />

			<!-- Symbol rows (bigger icons) -->
			{#each SYMBOLS as sym, i}
				{@const rowY = s(565) + i * s(46)}
				{#if i % 2 === 0}
					<Graphics draw={(g) => {
						g.roundRect(lx, rowY - s(2), colW, s(42), s(3));
						g.fill({ color: 0xffffff, alpha: 0.03 });
					}} />
				{/if}
				<Sprite key={sym.key} anchor={{ x: 0.5, y: 0.5 }} x={lx + s(16)} y={rowY + s(18)} width={s(34)} height={s(34)} />
				<Text x={lx + s(45)} y={rowY + s(6)}
					text={sym.name}
					style={{ ...bodyB, fontSize: s(20), fill: sym.color }}
				/>
				<Text anchor={{ x: 0.5, y: 0 }} x={lx + s(200)} y={rowY + s(8)}
					text={sym.p3}
					style={{ ...body, fontSize: s(18), fill: 0xccccdd }}
				/>
				<Text anchor={{ x: 0.5, y: 0 }} x={lx + s(290)} y={rowY + s(8)}
					text={sym.p4}
					style={{ ...body, fontSize: s(18), fill: 0xddddee }}
				/>
				<Text anchor={{ x: 0.5, y: 0 }} x={lx + s(380)} y={rowY + s(8)}
					text={sym.p5}
					style={{ ...bodyB, fontSize: s(20), fill: sym.color }}
				/>
			{/each}

			<!-- --- SPECIAL SYMBOLS ------------------------------------- -->
			{@const secSpecial = s(1000)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secSpecial); g.lineTo(rx, secSpecial);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secSpecial + s(14)}
				text="SPECIAL SYMBOLS"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>

			<!-- Max Win symbol -->
			<Graphics draw={(g) => {
				g.roundRect(lx, secSpecial + s(46), colW, s(90), s(5));
				g.fill({ color: 0xff6eb4, alpha: 0.1 });
				g.roundRect(lx, secSpecial + s(46), colW, s(90), s(5));
				g.stroke({ width: 1, color: 0xff6eb4, alpha: 0.3 });
			}} />
			<Container x={lx + s(22)} y={secSpecial + s(91)}>
				<SpriteSheetSymbol
					sheetJsonPath={PAYTABLE_SHEET_MAX}
					fps={20}
					width={s(38)}
					height={s(38)}
					alpha={1}
					visible={true}
				/>
			</Container>
			<Text x={lx + s(50)} y={secSpecial + s(54)}
				text="MAX WIN Symbol (H1)"
				style={{ ...bodyB, fontSize: s(20), fill: 0xff6eb4 }}
			/>
			<Text x={lx + s(50)} y={secSpecial + s(78)}
				text={"When all 20 positions fill with this symbol,\nyou win 5,000× your stake level amount."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW - s(55), lineHeight: lh }}
			/>

			<!-- Wild symbol -->
			<Graphics draw={(g) => {
				g.roundRect(lx, secSpecial + s(148), colW, s(90), s(5));
				g.fill({ color: 0xff9ee0, alpha: 0.1 });
				g.roundRect(lx, secSpecial + s(148), colW, s(90), s(5));
				g.stroke({ width: 1, color: 0xff9ee0, alpha: 0.3 });
			}} />
			<Sprite key="symWild" anchor={{ x: 0.5, y: 0.5 }} x={lx + s(22)} y={secSpecial + s(193)} width={s(42)} height={s(30)} />
			<Text x={lx + s(50)} y={secSpecial + s(156)}
				text="Wild Symbol"
				style={{ ...bodyB, fontSize: s(20), fill: 0xff9ee0 }}
			/>
			<Text x={lx + s(50)} y={secSpecial + s(180)}
				text={"Substitutes on ways wins (reel id `W`). Art: WILD.png.\nPure wild lines pay per math/RGS paytable.\nDoes not replace Scatter."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW - s(55), lineHeight: lh }}
			/>

			<!-- Scatter symbol -->
			<Graphics draw={(g) => {
				g.roundRect(lx, secSpecial + s(250), colW, s(120), s(5));
				g.fill({ color: 0xffe066, alpha: 0.1 });
				g.roundRect(lx, secSpecial + s(250), colW, s(120), s(5));
				g.stroke({ width: 1, color: 0xffe066, alpha: 0.3 });
			}} />
			<Container x={lx + s(22)} y={secSpecial + s(295)}>
				<SpriteSheetSymbol
					sheetJsonPath={PAYTABLE_SHEET_SCATTER}
					fps={20}
					width={s(40)}
					height={s(30)}
					alpha={1}
					visible={true}
				/>
			</Container>
			<Text x={lx + s(50)} y={secSpecial + s(258)}
				text="Scatter Symbol"
				style={{ ...bodyB, fontSize: s(20), fill: 0xffe066 }}
			/>
			<Text x={lx + s(50)} y={secSpecial + s(282)}
				text={"3 Scatters trigger 5 FREE SPINS (4 or 5 award more).\nAppears on all reels in base game."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW - s(55), lineHeight: lh }}
			/>

			<!-- --- PAYLINES -------------------------------------------- -->
			{@const secLines = s(1410)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secLines); g.lineTo(rx, secLines);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secLines + s(14)}
				text="WAYS TO WIN  (1024)"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>
			<Text x={lx} y={secLines + s(44)}
				text={"The math/RGS evaluates ways: left-to-right across all five reels,\none matching symbol per reel on any visible row (4^5 = 1024 paths).\nWild (W) and stars (ST) substitute like wild on those paths.\nPaytable awards scale with the nominal 20-line stake split.\n\nA zig-zag through columns counts when each column has the same\npaying symbol (e.g. clover); the book lists every participating cell.\n\nMax Win Spin adds row-style overlay rules on top of server outcomes."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- --- ERROR OVERLAY MECHANIC (MAX WIN SPIN) ------------- -->
			{@const secError = s(1710)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secError); g.lineTo(rx, secError);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secError + s(14)}
				text="ERROR OVERLAY"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>
			<Text x={lx} y={secError + s(44)}
				text={"During Max Win Spin mode only, a glitch-style error\noverlay appears on non-MAX-WIN spins, covering\n1, 2, or 3 rows from the top or bottom.\n\nCovered rows are hidden and excluded from win\nevaluation. Only the remaining uncovered rows are\nchecked for matching symbol runs.\n\nThis mechanic does not appear during Base Spin\nor Free Spins."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- --- MAX WIN (MAX WIN SPIN) ------------------------------ -->
			{@const secMax = s(2040)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secMax); g.lineTo(rx, secMax);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secMax + s(14)}
				text="MAX WIN  (MAX WIN SPIN)"
				style={{ ...hdr, fontSize: s(24), fill: 0xff6eb4 }}
			/>
			<Graphics draw={(g) => {
				g.roundRect(lx, secMax + s(44), colW, s(60), s(5));
				g.fill({ color: 0xff6eb4, alpha: 0.12 });
				g.roundRect(lx, secMax + s(44), colW, s(60), s(5));
				g.stroke({ width: 1, color: 0xff6eb4, alpha: 0.4 });
			}} />
			<Text x={lx + s(10)} y={secMax + s(50)}
				text={"Max win: 5,000× stake level.\nChance per Max Win Spin: 1-in-7."}
				style={{ ...bodyB, fontSize: s(16), fill: 0xffd700, wordWrap: true, wordWrapWidth: colW - s(20), lineHeight: lh }}
			/>
			<Text x={lx} y={secMax + s(115)}
				text={"Max Win Spin costs 750× your stake level. When\ntriggered, the entire 5×4 board fills with the\nMAX WIN symbol. Autoplay is paused automatically.\nPress the continue button to resume playing."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- --- CONTROLS -------------------------------------------- -->
			{@const secCtrl = s(2290)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secCtrl); g.lineTo(rx, secCtrl);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secCtrl + s(14)}
				text="CONTROLS  (bar, left → right)"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>

			<!-- SPIN -->
			<Text x={lx} y={secCtrl + s(48)}
				text="SPIN (large disc)"
				style={{ ...bodyB, fontSize: s(18), fill: 0xffd700 }}
			/>
			<Text x={lx} y={secCtrl + s(70)}
				text={"Starts one round for the current base level in\nthe active mode. Spacebar can also start when enabled."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- BONUS path -->
			<Text x={lx} y={secCtrl + s(132)}
				text="BONUS FEATURE  (crown or panel)"
				style={{ ...bodyB, fontSize: s(18), fill: 0xffd700 }}
			/>
			<Text x={lx} y={secCtrl + s(154)}
				text={"100× base cost to enter the bought free-spin start.\nA two-step confirm runs before the server round.\nThe book defines scatters and board state."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- AUTO -->
			<Text x={lx} y={secCtrl + s(268)}
				text="AUTO  (autoplay art, above lightning)"
				style={{ ...bodyB, fontSize: s(18), fill: 0xffd700 }}
			/>
			<Text x={lx} y={secCtrl + s(290)}
				text={"Replaces the old info control. Tap shows a confirm,\nthen repeats rounds until you tap again, the client\nstops, or a flow must hold (some max-win screens).\nTint reflects active auto when used."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- TURBO -->
			<Text x={lx} y={secCtrl + s(400)}
				text="TURBO  (lightning, under auto)"
				style={{ ...bodyB, fontSize: s(18), fill: 0xffd700 }}
			/>
			<Text x={lx} y={secCtrl + s(422)}
				text={"Faster animation timing while enabled."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- STAKE -->
			<Text x={lx} y={secCtrl + s(484)}
				text="STAKE  (↑↓ beside amount)"
				style={{ ...bodyB, fontSize: s(18), fill: 0xffd700 }}
			/>
			<Text x={lx} y={secCtrl + s(506)}
				text={"Base level; total cost = base × 1, 750, or 100\ndepending on mode. Locked while the UI is busy in spin."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- INFO = burger -->
			<Text x={lx} y={secCtrl + s(600)}
				text="INFO  (☰ by Balance)"
				style={{ ...bodyB, fontSize: s(18), fill: 0xffd700 }}
			/>
			<Text x={lx} y={secCtrl + s(622)}
				text={"Opens this GAME INFO / pay / disclaimer. Replaces\nthe prior small “i” control."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- --- KEYBOARD SHORTCUTS ---------------------------------- -->
			{@const secKeys = s(3035)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secKeys); g.lineTo(rx, secKeys);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secKeys + s(14)}
				text="KEYBOARD SHORTCUTS"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>
			<Text x={lx} y={secKeys + s(48)}
				text="SPACE"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx + s(85)} y={secKeys + s(48)}
				text=" — Start a spin"
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>
			<Text x={lx} y={secKeys + s(76)}
				text="No other keyboard shortcuts are assigned."
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>

			<!-- --- MAIN GAME INTERFACE --------------------------------- -->
			{@const secUI = s(3165)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secUI); g.lineTo(rx, secUI);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secUI + s(14)}
				text="MAIN GAME INTERFACE"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>
			<Text x={lx} y={secUI + s(48)}
				text="☰  (hamburger, by balance)"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx + s(230)} y={secUI + s(48)}
				text=" — Opens GAME INFO (this panel). Not a generic menu."
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>
			<Text x={lx} y={secUI + s(80)}
				text="Autoplay art (stack above lightning)"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx} y={secUI + s(104)}
				text={"  Same as the AUTO / autospin control: confirm, then\n  repeat rounds; tap again to stop. Gold highlight when on."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>
			<Text x={lx} y={secUI + s(166)}
				text="Balance"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx + s(120)} y={secUI + s(166)}
				text=" — Your current available balance."
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>
			<Text x={lx} y={secUI + s(194)}
				text="  Updates after each spin."
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>
			<Text x={lx} y={secUI + s(222)}
				text="Stake amount"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx} y={secUI + s(248)}
				text={"  Your base level. Total cost = base × 1, 750, or 100\ndepending on mode (see overview)."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>
			<Text x={lx} y={secUI + s(310)}
				text="Win display"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx} y={secUI + s(336)}
				text="  Shows how much this tumble wave added (HUD WIN shows the running round total)."
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>

			<!-- --- RTP & MAX WIN --------------------------------------- -->
			{@const secRtp = s(3580)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secRtp); g.lineTo(rx, secRtp);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secRtp + s(14)}
				text="RTP & MAX WIN"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>
			<Text x={lx} y={secRtp + s(48)}
				text="Base Game RTP:"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx + s(150)} y={secRtp + s(48)}
				text=" 96.00%"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx} y={secRtp + s(76)}
				text="Max win:"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx + s(100)} y={secRtp + s(76)}
				text=" 5,000×"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx + s(180)} y={secRtp + s(76)}
				text=" stake level (Max Win Spin mode)."
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>
			<Text x={lx} y={secRtp + s(104)}
				text="Max Win Spin chance:"
				style={{ ...bodyB, fontSize: fs, fill: 0xffd700 }}
			/>
			<Text x={lx + s(215)} y={secRtp + s(104)}
				text=" 1-in-7 per Max Win Spin."
				style={{ ...body, fontSize: fs, fill: 0xddeeff }}
			/>

			<!-- --- DISCONNECTION & REFRESH ----------------------------- -->
			{@const secDc = s(3740)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secDc); g.lineTo(rx, secDc);
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.3 });
			}} />
			<Text x={lx} y={secDc + s(14)}
				text="DISCONNECTION & REFRESH"
				style={{ ...hdr, fontSize: s(24), fill: COLORS.primary }}
			/>
			<Text x={lx} y={secDc + s(44)}
				text={"If the game is refreshed or disconnected during an\nactive round, the round will still be settled on the\nserver. Upon reloading, the game automatically\nrestores the in-progress round so you can view\nthe result.\n\nYour previously selected stake amount is preserved\nacross sessions.\n\nAll round outcomes are determined by the server.\nClient-side interruptions do not affect the fairness\nor settlement of any round."}
				style={{ ...body, fontSize: fs, fill: 0xddeeff, wordWrap: true, wordWrapWidth: colW, lineHeight: lh }}
			/>

			<!-- --- FOOTER ---------------------------------------------- -->
			{@const secFoot = s(4130)}
			<Graphics draw={(g) => {
				g.moveTo(lx, secFoot - s(10)); g.lineTo(rx, secFoot - s(10));
				g.stroke({ width: 1, color: COLORS.primary, alpha: 0.15 });
			}} />
			<Text x={lx} y={secFoot}
				text={"Malfunction voids all pays and plays. A consistent\ninternet connection is required. In the event of a\ndisconnection, reload the game to finish any uncompleted\nbets. The expected return is calculated over many spins.\nAnimations are not representative of any physical device,\nand are for illustrative purposes only. TM and \u00a9 2025 Stake Engine."}
				style={{ ...body, fontSize: s(15), fill: 0x667788, wordWrap: true, wordWrapWidth: colW, lineHeight: s(26) }}
			/>

		</Container>
	</Container>

	<!-- -- Scroll indicator (thin bar on right) --------------------- -->
	{@const scrollBarH = viewH * (viewH / totalH)}
	{@const scrollBarY = -ph / 2 + topBarH + (viewH - scrollBarH) * (-infoScrollY / maxScroll || 0)}
	<Graphics draw={(g) => {
		g.roundRect(pw / 2 - s(6), scrollBarY, s(3), scrollBarH, s(2));
		g.fill({ color: COLORS.primary, alpha: 0.35 });
	}} />

	<!-- Fixed bottom: CLOSE button -->
	<Graphics
		draw={(g) => {
			g.roundRect(-s(60), ph / 2 - botBarH + s(6), s(120), s(36), s(18));
			g.fill({ color: COLORS.accent, alpha: 1 });
		}}
		eventMode="static"
		cursor="pointer"
		onpointerup={() => { infoOpen = false; }}
	/>
	<Text anchor={{ x: 0.5, y: 0.5 }} y={ph / 2 - botBarH + s(24)}
		text="CLOSE"
		style={{ fontFamily: 'Poppins', fontSize: s(14), fontWeight: '700', fill: 0xffffff }}
	/>
</Container>
{/if}

<!-- Scatter Free Spins Message overlay — removed, using PNG display in SystemOverrideIntro instead -->

