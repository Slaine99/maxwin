<script lang="ts">
	/**
	 * MAX WIN - Loading Screen
	 * With beating R logo animation
	 */
	import { Container, Text, REM, Graphics, Sprite } from 'pixi-svelte';
	import { OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { getContext } from '../game/context';
	import { COLORS } from '../game/constants';
	import { audioManager } from '../game/audioManager';

	type Props = {
		onloaded: () => void;
	};

	const props: Props = $props();
	const context = getContext();
	
	let layout = $derived(context.stateLayoutDerived.mainLayout());
	
	// Beating animation for R logo
	let beatScale = $state(1.0);
	let beatFrame = $state(0);
	
	$effect(() => {
		const interval = setInterval(() => {
			beatFrame++;
			// Heartbeat effect - quick expand, slow contract
			const t = beatFrame * 0.15;
			const beat = Math.sin(t) > 0.7 ? 1.15 : 1.0 + Math.sin(t * 2) * 0.05;
			beatScale = beat;
		}, 50);
		return () => clearInterval(interval);
	});
	
	const handlePressToContinue = () => {
		audioManager.playButtonClick();
		props.onloaded();
	};
</script>

<OnHotkey hotkey="Space" onpress={handlePressToContinue} />

<!-- Loading screen visuals (non-interactive, just display) -->
<Container zIndex={999}>
	<!-- Dark overlay -->
	<Graphics
		draw={(g) => {
			g.rect(0, 0, layout.width, layout.height);
			g.fill({ color: 0x0a0a0f });
		}}
	/>
	
	<!-- Grid lines background effect -->
	<Graphics
		draw={(g) => {
			g.setStrokeStyle({ width: 1, color: COLORS.primary, alpha: 0.1 });
			// Vertical lines
			for (let x = 0; x < layout.width; x += 40) {
				g.moveTo(x, 0);
				g.lineTo(x, layout.height);
			}
			// Horizontal lines
			for (let y = 0; y < layout.height; y += 40) {
				g.moveTo(0, y);
				g.lineTo(layout.width, y);
			}
			g.stroke();
		}}
	/>
	
	<Container
		x={layout.width / 2}
		y={layout.height / 2}
	>
		<!-- R Logo with beating animation -->
		<Sprite
			key="rLogo"
			anchor={{ x: 0.5, y: 0.5 }}
			y={-120}
			scale={{ x: beatScale * 0.8, y: beatScale * 0.8 }}
		/>
		
		<!-- MAX WIN Logo Text -->
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={20}
			text="MAX WIN"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 4,
				fontWeight: '900',
				fill: COLORS.primary,
				letterSpacing: 12,
				dropShadow: true,
				dropShadowColor: COLORS.primary,
				dropShadowBlur: 40,
				dropShadowAlpha: 0.8,
			}}
		/>
		
		<!-- Subtitle -->
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={70}
			text="GOD MODE SLOT"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.5,
				fontWeight: '700',
				fill: COLORS.override,
				letterSpacing: 8,
				dropShadow: true,
				dropShadowColor: COLORS.override,
				dropShadowBlur: 20,
				dropShadowAlpha: 0.6,
			}}
		/>
		
		<!-- God Mode description -->
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={110}
			text="10,000× OR NOTHING"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 1.8,
				fontWeight: '900',
				fill: COLORS.maxWin,
				letterSpacing: 4,
			}}
		/>
		
		<Text
			anchor={{ x: 0.5, y: 0.5 }}
			y={150}
			text="1 in 7 chance to hit MAX WIN"
			style={{
				fontFamily: 'Poppins',
				fontSize: REM * 0.9,
				fontWeight: '600',
				fill: 0x888888,
				letterSpacing: 2,
			}}
		/>
	</Container>
	
	<!-- Press to continue text -->
	<Text
		anchor={{ x: 0.5, y: 1 }}
		x={layout.width * 0.5}
		y={layout.height - 50}
		text="[ PRESS ANYWHERE TO CONTINUE ]"
		style={{
			fontFamily: 'Poppins',
			fontSize: REM * 1.2,
			fontWeight: '600',
			fill: COLORS.primary,
			letterSpacing: 4,
		}}
	/>
</Container>

<!-- Full screen clickable overlay - MUST be after visuals to render on top -->
<OnPressFullScreen onpress={handlePressToContinue} />
