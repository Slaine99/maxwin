/**
 * MAX WIN - Assets Configuration
 * All game assets for sprites and UI
 */

import { assetPath } from './assetPath';

const asset = (path: string) => assetPath(`/assets/${path}`);

export default {
	// ── Legacy / fallback UI Assets ──────────────────────────────────────────
	background: {
		type: 'sprite',
		src: asset('ui/Background.png'),
		preload: true,
	},
	frame: {
		type: 'sprite',
		src: asset('ui/Frame.png'),
		preload: true,
	},
	maxwinLogo: {
		type: 'sprite',
		src: asset('ui/Maxwin.png'),
		preload: true,
	},

	// ── NEW: Loading Screen ───────────────────────────────────────────────────
	loadingBackground: {
		type: 'sprite',
		src: asset('newui/loading/BACKGROUND.png'),
		preload: true,
	},
	loadingLogo: {
		type: 'sprite',
		src: asset('newui/loading/LOGO.png'),
		preload: true,
	},
	loadingBar: {
		type: 'sprite',
		src: asset('newui/loading/Rectangle 2.png'),
		preload: true,
	},

	// ── NEW: Main Menu / Start Screen ─────────────────────────────────────────
	menuBackground: {
		type: 'sprite',
		src: asset('newui/mainmenu/MAIN MENU LATEST.png'),
		preload: true,
	},
	/** Portrait / phone HUD — full-screen BG includes baked “HOW IT WORKS” artwork */
	mobileStartScreenBg: {
		type: 'sprite',
		src: asset('newui/newhud/MOBILE START SCREEN BG.png'),
		preload: true,
	},
	mobileStartSlider1: {
		type: 'sprite',
		src: asset('newui/newhud/MOBILE START SLIDER 1.png'),
		preload: true,
	},
	mobileStartSlider2: {
		type: 'sprite',
		src: asset('newui/newhud/MOBILE START SLIDER 2.png'),
		preload: true,
	},
	mobileStartSlider3: {
		type: 'sprite',
		src: asset('newui/newhud/MOBILE START SLIDER 3.png'),
		preload: true,
	},
	menuLogo: {
		type: 'sprite',
		src: asset('newui/mainmenu/LOGO.png'),
		preload: true,
	},
	menuCharacter: {
		type: 'sprite',
		src: asset('newui/mainmenu/Maxwin 3.png'),
		preload: true,
	},
	menuHowItWorks: {
		type: 'sprite',
		src: asset('newui/mainmenu/HOW IT WORKS.png'),
		preload: true,
	},
	menuHowItWorksAlt: {
		type: 'sprite',
		src: asset('newui/mainmenu/HOW IT WORKS-1.png'),
	},
	menuLabelYouGet: {
		type: 'sprite',
		src: asset('newui/mainmenu/YOU GET 1 SPIN.png'),
		preload: true,
	},
	menuLabelNoWin: {
		type: 'sprite',
		src: asset('newui/mainmenu/NO WIN OR MAX WIN.png'),
		preload: true,
	},
	menuLabelOneShot: {
		type: 'sprite',
		src: asset('newui/mainmenu/ONE SHOT. BIG REWARD.png'),
		preload: true,
	},
	menuPressAnywhere: {
		type: 'sprite',
		src: asset('newui/mainmenu/PRESS ANYWHERE TO CONTINUE.png'),
		preload: true,
	},
	menuPressAnywhereAlt: {
		type: 'sprite',
		src: asset('newui/mainmenu/PRESS ANYWHERE TO CONTINUE-1.png'),
	},
	menuBullet1: {
		type: 'sprite',
		src: asset('newui/mainmenu/image 1.png'),
		preload: true,
	},
	menuBullet2: {
		type: 'sprite',
		src: asset('newui/mainmenu/image 2.png'),
		preload: true,
	},
	menuBullet3: {
		type: 'sprite',
		src: asset('newui/mainmenu/image 4.png'),
		preload: true,
	},
	menuRect1: {
		type: 'sprite',
		src: asset('newui/mainmenu/Rectangle 1.png'),
		preload: true,
	},
	menuRect2: {
		type: 'sprite',
		src: asset('newui/mainmenu/Rectangle 2.png'),
		preload: true,
	},
	menuUIBackground: {
		type: 'sprite',
		src: asset('newui/mainmenu/UI BACKGROUND.png'),
		preload: true,
	},

	// ── NEW: Gameplay Screen UI ────────────────────────────────────────────────
	gameBackground: {
		type: 'sprite',
		src: asset('newui/start/BACKGROUND.png'),
		preload: true,
	},
	gameLogo: {
		type: 'sprite',
		src: asset('newui/start/LOGO.png'),
		preload: true,
	},
	gameCharacter: {
		type: 'sprite',
		src: asset('newui/start/CHARACTER.png'),
		preload: true,
	},
	gameFrameOverlay: {
		type: 'sprite',
		src: asset('newui/start/FRAME OVERLAY 1.png'),
		preload: true,
	},
	gameFrameBackground: {
		type: 'sprite',
		src: asset('newui/start/frame background 1.png'),
		preload: true,
	},
	gameFrameOverlayBackground: {
		type: 'sprite',
		src: asset('newui/start/frame-overlay-background.png'),
		preload: true,
	},
	gameUIBackground: {
		type: 'sprite',
		src: asset('newui/start/UI BACKGROUND.png'),
		preload: true,
	},
	gameUIBackgroundAlt: {
		type: 'sprite',
		src: asset('newui/start/UI BACKGROUND-1.png'),
	},
	gameSpinIconBg: {
		type: 'sprite',
		src: asset('newui/start/SPIN ICON.png'),
		preload: true,
	},
	gameSpinIcon: {
		type: 'sprite',
		src: asset('newui/start/SPIN ICONN.png'),
		preload: true,
	},
	gameSpinIconAlt: {
		type: 'sprite',
		src: asset('newui/start/SPIN ICONN-1.png'),
		preload: true,
	},
	gameAutoplayIcon: {
		type: 'sprite',
		src: asset('newui/start/AUTOPLAY ICON.png'),
		preload: true,
	},
	gameInfoIcon: {
		type: 'sprite',
		src: asset('newui/start/info 1.png'),
		preload: true,
	},
	gameVolumeIcon: {
		type: 'sprite',
		src: asset('newui/start/volume 1.png'),
		preload: true,
	},
	gameUpArrow: {
		type: 'sprite',
		src: asset('newui/start/UP ARROW.png'),
		preload: true,
	},
	gameDownArrow: {
		type: 'sprite',
		src: asset('newui/start/DOWN ARROW.png'),
		preload: true,
	},
	gameDemoBalance: {
		type: 'sprite',
		src: asset('newui/start/DEMO BALANCE.png'),
		preload: true,
	},
	gameDemoBet: {
		type: 'sprite',
		src: asset('newui/start/DEMO BET.png'),
		preload: true,
	},
	gameMaxWinIcon: {
		type: 'sprite',
		src: asset('newui/start/MAX WIN ICON.png'),
		preload: true,
	},
	gameMaxWinIcon1: {
		type: 'sprite',
		src: asset('newui/start/MAX WIN ICON-1.png'),
	},
	gameMaxWinIcon2: {
		type: 'sprite',
		src: asset('newui/start/MAX WIN ICON2.png'),
	},
	gameStarsOverlay: {
		type: 'sprite',
		src: asset('newui/start/stars overlay 1.png'),
	},
	gameWinNotif: {
		type: 'sprite',
		src: asset('newui/start/max-win-notification.png'),
		preload: true,
	},
	gameWin: {
		type: 'sprite',
		src: asset('newui/start/WIN.png'),
	},
	gameMaxwin1: {
		type: 'sprite',
		src: asset('newui/start/Maxwin 1.png'),
	},
	gameMaxwin2: {
		type: 'sprite',
		src: asset('newui/start/Maxwin 2.png'),
	},

	// ── NEW: Error / Overlay Assets ────────────────────────────────────────────
	overlayError: {
		type: 'sprite',
		src: asset('newui/start/OVERLAY FOR ERROR SCREEN.png'),
		preload: true,
	},
	overlayWinNotif: {
		type: 'sprite',
		src: asset('newui/start/OVERLAY FOR WIN NOTIF.png'),
	},
	overlayFrame: {
		type: 'sprite',
		src: asset('newui/start/OVERLAY FOR FRAME SCREEN.png'),
	},
	errorImage: {
		type: 'sprite',
		src: asset('newui/start/error image 2 1.png'),
		preload: true,
	},
	errorImage1Row: {
		type: 'sprite',
		src: asset('newui/start/ONE FOURTHS ERROR - MAX WIN NOT FOUND.png'),
		preload: true,
	},
	errorImage2Row: {
		type: 'sprite',
		src: asset('newui/start/TWO FOURTHS ERROR - MAX WIN NOT FOUND.png'),
		preload: true,
	},
	errorImage3Row: {
		type: 'sprite',
		src: asset('newui/start/THREE FOURTHS ERROR - MAX WIN NOT FOUND.png'),
		preload: true,
	},
	gameWinNotifVibrant: {
		type: 'sprite',
		src: asset('newui/start/max-win-notification.png'),
		preload: true,
	},

	// ── Column divider line ────────────────────────────────────────────────────
	columnDivider: {
		type: 'sprite',
		src: asset('newui/start/Line 1.png'),
		preload: true,
	},

	// ── Ellipse glow behind winning symbols ────────────────────────────────────
	symGlow1: {
		type: 'sprite',
		src: asset('newui/start/Ellipse 1.png'),
		preload: true,
	},
	symGlow2: {
		type: 'sprite',
		src: asset('newui/start/Ellipse 2.png'),
	},
	symGlow3: {
		type: 'sprite',
		src: asset('newui/start/Ellipse 3.png'),
	},

	// ── NEW: Symbols (Kawaii style) ────────────────────────────────────────────
	// (Max win + scatter on reels: `ReelSymbol` + paytable use optimized spritesheet JSON, not these PNGs.)
	symMaxWin2: {
		type: 'sprite',
		src: asset('newui/start/MAX WIN ICON-1.png'),
		preload: true,
	},
	symCrown2: {
		type: 'sprite',
		src: asset('newui/start/crown 2.png'),
		preload: true,
	},
	symCrown: {
		type: 'sprite',
		src: asset('newui/start/image 28.png'),
		preload: true,
	},
	symCoin: {
		type: 'sprite',
		src: asset('newui/start/coin 2.png'),
		preload: true,
	},
	symCoin2: {
		type: 'sprite',
		src: asset('newui/start/coin.png'),
		preload: true,
	},
	symRing: {
		type: 'sprite',
		src: asset('newui/start/ring.png'),
		preload: true,
	},
	symRing2: {
		type: 'sprite',
		src: asset('newui/start/ring 3.png'),
	},
	symStar: {
		type: 'sprite',
		src: asset('newui/start/star 2.png'),
		preload: true,
	},
	symStar2: {
		type: 'sprite',
		src: asset('newui/start/star 3.png'),
	},
	symBell: {
		type: 'sprite',
		src: asset('newui/start/bell.png'),
		preload: true,
	},
	symBell2: {
		type: 'sprite',
		src: asset('newui/start/bell 2.png'),
	},
	symHeart: {
		type: 'sprite',
		src: asset('newui/start/heart.png'),
		preload: true,
	},
	symHeart2: {
		type: 'sprite',
		src: asset('newui/start/heart 2.png'),
	},
	symDice: {
		type: 'sprite',
		src: asset('newui/start/dice.png'),
		preload: true,
	},
	symDice2: {
		type: 'sprite',
		src: asset('newui/start/dice 2.png'),
	},

	// ── Filler symbols (non-paying, visually distinct) ────────────────────────
	symClover: {
		type: 'sprite',
		src: asset('newui/start/clover.png'),
		preload: true,
	},
	symCocktail: {
		type: 'sprite',
		src: asset('newui/start/cocktail.png'),
		preload: true,
	},

	// ── Wild & Scatter ─────────────────────────────────────────────────────────
	// Wild tile — single PNG (not an atlas). File: static/assets/newui/start/WILD.png
	symWild: {
		type: 'sprite',
		src: asset('newui/start/WILD.png'),
		preload: true,
	},

	// ── Win Tier Banners ───────────────────────────────────────────────────────
	bannerBigWin: {
		type: 'sprite',
		src: asset('newui/start/Big win in pixelated glory.png'),
		preload: true,
	},
	bannerMegaWin: {
		type: 'sprite',
		src: asset('newui/start/Mega win in pixel glory.png'),
		preload: true,
	},
	bannerSuperWin: {
		type: 'sprite',
		src: asset('newui/start/Super win glowing effect.png'),
		preload: true,
	},

	// ── Scatter / Free Spin Screens ────────────────────────────────────────────
	scatterWonScreen: {
		type: 'sprite',
		src: asset('newui/start/SCATTER WON.png'),
		preload: true,
	},
	freeSpinsWonScreen: {
		type: 'sprite',
		src: asset('newui/start/you-have-won-10-free-spins.png'),
		preload: true,
	},
	freeSpinsWon5Screen: {
		type: 'sprite',
		src: asset('newui/start/you-have-won-5-free-spins.png'),
		preload: true,
	},
	youHaveWonAmount: {
		type: 'sprite',
		src: asset('newui/start/you-have-won-amount.png'),
		preload: true,
	},

	// ── Mode Buttons ───────────────────────────────────────────────────────────
	modeNormal: {
		type: 'sprite',
		src: asset('newui/start/MODE NORMAL MODE.png'),
		preload: true,
	},
	modeMaxWin: {
		type: 'sprite',
		src: asset('newui/start/MODE MAX WIN.png'),
		preload: true,
	},

	// ── Buy Bonus Popup ────────────────────────────────────────────────────────
	buyBonusPopup: {
		type: 'sprite',
		src: asset('newui/start/buy-bonus-dialog.png'),
		preload: true,
	},
	buyBonusButton: {
		type: 'sprite',
		src: asset('newui/start/buy-bonus-button.png'),
		preload: true,
	},

	// ── New HUD Assets ─────────────────────────────────────────────────────────
	hudControlPanelBg: {
		type: 'sprite',
		src: asset('newui/newhud/NEW HUD BG with additional square on the side already just add the crown inside the separate box.png'),
		preload: true,
	},
	hudCrownBox: {
		type: 'sprite',
		src: asset('newui/newhud/Box Beside HUD BG for Crown Feature Buy Button.png'),
		preload: true,
	},
	hudCrownButton: {
		type: 'sprite',
		src: asset('newui/newhud/Crown Feature Buy Button.png'),
		preload: true,
	},
	hudBurgerIcon: {
		type: 'sprite',
		src: asset('newui/newhud/burger icon 1.png'),
		preload: true,
	},
	hudSpinIcon: {
		type: 'sprite',
		src: asset('newui/newhud/SPIN ICON.png'),
		preload: true,
	},
	hudUpArrow: {
		type: 'sprite',
		src: asset('newui/newhud/UP ARROW.png'),
		preload: true,
	},
	hudDownArrow: {
		type: 'sprite',
		src: asset('newui/newhud/DOWN ARROW.png'),
		preload: true,
	},
	hudInfoIcon: {
		type: 'sprite',
		src: asset('newui/newhud/info 1.png'),
		preload: true,
	},
	/** Stacked with turbo — same art as start-screen autoplay; active tint in GameUI.svelte */
	hudAutoplayIcon: {
		type: 'sprite',
		src: asset('newui/start/AUTOPLAY ICON.png'),
		preload: true,
	},
	hudLightningIcon: {
		type: 'sprite',
		src: asset('newui/newhud/LIGHTNING ICON.png'),
		preload: true,
	},
	// Crown menu overlay assets
	crownMenuBg: {
		type: 'sprite',
		src: asset('newui/newhud/BUY BONUS MAX WIN SELECTOR BACKGROUND.png'),
		preload: true,
	},
	crownMenuMaxWinCard: {
		type: 'sprite',
		src: asset('newui/newhud/MAX WIN ACTIVATE BUTTON SHOWS AFTER THE CROWN IS CLICKED SIDE BY SIDE WITH BUY BONUS.png'),
		preload: true,
	},
	crownMenuBuyBonusCard: {
		type: 'sprite',
		src: asset('newui/newhud/BUY BONUS ACTIVATE BUTTON SHOWS AFTER THE CROWN IS CLICKED SIDE BY SIDE WITH MAX WIN ACTIVATE BUTON.png'),
		preload: true,
	},
	crownMenuMaxWinBtn: {
		type: 'sprite',
		src: asset('newui/newhud/MAX WIN ACTIVATE BUTTON.png'),
		preload: true,
	},
	crownMenuBuyBonusBtn: {
		type: 'sprite',
		src: asset('newui/newhud/BUY BONUS ACTIVATE BUTTON.png'),
		preload: true,
	},
	crownMenuUpBtn: {
		type: 'sprite',
		src: asset('newui/newhud/BUY BONUS MAX WIN UP BUTTON.png'),
		preload: true,
	},
	crownMenuDownBtn: {
		type: 'sprite',
		src: asset('newui/newhud/BUY BONUS MAX WIN DOWN BUTTON.png'),
		preload: true,
	},

	// ── Counter Box ────────────────────────────────────────────────────────────
	counterBox: {
		type: 'sprite',
		src: asset('newui/start/COUNTER NUMBER.png'),
		preload: true,
	},

	// ── Legacy Symbol Assets (kept for fallback) ──────────────────────────────
	rLogo: {
		type: 'sprite',
		src: asset('symbols/R.png'),
		preload: true,
	},
	symbolCrown: {
		type: 'sprite',
		src: asset('symbols/Crown.png'),
	},
	symbolBolt: {
		type: 'sprite',
		src: asset('symbols/Bolt.png'),
	},
	symbolDiamond: {
		type: 'sprite',
		src: asset('symbols/Dimond.png'),
	},
	symbolSkull: {
		type: 'sprite',
		src: asset('symbols/Skull.png'),
	},
	symbolFire: {
		type: 'sprite',
		src: asset('symbols/Fire.png'),
	},
	symbol6: {
		type: 'sprite',
		src: asset('symbols/6.png'),
	},
	symbol7: {
		type: 'sprite',
		src: asset('symbols/7.png'),
	},
	symbolR: {
		type: 'sprite',
		src: asset('symbols/R.png'),
	},
} as const;
