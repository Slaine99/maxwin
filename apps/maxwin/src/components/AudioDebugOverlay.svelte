<script lang="ts">
	import { audioDebugStore, pushAudioDebugEvent } from '../game/audioManager';

	let debugState = $state({ events: [], audios: [] } as {
		events: Array<{ id: number; message: string; timestamp: string }>;
		audios: Array<{
			src: string;
			paused: boolean;
			muted: boolean;
			loop: boolean;
			volume: number;
			currentTime: number;
		}>;
	});

	// Auto-refresh: poll all DOM audio elements every 500ms for real-time status
	$effect(() => {
		const unsubscribe = audioDebugStore.subscribe((value) => {
			debugState = value;
		});

		const pollId = setInterval(() => {
			pushAudioDebugEvent('poll');
		}, 500);

		return () => {
			unsubscribe();
			clearInterval(pollId);
		};
	});
	
	// Count playing vs total
	let playingCount = $derived(debugState.audios.filter(a => !a.paused).length);
	let totalCount = $derived(debugState.audios.length);
</script>

<div class="audio-debug-overlay">
	<div class="header">AUDIO DEBUG — {playingCount} playing / {totalCount} registered</div>
	<div class="section-title">Active Audio Objects</div>
	{#if debugState.audios.length === 0}
		<div class="empty">No audio registered</div>
	{:else}
		{#each debugState.audios as audio}
			<div class="row" class:playing={!audio.paused}>
				<div class="src">{audio.src}</div>
				<div class="meta">
					<span class="status" class:active={!audio.paused}>{audio.paused ? '⏸ paused' : '▶ PLAYING'}</span> |
					{audio.loop ? 'loop' : 'oneshot'} |
					vol {audio.volume} |
					t {audio.currentTime}s |
					{audio.muted ? 'muted' : 'unmuted'}
				</div>
			</div>
		{/each}
	{/if}

	<div class="section-title">Recent Events</div>
	{#if debugState.events.length === 0}
		<div class="empty">No events yet</div>
	{:else}
		{#each debugState.events as event}
			<div class="event">[{event.timestamp}] {event.message}</div>
		{/each}
	{/if}
</div>

<style lang="scss">
	.audio-debug-overlay {
		position: fixed;
		right: 12px;
		top: 12px;
		width: 360px;
		max-height: 70vh;
		overflow: auto;
		padding: 10px 12px;
		background: rgba(5, 8, 18, 0.9);
		color: #d8f1ff;
		font-family: Consolas, 'Courier New', monospace;
		font-size: 11px;
		line-height: 1.35;
		z-index: 99999;
		border: 1px solid rgba(0, 255, 255, 0.35);
		border-radius: 8px;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
		pointer-events: none;
	}

	.header {
		font-weight: 700;
		color: #7df9ff;
		margin-bottom: 8px;
	}

	.section-title {
		margin-top: 8px;
		margin-bottom: 4px;
		font-weight: 700;
		color: #ffd166;
	}

	.row,
	.event,
	.empty {
		margin-bottom: 4px;
	}

	.row.playing {
		background: rgba(0, 255, 100, 0.1);
		border-left: 3px solid #00ff66;
		padding-left: 6px;
	}

	.status.active {
		color: #00ff66;
		font-weight: 700;
	}

	.src {
		color: #ffffff;
		word-break: break-word;
	}

	.meta {
		color: #8fd3ff;
	}

	.event {
		color: #b6ffb3;
		word-break: break-word;
	}

	.empty {
		color: #8aa3b7;
	}
</style>
