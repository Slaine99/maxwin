<script lang="ts">
	/**
	 * CharacterVideo — renders the character MP4 with CPU-based chroma key.
	 * Idle / jetpack (MAX WIN spin) / max-win hit / money gun on scatter + BIG·SUPER·MEGA tiers.
	 *
	 * Money gun: `CHARACTER ANIMATION MONEY GUN SHOOT.mp4` on `scatterHitStart` and `winTierPlayMoneyShoot`.
	 *
	 * Max Win Mode flow:
	 *   1. maxWinTriggered → play TRANSFORM (one-shot)
	 *   2. transform ends  → FLOAT idle (manual loop: embedded audio plays once per jetpack session, then muted repeats)
	 *   3. max win hit     → CELEBRATION (one-shot)
	 *   4. maxWinEnd       → DETRANSFORM or stay on FLOAT in 750× mode
	 */
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';
	import { getContext } from '../game/context';
	import { stateBet } from 'state-shared';
	import { assetPath } from '../game/assetPath';
	import { applyGreenChromaToData } from '../game/chromaKeyGreen';

	type Props = {
		x: number;
		y: number;
		height: number;
		anchor?: { x: number; y: number };
		zIndex?: number;
	};

	const {
		x,
		y,
		height,
		anchor = { x: 0.5, y: 1.0 },
		zIndex = 80,
	}: Props = $props();

	const parentContext = getContextParent();
	const context = getContext();

	const VIDEOS = {
		idle2: assetPath('/assets/newui/newhud/CHARACTER ANIMATION IDLE 2.mp4'),
		jetpackTransform: assetPath('/assets/newui/newhud/CHARACTER JETPACK ANIMATION TRANSFORM.mp4'),
		jetpackDetransform: assetPath('/assets/newui/newhud/CHARACTER JETPACK ANIMATION DETRANSFORM.mp4'),
		jetpackFloat: assetPath('/assets/newui/newhud/CHARACTER JETPACK ANIMATION FLOAT.mp4'),
		jetpackCelebration: assetPath('/assets/newui/newhud/CHARACTER JETPACK ANIMATION MAX WIN HIT.mp4'),
		moneyGunShoot: assetPath('/assets/newui/newhud/CHARACTER ANIMATION MONEY GUN SHOOT.mp4'),
	};

	const IDLE_START = 0;
	const IDLE_VIDEO = VIDEOS.idle2;

	/** Scatter hit + BIG/SUPER/MEGA tier — skip first ~2s of money gun so the switch hits the main beat */
	const CELEBRATION_CLIP_START_SEC = 2;

	let _switchTo:
		| ((src: string, opts?: { loop?: boolean; onEnd?: () => void; startTime?: number; reverse?: boolean }) => void)
		| undefined;
	let _isInMaxWinMode = false;
	let _isScatterActive = false;
	let _isWinTierActive = false;
	let deferResumeIdleAfterWinTierBanner = false;

	/** Jetpack float MP4: play soundtrack only through the first loop while this jetpack “character session” lasts (reset on mode enter/exit). */
	let jetpackFloatAmbientConsumed = false;

	/** `_switchTo` is assigned in onMount — scatter can fire the same frame subscriptions run; retry briefly. */
	let _scatterMoneyGunRafAttempts = 0;
	let _scatterGunScheduleGeneration = 0;

	function playScatterMoneyGunClip() {
		if (_isInMaxWinMode || stateBet.activeBetModeKey === 'MAXWIN' || _isWinTierActive) return;
		if (!_switchTo) return;
		_switchTo(VIDEOS.moneyGunShoot, {
			loop: false,
			startTime: CELEBRATION_CLIP_START_SEC,
			onEnd: () => {
				if (!_isInMaxWinMode && !_isWinTierActive) {
					_switchTo?.(IDLE_VIDEO, { startTime: IDLE_START });
				}
			},
		});
	}

	function scheduleScatterMoneyGunClip() {
		const generation = ++_scatterGunScheduleGeneration;
		_scatterMoneyGunRafAttempts = 0;
		const tick = () => {
			if (generation !== _scatterGunScheduleGeneration) return;
			if (_isInMaxWinMode || stateBet.activeBetModeKey === 'MAXWIN' || _isWinTierActive) return;
			if (_switchTo) {
				playScatterMoneyGunClip();
				return;
			}
			if (++_scatterMoneyGunRafAttempts > 120) return;
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	}

	const switchIdle = () => {
		if (_isInMaxWinMode || _isScatterActive || _isWinTierActive) return;
		_switchTo?.(IDLE_VIDEO, { startTime: IDLE_START });
	};

	context.eventEmitter.subscribeOnMount({
		spinStart: () => {
			_isWinTierActive = false;
			deferResumeIdleAfterWinTierBanner = false;
			_isScatterActive = false;
			if (stateBet.activeBetModeKey === 'MAXWIN') {
				_isInMaxWinMode = true;
				_switchTo?.(VIDEOS.jetpackFloat);
			} else if (!_isInMaxWinMode) {
				switchIdle();
			}
		},
		spinEnd: () => {
			if (stateBet.activeBetModeKey === 'MAXWIN') {
				_isInMaxWinMode = true;
				_switchTo?.(VIDEOS.jetpackFloat);
			} else if (!_isInMaxWinMode) {
				switchIdle();
			}
		},
		maxwinModeEnter: () => {
			jetpackFloatAmbientConsumed = false;
			_isInMaxWinMode = true;
			_switchTo?.(VIDEOS.jetpackTransform, {
				loop: false,
				onEnd: () => {
					_switchTo?.(VIDEOS.jetpackFloat);
				},
			});
		},
		maxwinModeExit: () => {
			jetpackFloatAmbientConsumed = false;
			_isInMaxWinMode = false;
			_switchTo?.(VIDEOS.jetpackDetransform, {
				loop: false,
				onEnd: () => switchIdle(),
			});
		},
		maxWinTriggered: () => {
			if (!_isInMaxWinMode) {
				jetpackFloatAmbientConsumed = false;
				_isInMaxWinMode = true;
				_switchTo?.(VIDEOS.jetpackTransform, {
					loop: false,
					onEnd: () => {
						_switchTo?.(VIDEOS.jetpackFloat);
					},
				});
			}
		},
		maxWinAnimation: () => {
			if (_isInMaxWinMode) {
				_switchTo?.(VIDEOS.jetpackCelebration, {
					loop: false,
					onEnd: () => _switchTo?.(VIDEOS.jetpackFloat),
				});
			}
		},
		maxWinEnd: () => {
			if (stateBet.activeBetModeKey === 'MAXWIN') {
				_isInMaxWinMode = true;
				_switchTo?.(VIDEOS.jetpackFloat);
				return;
			}
			_isInMaxWinMode = false;
			_switchTo?.(VIDEOS.jetpackDetransform, {
				loop: false,
				onEnd: () => switchIdle(),
			});
		},
		characterShowExcited: () => {
			if (!_isInMaxWinMode) switchIdle();
		},
		characterShowIdle: () => {
			if (!_isInMaxWinMode) switchIdle();
		},
		characterResumeIdleAfterWinTierBanner: () => {
			if (!deferResumeIdleAfterWinTierBanner) return;
			deferResumeIdleAfterWinTierBanner = false;
			if (_isInMaxWinMode || _isScatterActive) return;
			_switchTo?.(IDLE_VIDEO, { startTime: IDLE_START });
		},
		scatterHitStart: () => {
			_isScatterActive = true;
			scheduleScatterMoneyGunClip();
		},
		freeSpinIntroShow: () => {
			_isScatterActive = true;
		},
		freeSpinCounterShow: () => {
			_isScatterActive = true;
		},
		freeSpinOutroShow: () => {
			_isScatterActive = false;
			if (!_isInMaxWinMode) switchIdle();
		},
		winTierPlayMoneyShoot: () => {
			if (_isInMaxWinMode) {
				return Promise.resolve();
			}
			return new Promise<void>((resolve) => {
				let settled = false;
				const finish = () => {
					if (settled) return;
					settled = true;
					_isWinTierActive = false;
					// Hold last frame until WinTierCelebration / setWin broadcasts
					// `characterResumeIdleAfterWinTierBanner` (scatter-style: celebration owns timing).
					deferResumeIdleAfterWinTierBanner = true;
					resolve();
				};
				_isWinTierActive = true;
				const tid = window.setTimeout(() => {
					deferResumeIdleAfterWinTierBanner = false;
					_switchTo?.(IDLE_VIDEO, { startTime: IDLE_START });
					if (!settled) {
						settled = true;
						_isWinTierActive = false;
						resolve();
					}
				}, 16_000);

				const playMoneyGun = () => {
					_switchTo?.(VIDEOS.moneyGunShoot, {
						loop: false,
						startTime: CELEBRATION_CLIP_START_SEC,
						onEnd: () => {
							window.clearTimeout(tid);
							finish();
						},
					});
				};

				if (!_switchTo) {
					window.clearTimeout(tid);
					deferResumeIdleAfterWinTierBanner = false;
					if (!settled) {
						settled = true;
						_isWinTierActive = false;
						resolve();
					}
					return;
				}
				playMoneyGun();
			});
		},
		starMultiplierApply: () => {
			if (stateBet.activeBetModeKey !== 'MAXWIN') return;
			_switchTo?.(VIDEOS.moneyGunShoot, {
				loop: false,
				onEnd: () => _switchTo?.(VIDEOS.jetpackFloat),
			});
		},
	});

	onMount(() => {
		let sprite: PIXI.Sprite | null = null;
		let rafId: number | null = null;
		let canvasSource: PIXI.CanvasSource | null = null;
		let canvas: HTMLCanvasElement | null = null;
		let ctx2d: CanvasRenderingContext2D | null = null;
		let activeVid: HTMLVideoElement | null = null;

		let spriteReady = false;
		let frameSkipCounter = 0;
		let _reverseMode = false;
		let _reverseOnEnd: (() => void) | null = null;
		let _loopStartTime = 0;
		let _switchCount = 0;
		/** After second clip switch, HTMLVideoElements unmute (see `_switchCount === 2`). Used for jetpack float first-loop-only audio. */
		let characterVideoAudioUnlocked = false;

		const videoElements = new Map<string, HTMLVideoElement>();
		for (const src of Object.values(VIDEOS)) {
			const v = document.createElement('video');
			v.loop = true;
			v.muted = true;
			v.playsInline = true;
			v.crossOrigin = 'anonymous';
			v.preload = 'auto';
			v.src = src;
			v.load();
			videoElements.set(src, v);
		}

		function switchTo(
			src: string,
			opts?: { loop?: boolean; onEnd?: () => void; startTime?: number; reverse?: boolean },
		) {
			const nextVid = videoElements.get(src);
			if (!nextVid) {
				console.warn('[CharacterVideo] switchTo: video not found in map for', src);
				return;
			}

			const prevVid = activeVid;
			const detachPrev = () => {
				if (!prevVid || prevVid === nextVid) return;
				prevVid.pause();
				prevVid.onended = null;
			};

			_switchCount++;
			if (_switchCount === 2) {
				characterVideoAudioUnlocked = true;
				for (const v of videoElements.values()) v.muted = false;
			}

			activeVid = nextVid;
			_loopStartTime = opts?.startTime ?? 0;
			_reverseMode = !!opts?.reverse;
			_reverseOnEnd = null;

			if (_reverseMode) {
				detachPrev();
				activeVid.loop = false;
				const startReverse = () => {
					if (activeVid !== nextVid) return;
					nextVid.currentTime = nextVid.duration - 0.05;
					_reverseOnEnd = opts?.onEnd ?? null;
				};
				if (nextVid.readyState >= 1 && nextVid.duration) {
					startReverse();
				} else {
					nextVid.load();
					nextVid.addEventListener('loadedmetadata', startReverse, { once: true });
				}
			} else {
				const rawStart = _loopStartTime;
				const hasCustomLoop = rawStart > 0;
				const callerWantsLoop = opts?.loop !== false;
				const isJetpackFloat = src === VIDEOS.jetpackFloat;
				activeVid.loop = callerWantsLoop && !hasCustomLoop && !isJetpackFloat;

				const startPlayback = () => {
					if (activeVid !== nextVid) return;
					const safeDetach = () => detachPrev();
					nextVid.addEventListener('playing', safeDetach, { once: true });

					const dur = Number(nextVid.duration);
					let start = rawStart;
					if (Number.isFinite(dur) && dur > 0) {
						start = Math.min(Math.max(0, start), Math.max(0, dur - 0.05));
					}
					_loopStartTime = start;
					nextVid.currentTime = start;

					const beginPlay = () => {
						if (activeVid !== nextVid) return;
						nextVid
							.play()
							.then(safeDetach)
							.catch((e) => {
								console.warn('[CharacterVideo] play failed:', e);
								safeDetach();
							});
					};

					if (start > 0.001) {
						const onSeeked = () => {
							if (activeVid !== nextVid) return;
							beginPlay();
						};
						nextVid.addEventListener('seeked', onSeeked, { once: true });
						try {
							nextVid.currentTime = start;
						} catch {
							beginPlay();
						}
					} else {
						beginPlay();
					}
				};

				if (nextVid.readyState >= 3) {
					startPlayback();
				} else {
					nextVid.addEventListener(
						'canplaythrough',
						() => {
							if (activeVid === nextVid) startPlayback();
						},
						{ once: true },
					);
					nextVid.load();
				}

				if (isJetpackFloat) {
					// Built-in `loop` replays embedded audio every cycle; manual restart keeps video silent after the first loop per jetpack session.
					nextVid.muted = !characterVideoAudioUnlocked || jetpackFloatAmbientConsumed;
					activeVid.onended = () => {
						if (activeVid !== nextVid) return;
						jetpackFloatAmbientConsumed = true;
						nextVid.currentTime = 0;
						nextVid.muted = true;
						nextVid.addEventListener(
							'seeked',
							() => {
								if (activeVid === nextVid) {
									nextVid.play().catch((e) =>
										console.warn('[CharacterVideo] jetpack float loop replay failed:', e),
									);
								}
							},
							{ once: true },
						);
					};
				} else if (!callerWantsLoop && opts?.onEnd) {
					activeVid.onended = () => {
						opts.onEnd?.();
					};
				} else if (callerWantsLoop && hasCustomLoop) {
					activeVid.loop = false;
					activeVid.onended = () => {
						if (activeVid === nextVid) {
							nextVid.currentTime = _loopStartTime;
							nextVid.addEventListener(
								'seeked',
								() => {
									if (activeVid === nextVid) {
										nextVid.play().catch((e) =>
											console.warn('[CharacterVideo] loop replay failed:', e),
										);
									}
								},
								{ once: true },
							);
						}
					};
				}
			}

			const updateDimensions = () => {
				if (!spriteReady || !sprite) return;
				const vid = activeVid;
				if (!vid || !vid.videoWidth || !vid.videoHeight) return;
				const natW = vid.videoWidth;
				const natH = vid.videoHeight;
				const aspect = natW / natH;
				const displayH = height;
				const displayW = displayH * aspect;
				sprite.x = x;
				sprite.y = y;
				sprite.width = displayW;
				sprite.height = displayH;
				if (canvas && canvasSource) {
					const scaleDim = 0.52;
					const newW = Math.round(natW * scaleDim);
					const newH = Math.round(natH * scaleDim);
					if (canvas.width !== newW || canvas.height !== newH) {
						canvas.width = newW;
						canvas.height = newH;
						canvasSource.resize(newW, newH);
						const newTexture = new PIXI.Texture({ source: canvasSource as any });
						sprite.texture = newTexture;
						sprite.width = displayW;
						sprite.height = displayH;
						canvasSource.update();
					}
				}
			};
			updateDimensions();
			if (spriteReady && sprite) {
				sprite.alpha = 1;
			}
			activeVid.addEventListener('loadedmetadata', updateDimensions, { once: true });

			if (!spriteReady) {
				const initSprite = () => {
					if (sprite) return;
					const natW = activeVid!.videoWidth;
					const natH = activeVid!.videoHeight;
					if (!natW || !natH) return;
					const aspect0 = natW / natH;
					const displayWidth = height * aspect0;

					const scaleInit = 0.52;
					canvas = document.createElement('canvas');
					canvas.width = Math.round(natW * scaleInit);
					canvas.height = Math.round(natH * scaleInit);
					ctx2d = canvas.getContext('2d', { willReadFrequently: true })!;
					canvasSource = new PIXI.CanvasSource({ resource: canvas });
					const texture = new PIXI.Texture({ source: canvasSource as any });

					sprite = new PIXI.Sprite(texture);
					sprite.anchor.set(anchor.x, anchor.y);
					sprite.x = x;
					sprite.y = y;
					sprite.width = displayWidth;
					sprite.height = height;
					sprite.zIndex = zIndex;
					sprite.alpha = 1;

					parentContext.parent.addChild(sprite);
					parentContext.parent.sortChildren();
					spriteReady = true;
					rafId = requestAnimationFrame(processFrame);
				};
				if (activeVid.readyState >= 1) initSprite();
				else activeVid.addEventListener('loadedmetadata', initSprite, { once: true });
			}
		}

		_switchTo = switchTo;

		const processFrame = () => {
			frameSkipCounter++;
			if (frameSkipCounter & 1) {
				rafId = requestAnimationFrame(processFrame);
				return;
			}

			if (
				canvas &&
				ctx2d &&
				canvasSource &&
				activeVid &&
				activeVid.readyState >= 2 &&
				!activeVid.seeking &&
				sprite?.visible
			) {
				const SCALE = 0.52;
				const expectedW = Math.round(activeVid.videoWidth * SCALE);
				const expectedH = Math.round(activeVid.videoHeight * SCALE);
				if (expectedW > 0 && expectedH > 0 && (canvas.width !== expectedW || canvas.height !== expectedH)) {
					rafId = requestAnimationFrame(processFrame);
					return;
				}
				const w = canvas.width;
				const h = canvas.height;
				ctx2d.drawImage(activeVid, 0, 0, w, h);
				const imgData = ctx2d.getImageData(0, 0, w, h);
				applyGreenChromaToData(imgData.data);
				ctx2d.putImageData(imgData, 0, 0);
				canvasSource.update();
			}

			if (_reverseMode && activeVid && !activeVid.seeking) {
				const step = 1 / 24;
				const nextTime = activeVid.currentTime - step;
				if (nextTime <= 0.05) {
					_reverseMode = false;
					const cb = _reverseOnEnd;
					_reverseOnEnd = null;
					if (cb) cb();
				} else {
					activeVid.currentTime = nextTime;
				}
			}
			rafId = requestAnimationFrame(processFrame);
		};

		switchTo(IDLE_VIDEO, { startTime: IDLE_START });

		return () => {
			_switchTo = undefined;
			_isInMaxWinMode = false;
			_reverseMode = false;
			_reverseOnEnd = null;
			if (rafId !== null) {
				cancelAnimationFrame(rafId);
				rafId = null;
			}
			for (const v of videoElements.values()) {
				v.pause();
				v.src = '';
				v.onended = null;
			}
			if (sprite) {
				parentContext.parent.removeChild(sprite);
				sprite.destroy();
				sprite = null;
			}
		};
	});
</script>
