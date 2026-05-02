<script lang="ts">
	/**
	 * BIG WIN / SUPER WIN / MEGA WIN — fullscreen dimmer + banner MP4 + count-up.
	 * Lives at App root (canvas pixel space), not MainContainer, so HUD layers cannot occlude it.
	 * Promise returned from `winTierCelebration` resolves after hold — book awaits before continuing.
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { bookEventAmountToNormalisedAmount, numberToCurrencyString } from 'utils-shared/amount';
	import { assetPath } from '../game/assetPath';
	import type { WinLevelData } from '../game/winLevelMap';
	import WinTierVideo from './WinTierVideo.svelte';

	const context = getContext();

	let visible = $state(false);
	let displayName = $state('');
	let displayColor = $state(0xffd700);
	let bannerKey = $state('');
	let bannerVideoSrc = $state('');
	let targetAmount = $state(0);
	let currentAmount = $state(0);
	let phase = $state(0);
	let bannerScale = $state(0);
	let bgAlpha = $state(0);

	const BANNER_VIDEOS: Record<string, string> = {
		bannerBigWin: assetPath('/assets/newui/newhud/BIG WIN ANIMATION HIT.mp4'),
		bannerSuperWin: assetPath('/assets/newui/newhud/SUPER WIN ANIMATION HIT.mp4'),
		bannerMegaWin: assetPath('/assets/newui/newhud/MEGA WIN ANIMATION HIT.mp4'),
	};

	let animFrame: number | null = null;
	let finishTimer: ReturnType<typeof setTimeout> | null = null;
	let countStartTime = 0;
	const COUNT_DURATION = 1500;
	/** Fallback hold when no banner MP4 */
	const HOLD_DURATION = 1800;
	/** Extra hold when MP4 plays — banner clips are ~4–6s */
	const HOLD_WITH_BANNER_VIDEO_MS = 5800;
	/** Align banner MP4 with character celebration — skip lead-in frames */
	const BANNER_PLAYBACK_START_SEC = 2;

	let canvasSizes = $derived(context.stateLayoutDerived.canvasSizes());
	let boardLayout = $derived(context.stateGameDerived.boardLayout());
	let mainLayout = $derived(context.stateLayoutDerived.mainLayout());

	let ml = $derived(mainLayout);
	let pivotX = $derived(ml.width * 0.5);
	let pivotY = $derived(ml.height * 0.5);

	let boardCanvasX = $derived(ml.x + (boardLayout.x - pivotX) * ml.scale);
	let boardCanvasY = $derived(ml.y + (boardLayout.y - pivotY) * ml.scale);

	let bannerScaleEffective = $derived(Math.max(bannerScale, 0.08));

	let bannerVideoDisplayH = $derived(Math.min(Math.max(canvasSizes.height * 0.32, 240), 460));

	function cleanupTimers() {
		if (animFrame !== null) {
			cancelAnimationFrame(animFrame);
			animFrame = null;
		}
		if (finishTimer !== null) {
			clearTimeout(finishTimer);
			finishTimer = null;
		}
	}

	function startCelebration(winLevelData: WinLevelData, amount: number): Promise<void> {
		return new Promise((resolve) => {
			cleanupTimers();

			if (!winLevelData.displayName) {
				resolve();
				return;
			}

			let settled = false;
			const finish = () => {
				if (settled) return;
				settled = true;
				cleanupTimers();
				visible = false;
				phase = 0;
				bannerVideoSrc = '';
				context.eventEmitter.broadcast({ type: 'characterResumeIdleAfterWinTierBanner' });
				resolve();
			};

			displayName = winLevelData.displayName;
			displayColor = winLevelData.displayColor ?? 0xffd700;
			bannerKey = winLevelData.bannerKey ?? '';
			bannerVideoSrc = BANNER_VIDEOS[bannerKey] ?? '';
			targetAmount = amount;
			currentAmount = 0;
			visible = true;
			phase = 1;
			bannerScale = 0;
			bgAlpha = 0;

			const startTime = performance.now();

			function animateIntro(now: number) {
				const elapsed = now - startTime;
				const progress = Math.min(elapsed / 400, 1);
				const t = progress < 1 ? 1 - Math.pow(1 - progress, 3) : 1;
				bannerScale = t * 1.0;
				bgAlpha = Math.min(progress * 0.8, 0.8);

				if (progress < 1) {
					animFrame = requestAnimationFrame(animateIntro);
				} else {
					phase = 2;
					countStartTime = performance.now();
					animFrame = requestAnimationFrame(animateCount);
				}
			}

			function animateCount(now: number) {
				const elapsed = now - countStartTime;
				const progress = Math.min(elapsed / COUNT_DURATION, 1);
				const t = 1 - Math.pow(1 - progress, 3);
				currentAmount = Math.round(t * targetAmount);

				if (progress < 1) {
					animFrame = requestAnimationFrame(animateCount);
				} else {
					currentAmount = targetAmount;
					phase = 3;
					const holdMs = bannerVideoSrc ? HOLD_WITH_BANNER_VIDEO_MS : HOLD_DURATION;
					finishTimer = setTimeout(finish, holdMs);
				}
			}

			animFrame = requestAnimationFrame(animateIntro);
		});
	}

	context.eventEmitter.subscribeOnMount({
		winTierCelebration: ({ winLevelData, amount }: { winLevelData: WinLevelData; amount: number }) => {
			return startCelebration(winLevelData, amount);
		},
	});

	const amountToCurrency = (bookAmount: number) =>
		numberToCurrencyString(bookEventAmountToNormalisedAmount(bookAmount));
</script>

{#if visible}
	<!-- Full canvas dimmer — above HUD/chrome -->
	<Container zIndex={920}>
		<Graphics
			draw={(g) => {
				g.rect(0, 0, canvasSizes.width, canvasSizes.height);
				g.fill({ color: 0x000000, alpha: bgAlpha });
			}}
		/>
	</Container>

	<Container x={boardCanvasX} y={boardCanvasY} zIndex={925}>
		{#if bannerVideoSrc}
			{#key bannerVideoSrc}
				<WinTierVideo
					x={0}
					y={-30}
					height={bannerVideoDisplayH}
					scale={bannerScaleEffective * 0.82}
					src={bannerVideoSrc}
					loop={false}
					zIndex={0}
					greenScreen={false}
					playbackStartSeconds={BANNER_PLAYBACK_START_SEC}
				/>
			{/key}
		{:else}
			<Graphics
				draw={(g) => {
					g.circle(0, -30, 200);
					g.fill({ color: displayColor, alpha: 0.15 * bannerScaleEffective });
					g.circle(0, -30, 120);
					g.fill({ color: displayColor, alpha: 0.25 * bannerScaleEffective });
				}}
			/>
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={-30}
				scale={{ x: bannerScaleEffective, y: bannerScaleEffective }}
				text={displayName}
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 4,
					fontWeight: '900',
					fill: displayColor,
					stroke: { color: 0x000000, width: 6 },
					dropShadow: {
						color: displayColor,
						blur: 20,
						distance: 0,
					},
				}}
			/>
		{/if}

		{#if phase >= 2}
			<Text
				anchor={{ x: 0.5, y: 0.5 }}
				y={bannerVideoSrc ? Math.min(bannerVideoDisplayH * 0.42, 130) : 50}
				text={amountToCurrency(currentAmount)}
				style={{
					fontFamily: 'Poppins',
					fontSize: REM * 2.8,
					fontWeight: '700',
					fill: 0xffffff,
					stroke: { color: 0x000000, width: 4 },
					dropShadow: {
						color: 0x000000,
						blur: 10,
						distance: 3,
						angle: Math.PI / 4,
					},
				}}
			/>
		{/if}
	</Container>
{/if}
