<script lang="ts">
	/**
	 * MAX WIN - God Mode Spin Button with Auto Spin
	 * Positioned on the right side to avoid UI overlap
	 */
	import { Container, Graphics, Text, REM } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';

	const context = getContext();
	
	let spinning = $state(false);
	let disabled = $state(false);
	let isHovered = $state(false);
	let isPressed = $state(false);
	let autoSpinActive = $state(false);
	let autoHovered = $state(false);
	let autoPressed = $state(false);
	
	context.eventEmitter.subscribeOnMount({
		spinStart: () => { spinning = true; },
		spinEnd: () => { spinning = false; },
		spinButtonDisable: () => { disabled = true; },
		spinButtonEnable: () => { disabled = false; },
	});
	
	// Check auto spin state from game context
	$effect(() => {
		autoSpinActive = context.stateGame.autoSpinActive || false;
	});
	
	function handleClick() {
		if (spinning || disabled) return;
		context.eventEmitter.broadcast({ type: 'bet' });
	}
	
	function handleAutoClick() {
		if (autoSpinActive) {
			context.eventEmitter.broadcast({ type: 'stopAutoSpin' });
		} else if (!spinning && !disabled) {
			context.eventEmitter.broadcast({ type: 'autoBet' });
		}
	}
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
	
	// Position on right side of screen, vertically centered with board
	let x = $derived(layout.width - 100);
	let y = $derived(layout.height * 0.42);
	
	const buttonRadius = 60;
</script>

<Container
	{x}
	{y}
	zIndex={100}
>
	<!-- MAX WIN Logo above button -->
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={-buttonRadius - 70}
		text="MAX WIN"
		style={{
			fontFamily: 'Poppins',
			fontSize: REM * 1.8,
			fontWeight: '900',
			fill: COLORS.primary,
			letterSpacing: 4,
			dropShadow: true,
			dropShadowColor: COLORS.primary,
			dropShadowBlur: 15,
			dropShadowAlpha: 0.6,
		}}
	/>
	
	<!-- God Mode Tagline -->
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={-buttonRadius - 45}
		text="10,000× OR NOTHING"
		style={{
			fontFamily: 'Poppins',
			fontSize: REM * 0.55,
			fontWeight: '700',
			fill: COLORS.maxWin,
			letterSpacing: 2,
		}}
	/>
	
	<!-- Chance indicator -->
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={-buttonRadius - 25}
		text="1 in 7 chance"
		style={{
			fontFamily: 'Poppins',
			fontSize: REM * 0.5,
			fontWeight: '600',
			fill: COLORS.override,
			letterSpacing: 1,
		}}
	/>

	<!-- Outer glow effect -->
	<Graphics
		draw={(g) => {
			const glowColor = spinning ? COLORS.override : COLORS.primary;
			g.circle(0, 0, buttonRadius + 10);
			g.fill({ color: glowColor, alpha: isHovered ? 0.4 : 0.25 });
		}}
	/>
	
	<!-- Button background -->
	<Graphics
		draw={(g) => {
			const scale = isPressed ? 0.95 : 1;
			const r = buttonRadius * scale;
			
			// Outer ring border
			g.circle(0, 0, r);
			g.stroke({ width: 4, color: spinning ? 0x666666 : COLORS.primary, alpha: 1 });
			
			// Inner fill
			g.circle(0, 0, r - 5);
			g.fill({ color: spinning ? 0x1a1a2e : 0x0a0a1a, alpha: 0.95 });
			
			// Inner accent ring
			g.circle(0, 0, r - 12);
			g.stroke({ width: 2, color: spinning ? 0x444444 : COLORS.accent, alpha: 0.5 });
			
			// Center dot when spinning
			if (spinning) {
				g.circle(0, 0, 10);
				g.fill({ color: COLORS.override, alpha: 1 });
			}
		}}
		eventMode={disabled ? 'none' : 'static'}
		cursor={disabled || spinning ? 'default' : 'pointer'}
		onpointerdown={() => { isPressed = true; }}
		onpointerup={() => { isPressed = false; handleClick(); }}
		onpointerupoutside={() => { isPressed = false; }}
		onpointerover={() => { isHovered = true; }}
		onpointerout={() => { isHovered = false; isPressed = false; }}
	/>
	
	{#if !spinning}
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			text="SPIN"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.4,
				fontWeight: '900',
				fill: disabled ? 0x444444 : COLORS.primary,
				letterSpacing: 3,
			}}
		/>
	{:else}
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			text="⬛"
			style={{
				fontFamily: 'Arial',
				fontSize: REM * 1.2,
				fill: COLORS.override,
			}}
		/>
	{/if}
	
	<!-- God Mode label below button -->
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={buttonRadius + 20}
		text="GOD MODE"
		style={{
			fontFamily: 'Poppins',
			fontSize: REM * 0.6,
			fontWeight: '700',
			fill: COLORS.primary,
			letterSpacing: 2,
		}}
	/>
	<Text
		anchor={{ x: 0.5, y: 0.5 }}
		y={buttonRadius + 38}
		text="ACTIVE"
		style={{
			fontFamily: 'Poppins',
			fontSize: REM * 0.5,
			fontWeight: '700',
			fill: COLORS.accent,
			letterSpacing: 1,
		}}
	/>
	
	<!-- Auto Spin Button -->
	<Container y={buttonRadius + 75}>
		<Graphics
			draw={(g) => {
				const scale = autoPressed ? 0.95 : 1;
				const w = 80 * scale;
				const h = 30 * scale;
				
				// Background
				g.roundRect(-w/2, -h/2, w, h, 6);
				g.fill({ color: autoSpinActive ? COLORS.accent : 0x1a1a2e, alpha: 0.9 });
				
				// Border
				g.roundRect(-w/2, -h/2, w, h, 6);
				g.stroke({ width: 2, color: autoSpinActive ? COLORS.accent : COLORS.secondary, alpha: autoHovered ? 1 : 0.7 });
			}}
			eventMode="static"
			cursor="pointer"
			onpointerdown={() => { autoPressed = true; }}
			onpointerup={() => { autoPressed = false; handleAutoClick(); }}
			onpointerupoutside={() => { autoPressed = false; }}
			onpointerover={() => { autoHovered = true; }}
			onpointerout={() => { autoHovered = false; autoPressed = false; }}
		/>
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			text={autoSpinActive ? "STOP" : "AUTO"}
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.6,
				fontWeight: '700',
				fill: autoSpinActive ? 0xffffff : COLORS.secondary,
				letterSpacing: 2,
			}}
		/>
	</Container>
</Container>
