<script lang="ts">
	/**
	 * MAX WIN - Win Notification Effect
	 * Shows WIN NOTIF image within the frame like a photo in a picture frame
	 */
	import { Container, Graphics, Text, REM, Sprite } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { BOARD_SIZES, FRAME_PADDING } from '../game/constants';
	import { stateBet } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';
	import { audioManager } from '../game/audioManager';
	import { resolveMaxWin } from '../game/roundRuntimeState';

	const context = getContext();

	let show = $state(false);
	let animationPhase = $state(0);
	let winAmount = $state(0);

	let layout = $derived(context.stateGameDerived.boardLayout());
	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	const WIN_NOTIF_RATIO = 5888 / 3928;
	/** Decorative frame art aspect (matches BoardFrame / FrameBorder). */
	const FRAME_ASPECT = 4764 / 3596;
	/** Blue fill scale inside the frame — must match BoardFrame.svelte `BG_SCALE`. */
	const WIN_NOTIF_FRAME_BG_SCALE = 0.82;
	/** Keep the PNG a hair inside the blue inner fill (not the outer metallic rim). */
	const WIN_NOTIF_INSIDE_BLUE = 0.98;

	const designS = (px: number) =>
		px * Math.min(canvasSizes.width / 1366, canvasSizes.height / 768);
	// WIN NOTIF — extra scale on narrow canvases; desktop uses min scale 1 → fit drives size via blue-fill cap below
	let notifScale = $derived(
		Math.max(
			1,
			Math.min(1.28, 520 / Math.min(canvasSizes.width, canvasSizes.height)),
		),
	);
	let notifHDesired = $derived((BOARD_SIZES.height + FRAME_PADDING * 0.35) * notifScale);
	let notifWDesired = $derived(notifHDesired * WIN_NOTIF_RATIO);
	let frameOuterW = $derived(BOARD_SIZES.width + FRAME_PADDING * 2);
	let frameOuterH = $derived(frameOuterW / FRAME_ASPECT);
	/** Cap to BoardFrame blue inner fill — all breakpoints (grid-only cap left gaps on desktop too). */
	let maxNotifW = $derived(frameOuterW * WIN_NOTIF_FRAME_BG_SCALE * WIN_NOTIF_INSIDE_BLUE);
	let maxNotifH = $derived(
		(frameOuterH * WIN_NOTIF_FRAME_BG_SCALE - 20) * WIN_NOTIF_INSIDE_BLUE,
	);
	let notifFitScale = $derived(
		Math.min(1, maxNotifW / notifWDesired, maxNotifH / notifHDesired),
	);
	let notifH = $derived(notifHDesired * notifFitScale);
	let notifW = $derived(notifWDesired * notifFitScale);
	let amountFont = $derived(Math.max(REM * 2.8, designS(40), canvasSizes.width * 0.065));
	let continueFont = $derived(Math.max(REM * 1.1, designS(17)));
	let continueBtnW = $derived(Math.max(220, designS(260)));
	let continueBtnH = $derived(Math.max(52, designS(58)));

	let lastIncomingAmount = $state(0);

	const showMaxWin = (amount: number) => {
		// Only show the WIN NOTIF + Continue in 750× (MAXWIN) bet mode — base-game caps use other VFX
		if (stateBet.activeBetModeKey !== 'MAXWIN') {
			return;
		}

		lastIncomingAmount = amount;
		winAmount = amount;
		show = true;
		animationPhase = 0;

		// Phase animations — fast sequence, character already switched via maxWinTriggered
		setTimeout(() => { animationPhase = 1; }, 100);
		setTimeout(() => { animationPhase = 2; audioManager.playSfx('cardSound'); }, 400);
		setTimeout(() => { animationPhase = 3; audioManager.playSfx('button2'); }, 800);
		// No auto-close - user must click Continue
	}

	const normalisedWinAmount = () => stateBet.wageredBetAmount * (winAmount / 100);
	const formatCurrency = (value: number) =>
		numberToCurrencyString(value);

	context.eventEmitter.subscribeOnMount({
		maxWinTriggered: (payload: { amount?: number }) => {
			showMaxWin(payload?.amount ?? 0);
		},
		maxWinAnimation: (payload?: { amount?: number }) => {
			// Fires after maxWinTriggered; use payload so we never open with a stale 0
			showMaxWin(payload?.amount ?? lastIncomingAmount);
		},
		winUpdate: (payload: { amount?: number; winLevelData?: { alias?: string } }) => {
			if (payload.winLevelData?.alias === 'max') {
				showMaxWin(payload.amount ?? 0);
			}
		},
	});

	function handleContinue() {
		audioManager.playButtonClick();
		// Stop all max win sounds, then force switch to gameplay music
		audioManager.stopAllSfx();
		audioManager.stopMusic(100);
		setTimeout(() => audioManager.playGameplayMusic(), 150);
		show = false;
		animationPhase = 0;
		// Re-enable spinning now that the player has acknowledged the win
		context.eventEmitter.broadcast({ type: 'spinButtonEnable' });
		resolveMaxWin();
	}
</script>

{#if show}
	<!-- WIN NOTIF cover — behind frame border, covering symbols -->
	<Container zIndex={189}>
		<Sprite
			key="gameWinNotif"
			anchor={{ x: 0.5, y: 0.5 }}
			x={layout.x}
			y={layout.y}
			width={notifW}
			height={notifH}
		/>
	</Container>

	<!-- Win amount + Continue button -->
	<Container zIndex={190}>
		{#if animationPhase >= 2}
			<!-- Win amount: upper section of WIN NOTIF, above the SYSTEM OVERRIDE text -->
			<Container x={layout.x} y={layout.y - notifH * 0.27}>
				<Text
					anchor={{ x: 0.5, y: 0.5 }}
					text={formatCurrency(normalisedWinAmount())}
					style={{
						fontFamily: 'Poppins',
						fontSize: amountFont,
						fontWeight: '700',
						fill: 0xffffff,
						dropShadow: {
							color: 0x000000,
							blur: 10,
							distance: 4,
							angle: Math.PI / 4,
						},
					}}
				/>
			</Container>
		{/if}

		{#if animationPhase >= 3}
			<!-- Continue button: lower section of WIN NOTIF -->
			<Container
				x={layout.x}
				y={layout.y + notifH * 0.42}
				eventMode="static"
				cursor="pointer"
				onpointerup={handleContinue}
			>
				<Graphics
					draw={(g) => {
						const btnW = continueBtnW;
						const btnH = continueBtnH;
						const r = Math.min(26, btnH * 0.42);
						// Solid dark background for contrast
						g.roundRect(-btnW/2, -btnH/2, btnW, btnH, r);
						g.fill({ color: 0x000000, alpha: 0.55 });
						g.roundRect(-btnW/2, -btnH/2, btnW, btnH, r);
						g.stroke({ color: 0xffffff, width: 2.5, alpha: 0.9 });
					}}
				/>
				<Text
					anchor={{ x: 0.5, y: 0.5 }}
					text="CONTINUE"
					style={{
						fontFamily: 'Poppins',
						fontSize: continueFont,
						fontWeight: '600',
						fill: 0xffffff,
						letterSpacing: 3,
					}}
				/>
			</Container>
		{/if}
	</Container>
{/if}
