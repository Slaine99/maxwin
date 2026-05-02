<script lang="ts">
	/**
	 * MAX WIN - Custom Loader with kawaii anime style
	 */
	import { waitForTimeout } from 'utils-shared/wait';
	import { onMount } from 'svelte';
	import { assetPath } from '../game/assetPath';

	type Props = {
		src: string;
	};

	const props: Props = $props();

	let showLoader = $state(true);
	let logoScale = $state(1.0);
	let beatFrame = $state(0);
	let loadProgress = $state(0);
	let loadComplete = $state(false);
	
	// Floating logo animation
	$effect(() => {
		if (!showLoader) return;
		const interval = setInterval(() => {
			beatFrame++;
			logoScale = 1.0 + Math.sin(beatFrame * 0.07) * 0.04;
		}, 50);
		return () => clearInterval(interval);
	});
	
	// Simulated loading progress
	$effect(() => {
		if (!showLoader || loadComplete) return;
		const interval = setInterval(() => {
			loadProgress += Math.random() * 12 + 5;
			if (loadProgress >= 100) {
				loadProgress = 100;
				loadComplete = true;
			}
		}, 180);
		return () => clearInterval(interval);
	});
	
	// Load the original src to trigger assets
	onMount(async () => {
		const img = new Image();
		img.src = props.src;
		await waitForTimeout(2000);
		showLoader = false;
	});
	
	const bgUrl = assetPath('/assets/newui/loading/BACKGROUND.png');
	const logoUrl = assetPath('/assets/newui/loading/LOGO.png');
	const barFrameUrl = assetPath('/assets/newui/loading/Rectangle 2.png');
</script>

{#if showLoader}
	<div class="loader-overlay" style="background-image: url({bgUrl})"></div>
	<div class="loader-container">
		<img 
			src={logoUrl} 
			alt="MAX WIN" 
			class="game-logo"
			style="transform: scale({logoScale})"
		/>
		
		<!-- Kawaii Loading Bar -->
		<div class="loading-bar-wrap">
			<img src={barFrameUrl} alt="" class="bar-frame" />
			<div class="bar-inner">
				<div class="bar-fill" style="width: {loadProgress}%">
					<div class="bar-sparkle"></div>
				</div>
			</div>
		</div>
		
		<span class="loading-percent">{Math.floor(loadProgress)}%</span>
		<span class="loading-text">{loadComplete ? 'READY!' : 'LOADING...'}</span>
	</div>
{/if}

<style lang="scss">
	.loader-overlay {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background-size: cover;
		background-position: center;
		background-color: #1a0a2e;
		z-index: 998;
	}
	
	.loader-container {
		z-index: 999;
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 14px;
	}
	
	.game-logo {
		width: 260px;
		object-fit: contain;
		transition: transform 0.08s ease-out;
		filter: drop-shadow(0 0 18px rgba(255, 110, 180, 0.7));
		margin-bottom: 8px;
	}
	
	.loading-bar-wrap {
		position: relative;
		width: 300px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.bar-frame {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		object-fit: fill;
		z-index: 2;
	}

	.bar-inner {
		position: absolute;
		top: 22%;
		left: 5%;
		width: 90%;
		height: 56%;
		border-radius: 10px;
		overflow: hidden;
		background: rgba(255,255,255,0.08);
		z-index: 1;
	}

	.bar-fill {
		position: relative;
		height: 100%;
		background: linear-gradient(90deg, #ff6eb4 0%, #ffb3e0 60%, #ffe0f4 100%);
		border-radius: 10px;
		transition: width 0.18s ease-out;
		box-shadow: 0 0 12px rgba(255, 110, 180, 0.8);
	}
	
	.bar-sparkle {
		position: absolute;
		top: 10%;
		right: 2px;
		width: 20px;
		height: 80%;
		background: linear-gradient(90deg, transparent, rgba(255,255,255,0.8));
		border-radius: 4px;
		animation: sparkle 0.6s ease-in-out infinite alternate;
	}
	
	@keyframes sparkle {
		from { opacity: 0.3; }
		to   { opacity: 1.0; }
	}
	
	.loading-percent {
		font-family: 'Poppins', sans-serif;
		font-size: 22px;
		font-weight: 800;
		color: #ff6eb4;
		text-shadow: 0 0 8px rgba(255, 110, 180, 0.6);
		letter-spacing: 3px;
		margin-top: 4px;
	}
	
	.loading-text {
		color: #ffb3e0;
		font-family: 'Poppins', sans-serif;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 4px;
		text-transform: uppercase;
	}
</style>
