<script lang="ts">
	/**
	 * MAX WIN - Free Spin Intro (Scatter Trigger Celebration)
	 * Shows the "You have won X free spins!" PNG within the board frame.
	 * Player can tap anywhere to continue (or wait for max display time); then
	 * scatter flow continues to "press anywhere" on full screen for the final ack.
	 */
	import { Container, Sprite, Graphics, Text } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { BOARD_SIZES } from '../game/constants';

	const context = getContext();

	let visible = $state(false);
	let isRetrigger = $state(false);

	let boardLayout = $derived(context.stateGameDerived.boardLayout());

	const INTRO_RATIO = 1536 / 1024;
	const coverH = BOARD_SIZES.height + 40;
	const coverW = coverH * INTRO_RATIO;

	/** Resolves `freeSpinIntroUpdate` async — set by handler, cleared by continue or timeout */
	let introWaitDone: (() => void) | null = null;
	let introTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		let raf: number;
		let last = performance.now();
		const tick = (now: number) => {
			if (now - last >= 50) {
				introPulse++;
				last = now;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
	let introPulse = $state(0);
	let promptAlpha = $derived(0.45 + Math.sin(introPulse * 0.12) * 0.45);

	function finishIntroWait() {
		if (introTimer) {
			clearTimeout(introTimer);
			introTimer = null;
		}
		if (introWaitDone) {
			const d = introWaitDone;
			introWaitDone = null;
			d();
		}
	}

	context.eventEmitter.subscribeOnMount({
		freeSpinIntroShow: () => {
			visible = true;
			isRetrigger = false;
		},
		freeSpinRetriggerIntroShow: () => {
			visible = true;
			isRetrigger = true;
		},
		freeSpinIntroHide: () => {
			visible = false;
			finishIntroWait();
		},
		freeSpinIntroContinue: () => {
			finishIntroWait();
		},
		freeSpinIntroUpdate: async () => {
			await new Promise<void>((resolve) => {
				let settled = false;
				const done = () => {
					if (settled) return;
					settled = true;
					if (introTimer) {
						clearTimeout(introTimer);
						introTimer = null;
					}
					introWaitDone = null;
					resolve();
				};
				introWaitDone = done;
				introTimer = setTimeout(done, 3500);
			});
		},
	});
</script>

{#if visible}
	<!-- Same stacking as outro: below FrameBorder (zIndex 190) so the frame draws on top -->
	<Container zIndex={180} x={boardLayout.x} y={boardLayout.y}>
		<Graphics
			isMask
			draw={(g) => {
				g.roundRect(-coverW / 2, -coverH / 2, coverW, coverH, 14);
				g.fill(0xffffff);
			}}
		/>
		<Sprite
			key={isRetrigger ? 'freeSpinsWon5Screen' : 'freeSpinsWonScreen'}
			anchor={{ x: 0.5, y: 0.5 }}
			width={coverW}
			height={coverH}
			eventMode="none"
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={coverH * 0.36}
			text="PRESS ANYWHERE TO CONTINUE"
			alpha={promptAlpha}
			style={{
				fontFamily: 'Poppins, system-ui, sans-serif',
				fontSize: 18,
				fontWeight: '800',
				fill: 0xffffff,
				letterSpacing: 1,
				dropShadow: { color: 0x000000, blur: 6, distance: 0, alpha: 0.9 },
			}}
			eventMode="none"
		/>
		<!-- Topmost hit target so taps register over art + text -->
		<Graphics
			zIndex={10}
			eventMode="static"
			cursor="pointer"
			onpointerup={() => {
				context.eventEmitter.broadcast({ type: 'freeSpinIntroContinue' });
			}}
			draw={(g) => {
				g.roundRect(-coverW / 2, -coverH / 2, coverW, coverH, 14);
				g.fill({ color: 0x000000, alpha: 0.01 });
			}}
		/>
	</Container>
{/if}
