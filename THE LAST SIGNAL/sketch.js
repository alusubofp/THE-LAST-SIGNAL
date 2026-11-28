const CAMERA_ZOOM = 1.2;
const FACILITY_GRID_COLS = 49;
const FACILITY_GRID_ROWS = 37;
const COLS = FACILITY_GRID_COLS;
const ROWS = FACILITY_GRID_ROWS;
const TILE = 56;
const FACILITY_CORRIDOR_WIDTH = 3;
const FACILITY_ROOM_LAYOUT = Object.freeze([
  { key: "intake", x: 2, y: 2, width: 11, height: 9 },
  { key: "processing", x: 19, y: 2, width: 11, height: 9 },
  { key: "control", x: 36, y: 2, width: 11, height: 9 },
  { key: "storage", x: 2, y: 25, width: 11, height: 9 },
  { key: "generator", x: 19, y: 23, width: 11, height: 11 },
  { key: "exit", x: 36, y: 25, width: 11, height: 9 }
]);
const FACILITY_CONNECTIONS = Object.freeze([
  [0, 1], [1, 2],
  [0, 3], [1, 4], [2, 5],
  [3, 4], [4, 5]
]);
const ROOM_FLOOR_TINTS = Object.freeze([
  [0, 0, 0],
  [4, 1, -2],
  [-2, 3, 5],
  [3, -1, -3],
  [-3, 2, 3],
  [1, 4, -2]
]);
const CIRCLE_RADIUS = 3.125 * TILE;
const LOW_BATTERY_CIRCLE_RADIUS = 2.25 * TILE;
const BEAM_ENABLED = true;
const FLASHLIGHT_BEAM_HALF_ANGLE = Math.PI / 4.8;
const FLASHLIGHT_BEAM_RANGE_TILES = 6.875;
const CIRCLE_FEAR_MODULATION_ENABLED = true;
const CIRCLE_HEARTBEAT_PULSE_ENABLED = true;
const FEAR_CONFIG = Object.freeze({
  calibrationDurationMs: 20000,
  calibrationMinSamples: 5,
  bpmLow: 40,
  bpmHigh: 180,
  bpmJumpRatio: 0.25,
  heartBaselineRatio: 0.35,
  heartWeight: 0.6,
  camWeight: 0.4,
  fearRisePerFrame: 0.08,
  fearFallPerFrame: 0.01,
  sensorTimeoutMs: 3000,
  vignetteMin: 0.35,
  vignetteMax: 0.9,
  chromaticThreshold: 0.7,
  chromaticStrengthPx: 1.5,
  monsterMaxSpeedScale: 2.00,
  monsterDetectionMaxScale: 1.3,
  highFearThreshold: 0.9,
  highFearDurationMs: 20000,
  highFearRestMs: 5000,
  flinchThreshold: 0.25,
  flinchCooldownMs: 8000,
  flinchStartGuardMs: 15000,
  flinchLookbackMs: 1000,
  flinchFlashMs: 300
});

const SIGNAL_CONFIG = Object.freeze({
  distortionFarTiles: 15,
  distortionNearTiles: 2.5,
  distortionHudTextThreshold: 0.6,
  maxNoiseAlpha: 20,
  glitchMaxHz: 3,
  glitchDurationMs: 90,
  glimpseMinFirstMs: 20000,
  glimpseMaxFirstMs: 40000,
  glimpseActiveMs: 1500,
  glimpseCloseTiles: 3,
  glimpseEndTilesMin: 5,
  glimpseEndTilesMax: 7,
  glimpseRetryMs: 700,
  glimpseRetryTimeoutMs: 15000,
  glimpseMaxOccurrences: 2,
  glimpseLostHudMs: 300
});

let grid = [];
let obstacleGrid = [];
let roomIdGrid = [];
let facilityRooms = [];
let facilityProps = [];
let facilityStartTile = null;

let player;
let playerMissingReported = false;
let exitPoint;
let signalCores = [];
let batteries = [];

let monster;
let monsterActive = false;
let monsterFxState = null;
let playerIsMoving = false;
let developerMode = false;
let developerModeKeyLatched = false;

let cameraX = 0;
let cameraY = 0;

let flashlightAngle = -Math.PI / 4;
let targetFlashlightAngle = -Math.PI / 4;

const FLASHLIGHT_TURN_SPEED = 0.045;
let vignetteStrength = 0.65;
let flickerAmount = 0.0;
const MASTER_GAIN_LIMIT = 1.00;
const BGM_FADE_SECONDS = 1.35;
const BGM_APPROACH_RANGE = TILE * 4;
const BGM_GAIN = Object.freeze({
  exploration: 0.27,
  monsterAppear: 0.14,
  monsterAppearDuringHunt: 0.055,
  chase: 0.16,
  gameover: 0.3,
  nearMonsterFloor: 0.42
});

const BGM_TRACK_CONFIG = Object.freeze({
  exploration: {
    src: "assets/audio/sound/bgm_exploration.ogg",
    loop: true
  },
  monsterAppear: {
    src: "assets/audio/sound/bgm_monster_appear.ogg",
    loop: true
  },
  chase: {
    src: "assets/audio/sound/bgm_chase.ogg",
    loop: true
  },
  gameover: {
    src: "assets/audio/sound/bgm_gameover.wav",
    loop: false
  }
});

const SHOW_MONSTER_DEBUG = false;
const DARK_CONFIG = Object.freeze({
  tileBrightness: 1,
  ambientAlpha: 238,
rayStep: 12,
circleRayCount: 40,
beamRayCount: 24,
  circleNearLift: 0.99,
  circleMidLift: 0.64,
  circleEdgeLift: 0.35,
  circleWarmNearAlpha: 0.065,
  circleWarmEdgeAlpha: 0.018,
  beamNearLift: 0.99,
  beamMidLift: 0.9,
  beamEdgeLift: 0.72,
  beamEdgeLayers: 6,
  beamEdgeMinAlpha: 0.02,
  beamEdgeMaxAlpha: 0.4,
  beamWarmNearAlpha: 0.16,
  beamWarmMidAlpha: 0.08,
  beamWarmEdgeAlpha: 0.025,
  fearRadiusShrink: 0.15,
  heartbeatPulseAmplitude: 0.03
});
const CONFIG = Object.freeze({
  dev: Object.freeze({
    enabled: true
  }),
 monster: Object.freeze({
   collisionRadius: 14,
   detectionPauseMs: 1050,
   transformDurationMs: 650,
   lostSightMs: 2600,
    bodyWidth: 94,
    bodyHeight: 62,
    bodyColor: Object.freeze([68, 9, 15, 255]),
    headRadius: 33,
    headColor: Object.freeze([91, 13, 20, 255]),
    limbCount: 4,
    limbLengthMin: 3.2,
    limbLengthMax: 4.7,
    limbWidth: 12,
    extremityColor: Object.freeze([183, 162, 151, 235]),
    eyeColor: Object.freeze([235, 219, 200, 245]),
    eyeRadius: 7,
    stalkMoveMinMs: 800,
    stalkMoveMaxMs: 1400,
    stalkStopMinMs: 40,
    stalkStopMaxMs: 90,
    stalkSpeedMax: 1.75,
    lurkDistanceNearTiles: 2.5,
    lurkDistanceFarTiles: 6,
    lurkDurationMinMs: 600,
    lurkDurationMaxMs: 1200,
    lurkCooldownMs: 8000,
    lungeDistanceTiles: 3.2,
    lungeDurationMinMs: 380,
    lungeDurationMaxMs: 600,
    lungeSpeedMax: 2.1,
    lungeCooldownMs: 9000,
    lungeWarningMs: 300,
    lightFreezeEnabled: true,
    lightFreezeExposure: 0.5,
    lightFreezeStartMs: 500,
    lightFreezeDurationMs: 1000,
    lightFreezeCooldownMs: 6000,
    headSnapMinMs: 2000,
    headSnapMaxMs: 4000,
    headSnapDurationMinMs: 200,
    headSnapDurationMaxMs: 400,
    headSnapAngleMin: 15,
    headSnapAngleMax: 35,
    eyeBlinkMinMs: 3000,
    eyeBlinkMaxMs: 7000,
    eyeBlinkDurationMinMs: 100,
    eyeBlinkDurationMaxMs: 200,
    edgeEyeAlphaMin: 0.38,
    edgeEyeAlphaMax: 0.72,
    edgeEyeDistanceTiles: 8,
    lightLerpUpPerFrame: 0.12,
    lightLerpDownPerFrame: 0.06,
    circleExposureWeight: 0.6,
    speedScaleCalm: 1.05,
    speedScaleTense: 1.5,
    ambushChance: 0.75,
    phases: Object.freeze([
      Object.freeze({ cores: 1, detectScale: 1.0, speedCap: 1.10 }),
      Object.freeze({ cores: 2, detectScale: 1.1, speedCap: 1.18 }),
      Object.freeze({ cores: 3, detectScale: 1.25, speedCap: 1.25 })
    ])
  }),
  signal: Object.freeze({
    distortionFarTiles: 15,
    distortionNearTiles: 2.5,
    distortionHudTextThreshold: 0.6,
    maxNoiseAlpha: 20,
    glitchMaxHz: 3,
    glitchDurationMs: 90,
    glimpseMinFirstMs: 20000,
    glimpseMaxFirstMs: 40000,
    glimpseActiveMs: 1500,
    glimpseCloseTiles: 3,
    glimpseEndTilesMin: 5,
    glimpseEndTilesMax: 7,
    glimpseMaxOccurrences: 2,
    glimpseLostHudMs: 300
  }),
  battery: Object.freeze({
    drainPerMs: 0.0005,
    packRecovery: 35,
    flashCost: 20,
    lowFlashDurationMs: 300
  }),
  guidance: Object.freeze({
    idleHintMs: 40000,
    hintDurationMs: 6000,
    hintRepeatMs: 20000,
    pingDistanceTiles: 8,
    pingIntervalFarMs: 2500,
    pingIntervalNearMs: 600
  }),
  logs: Object.freeze([
    'LOG 01 - "신호가 끊기기 전, 누군가 이 시설에 남아 있었다."',
    'LOG 02 - "그것은 심장 소리를 따라온다."',
    'LOG 03 - "출구가 열렸다. 지금 달려라."'
  ]),
  title: Object.freeze({
    subtitle: "웹캠과 심박 센서가 당신의 반응을 읽어 게임에 반영합니다",
    stepsTitle: "게임 작동 방식",
    steps: Object.freeze([
      "① 심박수와 표정이 측정됩니다",
      "② 긴장할수록 괴물이 강해집니다",
      "③ 침착하게 코어 3개를 모아 탈출하세요"
    ]),
    stepsTitleSizeRatio: 0.034,
    stepsTitleMinSize: 22,
    stepsTitleMaxSize: 36,
    stepsTextSizeRatio: 0.029,
    stepsTextMinSize: 18,
    stepsTextMaxSize: 30,
    stepsLineSpacing: 1.9,
    stepsTitleSpacing: 1.2,
    controlsSpacing: 1.5,
    stepsCardMarginRatio: 0.05,
    stepsPromptMarginRatio: 0.05,
    startPromptYRatio: 0.87
  }),
  logTypeDurationMs: 3500,
  screen: Object.freeze({
    calibrationMinMs: 10000,
    calibrationMaxMs: 25000,
    noSensorAutoPassMs: 3000,
    recentBpmWindowMs: 6000,
    recentBpmStdMax: 6,
    calibrationValidSamples: 8,
    playingIdleTimeoutMs: 60000,
    calibrationIdleTimeoutMs: 45000,
    resultTimeoutMs: 20000
  }),
  performance: Object.freeze({
    liteFpsThreshold: 40,
    liteLowFpsDurationMs: 5000,
    liteCircleRayCount: 32,
    liteBeamRayCount: 18,
    liteFaceIntervalMs: 110
  }),
  recovery: Object.freeze({
    resetMaxAttempts: 5,
    globalErrorWindowMs: 3000,
    globalErrorThreshold: 5,
    serialRetryMs: 3000
  })
});

const MONSTER_FX = Object.freeze({
  limbSnapMinMs: 65,
  limbSnapMaxMs: 115,
  limbResponseMinMs: 75,
  limbResponseMaxMs: 145,
  bodyTurnResponseMs: 320,
  huntBodyTurnResponseMs: 165,
  headTurnResponseMs: 240,
  huntHeadTurnResponseMs: 90,
  neckTurnResponseMs: 310,
  huntNeckTurnResponseMs: 135,
  crawlCycleMs: 340,
  huntPrepMs: 280,
  huntSurgeFadeMs: 190,
  idleMoveMinMs: 1100,
  idleMoveMaxMs: 2800,
  scanIntervalMinMs: 650,
  scanIntervalMaxMs: 1750,
  exposureLimitMs: 1500,
  eyeBlinkMinMs: 300,
  eyeBlinkMaxMs: 1200,
  eyeOffMinFrames: 1,
  eyeOffMaxFrames: 2,
  bodyLength: 228,
  nearDistanceTiles: 2,
  farDistanceTiles: 4,
  glitchRadius: 72,
  glitchDistanceTiles: 4,
  glitchMaxScanlines: 14,
  glitchMaxAlpha: 36,
  chromaticOffsetMin: 2,
  chromaticOffsetMax: 3,
  eyeGlowBlur: 17,
  eyeSize: 8,
  trailCount: 3,
  trailIntervalMs: 65,
  trailDurationMs: 360
});

const MONSTER_AUDIO = Object.freeze({
hearingRangeTiles: 15,
patrolStepDistance: 28,
huntStepDistance: 20,
patrolStepIntervalMs: 280,
huntStepIntervalMs: 175
});

const HorrorAudio = {
context: null,
master: null,
compressor: null,
duckGain: null,
muted: false,
masterVolume: 1.0,
ambientBus: null,
ambientSource: null,
ambientFilter: null,
ambientGain: null,
ambientLfo: null,
heartbeatGain: null,
heartbeatTimer: null,
footstepTimer: 0,
distantTimer: 0,
monsterRef: null,
monsterLastX: null,
monsterLastY: null,
monsterStepDistance: 0,
monsterLastMovedAt: 0,
monsterNextStepAt: 0,
alarmEnabled: false,
alarmNextAt: 0,
heartbeatBpm: 70,
heartbeatIntensity: 0,
duckUntil: 0,
fadeTimer: null,
voices: new Set(),
started: false,

init() {
  try {
    if (this.context) {
      if (this.context.state === "suspended") {
        this.context.resume().catch(error => {
          console.warn("[HorrorAudio] AudioContext resume failed.", error);
        });
      }
      return true;
    }
    const Constructor = window.AudioContext || window.webkitAudioContext;
    if (!Constructor) return false;

    this.context = new Constructor();
    this.master = this.context.createGain();
    this.master.gain.setValueAtTime(
      this.muted ? 0 : this.masterVolume,
      this.context.currentTime
    );
    this.compressor = this.context.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.24;
    this.duckGain = this.context.createGain();
    this.duckGain.gain.setValueAtTime(1, this.context.currentTime);
    this.master.connect(this.duckGain);
    this.duckGain.connect(this.compressor);
    this.compressor.connect(this.context.destination);

    audioContext = this.context;
    masterGain = this.master;
    audioCompressor = this.compressor;

    this.createAmbient();
    this.started = true;
    if (this.context.state === "suspended") {
      this.context.resume().catch(error => {
        console.warn("[HorrorAudio] AudioContext resume failed.", error);
      });
    }
    return true;
  } catch (error) {
    console.warn("[HorrorAudio] Initialization failed.", error);
    return false;
  }
},

createNoiseBuffer(duration, brown) {
  const length = Math.floor(this.context.sampleRate * duration);
  const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
  const data = buffer.getChannelData(0);
  let brownValue = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      brownValue = (brownValue + 0.02 * white) / 1.02;
      data[i] = brownValue * 3.5;
    } else {
      data[i] = white;
    }
  }
  return buffer;
},

createAmbient() {
  this.ambientBus = this.context.createGain();
  this.ambientBus.gain.setValueAtTime(0.09, this.context.currentTime);
  this.ambientBus.connect(this.master);

  this.ambientFilter = this.context.createBiquadFilter();
  this.ambientFilter.type = "lowpass";
  this.ambientFilter.frequency.value = 150;
  this.ambientFilter.Q.value = 0.7;

  this.ambientGain = this.context.createGain();
  this.ambientGain.gain.setValueAtTime(1, this.context.currentTime);
  this.ambientGain.connect(this.ambientBus);
  this.ambientFilter.connect(this.ambientGain);

  this.ambientTextureFilter = this.context.createBiquadFilter();
  this.ambientTextureFilter.type = "bandpass";
  this.ambientTextureFilter.frequency.value = 400;
  this.ambientTextureFilter.Q.value = 0.5;
  this.ambientTextureGain = this.context.createGain();
  this.ambientTextureGain.gain.setValueAtTime(
    0.75,
    this.context.currentTime
  );
  this.ambientTextureGain.connect(this.ambientBus);
  this.ambientTextureFilter.connect(this.ambientTextureGain);

  this.ambientSource = this.context.createBufferSource();
  this.ambientSource.buffer = this.createNoiseBuffer(8, true);
  this.ambientSource.loop = true;
  this.ambientSource.connect(this.ambientFilter);
  this.ambientSource.connect(this.ambientTextureFilter);
  this.ambientSource.start();

  this.ambientLfo = this.context.createOscillator();
  const lfoGain = this.context.createGain();
  this.ambientLfo.type = "sine";
  this.ambientLfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.03;
  this.ambientLfo.connect(lfoGain);
  lfoGain.connect(this.ambientGain.gain);
  this.ambientLfo.start();

  this.heartbeatGain = this.context.createGain();
  this.heartbeatGain.gain.setValueAtTime(1, this.context.currentTime);
  this.heartbeatGain.connect(this.master);
},

rampLinear(nodeParam, target, seconds) {
  if (!this.context || !nodeParam) return;
  const now = this.context.currentTime;
  nodeParam.cancelScheduledValues(now);
  nodeParam.setValueAtTime(
    Number.isFinite(nodeParam.value) ? nodeParam.value : target,
    now
  );
  nodeParam.linearRampToValueAtTime(Math.max(0, target), now + Math.max(0.01, seconds));
},

duckFor(durationMs, gainLevel) {
  if (!this.context || !this.duckGain) return;
  this.duckUntil = Math.max(this.duckUntil, millis() + durationMs);
  this.rampLinear(
    this.duckGain.gain,
    constrain(gainLevel, 0.05, 1),
    0.08
  );
},

playDetectionCue() {
  if (
    !this.context ||
    !this.master ||
    this.context.state !== "running" ||
    this.muted
  ) return;
  try {
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(82, now);
    oscillator.frequency.exponentialRampToValueAtTime(54, now + 0.36);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    oscillator.connect(gain);
    gain.connect(this.master);
    this.voices.add(oscillator);
    this.cleanupVoice(oscillator, [gain]);
    oscillator.start(now);
    oscillator.stop(now + 0.42);
    this.playNoiseBurst(0.12, 0.028, 0, "lowpass", 190);
  } catch (error) {
    console.warn("[HorrorAudio] Detection cue failed.", error);
  }
},

playVictoryCue() {
  if (
    !this.context ||
    !this.master ||
    this.context.state !== "running" ||
    this.muted
  ) return;
  try {
    this.duckUntil = 0;
    this.rampLinear(this.duckGain.gain, 1, 0.12);
    this.rampLinear(this.master.gain, this.masterVolume, 0.15);
    const now = this.context.currentTime;
    const notes = [
      { frequency: 220, start: 0, duration: 0.75 },
      { frequency: 277.18, start: 0.24, duration: 0.85 },
      { frequency: 329.63, start: 0.52, duration: 1.1 }
    ];
    for (const note of notes) {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.frequency, now + note.start);
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.linearRampToValueAtTime(0.055, now + note.start + 0.09);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.duration
      );
      oscillator.connect(gain);
      gain.connect(this.master);
      this.voices.add(oscillator);
      this.cleanupVoice(oscillator, [gain]);
      oscillator.start(now + note.start);
      oscillator.stop(now + note.start + note.duration + 0.02);
    }
  } catch (error) {
    console.warn("[HorrorAudio] Victory cue failed.", error);
  }
},

cleanupVoice(source, nodes) {
  source.onended = () => {
    try {
      source.disconnect();
      for (const node of nodes) node.disconnect();
    } catch (_) {}
    this.voices.delete(source);
  };
},

playNoiseBurst(duration, volume, pan, filterType, frequency, lowpassEnd) {
  if (!this.context || this.context.state !== "running" || this.muted) return;
  try {
    const now = this.context.currentTime;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const phase = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - phase, 1.5);
    }
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    filter.type = filterType || "bandpass";
    filter.frequency.setValueAtTime(frequency, now);
    if (lowpassEnd && filterType === "bandpass") {
      filter.frequency.exponentialRampToValueAtTime(lowpassEnd, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, volume), now + 0.008);
    gain.gain.linearRampToValueAtTime(0.0001, now + duration);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    if (typeof this.context.createStereoPanner === "function" && Number.isFinite(pan)) {
      const panner = this.context.createStereoPanner();
      panner.pan.value = constrain(pan, -1, 1);
      gain.connect(panner);
      panner.connect(this.master);
      this.voices.add(source);
      this.cleanupVoice(source, [filter, gain, panner]);
    } else {
      gain.connect(this.master);
      this.voices.add(source);
      this.cleanupVoice(source, [filter, gain]);
    }
    source.start(now);
    source.stop(now + duration + 0.02);
  } catch (error) {
    console.warn("[HorrorAudio] Noise playback failed.", error);
  }
},

playFootstep(pan) {
  this.playNoiseBurst(
    0.07 + Math.random() * 0.04,
    0.12 + Math.random() * 0.05,
    pan,
    "lowpass",
    150 + Math.random() * 70
  );
  this.playNoiseBurst(
    0.025 + Math.random() * 0.025,
    0.04 + Math.random() * 0.04,
    pan,
    "bandpass",
    650 + Math.random() * 300,
    900
  );
},

playFlashClick() {
  this.playNoiseBurst(0.09, 0.025, 0, "bandpass", 900 + Math.random() * 500);
  this.playNoiseBurst(0.16, 0.018, 0, "lowpass", 180);
},

playBatteryElectricity() {
  this.playNoiseBurst(0.12, 0.022, random(-0.6, 0.6), "bandpass", 700, 260);
},

playCoreAwakened() {
  try {
    const duration = 1.35;
    const now = this.context.currentTime;
    const buffer = this.createNoiseBuffer(duration, true);
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const echo = this.context.createDelay(0.4);
    filter.type = "lowpass";
    filter.frequency.value = 110;
    echo.delayTime.value = 0.18;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    gain.connect(echo);
    echo.connect(this.master);
    this.voices.add(source);
    this.cleanupVoice(source, [filter, gain, echo]);
    source.start(now);
    source.stop(now + duration);
  } catch (error) {
    console.warn("[HorrorAudio] Core sound failed.", error);
  }
},

setHeartbeat(bpm, intensity) {
  this.heartbeatBpm = constrain(Number.isFinite(bpm) ? bpm : 70, 40, 160);
  this.heartbeatIntensity = constrain(Number.isFinite(intensity) ? intensity : 0, 0, 1);
},

playHeartbeatThump(strength) {
  if (!this.context || this.context.state !== "running" || this.muted) return;
  try {
    const now = this.context.currentTime;
    const duration = 0.13;
    const low = this.context.createOscillator();
    const lowGain = this.context.createGain();
    low.type = "sine";
    low.frequency.setValueAtTime(62, now);
    low.frequency.exponentialRampToValueAtTime(48, now + duration);
    lowGain.gain.setValueAtTime(0.0001, now);
    lowGain.gain.linearRampToValueAtTime(Math.max(0.0001, strength), now + 0.012);
    lowGain.gain.linearRampToValueAtTime(0.0001, now + duration);
    low.connect(lowGain);
    lowGain.connect(this.heartbeatGain);
    low.start(now);
    low.stop(now + duration + 0.02);
    low.onended = () => {
      low.disconnect();
      lowGain.disconnect();
    };

    const harmonic = this.context.createOscillator();
    const harmonicGain = this.context.createGain();
    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(124, now);
    harmonic.frequency.exponentialRampToValueAtTime(96, now + duration);
    harmonicGain.gain.setValueAtTime(0.0001, now);
    harmonicGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, strength * 0.40),
      now + 0.008
    );
    harmonicGain.gain.linearRampToValueAtTime(0.0001, now + duration);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(this.heartbeatGain);
    harmonic.start(now);
    harmonic.stop(now + duration + 0.02);
    harmonic.onended = () => {
      harmonic.disconnect();
      harmonicGain.disconnect();
    };

    this.playNoiseBurst(
      0.010,
      strength * 0.15,
      0,
      "bandpass",
      1200,
      1100
    );
  } catch (error) {
    console.warn("[HorrorAudio] Heartbeat failed.", error);
  }
},

updateHeartbeat(nowMs) {
  if (!this.started) return;
  if (this.heartbeatTimer === null) this.heartbeatTimer = nowMs;
  const interval = 60000 / this.heartbeatBpm;
  if (nowMs >= this.heartbeatTimer) {
    const volume = (0.012 + this.heartbeatIntensity * 0.11) * 2.5;
    if (this.heartbeatIntensity > 0.02) this.playHeartbeatThump(volume);
    setTimeout(() => {
      if (this.started && !this.muted && this.heartbeatIntensity > 0.02) {
        this.playHeartbeatThump(volume * 0.68);
      }
    }, 105 + this.heartbeatBpm * 0.08);
    this.heartbeatTimer = nowMs + interval * (0.96 + Math.random() * 0.08);
  }
},

playMonsterFootstep(pan, volume, proximity, hunting) {
  if (!this.context || this.context.state !== "running" || this.muted) return;
  try {
    const now = this.context.currentTime;
    const duration = hunting ? 0.2 : 0.17;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const panner = typeof this.context.createStereoPanner === "function"
      ? this.context.createStereoPanner()
      : null;
    const frequency = (hunting ? 92 : 70) + proximity * 30;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      frequency * (hunting ? 0.62 : 0.68),
      now + duration
    );
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume * 0.75, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    if (panner) {
      panner.pan.value = constrain(pan, -1, 1);
      gain.connect(panner);
      panner.connect(this.master);
    } else {
      gain.connect(this.master);
    }
    this.voices.add(oscillator);
    this.cleanupVoice(
      oscillator,
      panner ? [gain, panner] : [gain]
    );
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);

    this.playNoiseBurst(
      hunting ? 0.15 : 0.13,
      volume * 0.58,
      pan,
      "lowpass",
      (hunting ? 230 : 170) + proximity * 90
    );
  } catch (error) {
    console.warn("[HorrorAudio] Monster footstep failed.", error);
  }
},

playGlimpseStatic() {
  try {
    this.playNoiseBurst(
      0.16,
      0.032,
      random(-0.35, 0.35),
      "bandpass",
      random(620, 1050),
      280
    );
  } catch (_) {}
},

playSignalPing(pan, rate) {
  try {
    const safeRate = constrain(rate || 1, 0.3, 1);
    this.playNoiseBurst(
      0.09,
      0.014 * safeRate,
      constrain(pan || 0, -1, 1),
      "bandpass",
      520 + 380 * safeRate,
      850
    );
  } catch (_) {}
},

setAlarm(enabled) {
  this.alarmEnabled = !!enabled;
  if (!enabled) this.alarmNextAt = 0;
},

updateAlarm(nowMs) {
  if (!this.alarmEnabled || this.muted || !this.context) return;
  if (nowMs < this.alarmNextAt) return;
  try {
    this.playNoiseBurst(
      0.14,
      0.018,
      0,
      "bandpass",
      260,
      520
    );
  } catch (_) {}
  this.alarmNextAt = nowMs + 900;
},

update(nowMs) {
  if (!this.started || !audioContext || !player || gameEnded) return;
  if (this.context.state !== "running" || document.hidden || this.muted) {
    this.monsterRef = null;
    this.monsterStepDistance = 0;
    return;
  }

  if (this.duckUntil > 0 && nowMs >= this.duckUntil) {
    this.duckUntil = 0;
    this.rampLinear(this.duckGain.gain, 1, 0.3);
  }

  const coreTension = collectedCores / 3;
  this.ambientBus.gain.setTargetAtTime(
    0.063 + coreTension * 0.03,
    this.context.currentTime,
    0.12
  );

  if (nowMs >= this.distantTimer) {
    this.playNoiseBurst(
      0.16 + Math.random() * 0.28,
      0.006 + Math.random() * 0.008,
      Math.random() * 2 - 1,
      "bandpass",
      650 + Math.random() * 650,
      300
    );
    this.distantTimer = nowMs + 8000 + Math.random() * 12000;
  }

  this.updateAlarm(nowMs);

  if (playerIsMoving && nowMs >= this.footstepTimer) {
    this.playFootstep(random(-0.15, 0.15));
    this.footstepTimer = nowMs + constrain(
      390 - (player.speed - 2.5) * 60,
      250,
      450
    ) * (0.88 + Math.random() * 0.26);
  }

  let bpm = 70;
  if (
    Number.isFinite(currentBPM) &&
    currentBPM >= 40 &&
    currentBPM <= 160
  ) {
    bpm = currentBPM;
  }
  this.setHeartbeat(bpm, constrain(fearLevel, 0, 1));
  this.updateHeartbeat(nowMs);

  this.updateMonsterMovementAudio(nowMs);

  if (batteryLevel <= 30 && nowMs >= this.nextBatteryAt) {
    this.playBatteryElectricity();
    this.nextBatteryAt = nowMs + 900 + Math.random() * 1800;
  }
},

nextBatteryAt: 0,

updateMonsterMovementAudio(nowMs) {
  if (!monsterActive || !monster || !player) {
    this.monsterRef = null;
    this.monsterLastX = null;
    this.monsterLastY = null;
    this.monsterStepDistance = 0;
    this.monsterLastMovedAt = 0;
    this.monsterNextStepAt = 0;
    return;
  }

  if (this.monsterRef !== monster) {
    this.monsterRef = monster;
    this.monsterLastX = monster.x;
    this.monsterLastY = monster.y;
    this.monsterStepDistance = 0;
    this.monsterLastMovedAt = 0;
    this.monsterNextStepAt = nowMs;
    return;
  }

  const dx = monster.x - this.monsterLastX;
  const dy = monster.y - this.monsterLastY;
  const distanceMoved = Math.sqrt(dx * dx + dy * dy);
  this.monsterLastX = monster.x;
  this.monsterLastY = monster.y;
  if (distanceMoved > 0.12) {
    this.monsterStepDistance += distanceMoved;
    this.monsterLastMovedAt = nowMs;
  }

  if (nowMs - this.monsterLastMovedAt > 240) {
    this.monsterStepDistance = 0;
    return;
  }

  const distance = dist(player.x, player.y, monster.x, monster.y);
  const hearingRange = TILE * MONSTER_AUDIO.hearingRangeTiles;
  if (distance >= hearingRange) {
    this.monsterStepDistance = 0;
    return;
  }

  const hunting = monster.state === "HUNT";
  const stepDistance = hunting
    ? MONSTER_AUDIO.huntStepDistance
    : MONSTER_AUDIO.patrolStepDistance;
  if (
    this.monsterStepDistance < stepDistance ||
    nowMs < this.monsterNextStepAt
  ) {
    return;
  }

  this.monsterStepDistance %= stepDistance;
  this.monsterNextStepAt = nowMs + (
    hunting
      ? MONSTER_AUDIO.huntStepIntervalMs
      : MONSTER_AUDIO.patrolStepIntervalMs
  );
  const proximity = 1 - constrain(distance / hearingRange, 0, 1);
  const baseVolume = lerp(0.012, 0.065, proximity);
  const volume = baseVolume * (hunting ? 1.25 : 0.82);
  const angle = atan2(monster.y - player.y, monster.x - player.x);
  const pan = constrain(sin(angle - flashlightAngle), -1, 1);
  this.playMonsterFootstep(pan, volume, proximity, hunting);
},

toggleMute() {
  this.muted = !this.muted;
  if (this.master && this.context) {
    this.rampLinear(
      this.master.gain,
      this.muted ? 0 : this.masterVolume,
      0.08
    );
  }
  return this.muted;
},

stopFade(seconds) {
  if (!this.context || !this.master) return;
  try {
    this.setAlarm(false);
    if (this.fadeTimer !== null) clearTimeout(this.fadeTimer);
    this.rampLinear(this.master.gain, 0, seconds || 0.8);
    const oldAmbientSource = this.ambientSource;
    const oldAmbientLfo = this.ambientLfo;
    this.fadeTimer = setTimeout(() => {
      if (!this.context) return;
      if (oldAmbientSource) {
        try { oldAmbientSource.stop(); } catch (_) {}
      }
      if (oldAmbientLfo) {
        try { oldAmbientLfo.stop(); } catch (_) {}
      }
      this.started = false;
      this.fadeTimer = null;
    }, (seconds || 0.8) * 1000 + 50);
  } catch (error) {
    console.warn("[HorrorAudio] Fadeout failed.", error);
  }
},

restartAmbient() {
  if (!this.context) return;
  if (this.fadeTimer !== null) {
    clearTimeout(this.fadeTimer);
    this.fadeTimer = null;
  }
  this.started = true;
  try {
    if (this.ambientSource) {
      try { this.ambientSource.stop(); } catch (_) {}
      try { this.ambientSource.disconnect(); } catch (_) {}
    }
    if (this.ambientLfo) {
      try { this.ambientLfo.stop(); } catch (_) {}
      try { this.ambientLfo.disconnect(); } catch (_) {}
    }
    if (this.ambientBus) {
      try { this.ambientBus.disconnect(); } catch (_) {}
    }
    if (this.ambientTextureFilter) {
      try { this.ambientTextureFilter.disconnect(); } catch (_) {}
    }
    if (this.ambientTextureGain) {
      try { this.ambientTextureGain.disconnect(); } catch (_) {}
    }
    if (this.heartbeatGain) {
      try { this.heartbeatGain.disconnect(); } catch (_) {}
    }
    this.ambientSource = null;
    this.ambientLfo = null;
    this.ambientBus = null;
    this.heartbeatGain = null;
    if (this.duckGain) {
      this.rampLinear(this.duckGain.gain, 1, 0.02);
    }
    this.createAmbient();
  } catch (error) {
    console.warn("[HorrorAudio] Ambient restart failed.", error);
  }
  this.rampLinear(
    this.master.gain,
    this.muted ? 0 : this.masterVolume,
    0.12
  );
}
};

let darkness;
let lightMask;

let batteryLevel = 100;
let collectedCores = 0;

let gameEnded = false;
let gameResult = "";
let outcomeCueTimer = null;

let monsterStunnedUntil = 0;
let flashUntil = 0;
let caughtShakeUntil = 0;
let audioContext = null;
let masterGain = null;
let audioCompressor = null;
let ambientAudio = null;
let bgmTracks = null;
let bgmMasterRestoredForResult = false;
let activeSoundSources = new Set();
let audioWasActive = false;
let lastAudioControlAt = 0;
let lastAudioPlayerX = null;
let lastAudioPlayerY = null;
let lastPlayerStepAt = 0;
let nextHeartbeatAt = 0;
let secondHeartbeatAt = 0;
let nextElectricalNoiseAt = 0;
let nextDripAt = 0;

let heartbeatBpm = 78;
let tensionLevel = 0.16;
let currentBPM = 78;
let fearLevel = 0.0;
let bpmNorm = 0;
let stressNorm = 0;
let targetFear = 0;
const MIN_BPM = 65;
const MAX_BPM = 145;
const FEAR_SMOOTHING_SECONDS = 0.75;
let ecgSamples = [];
let ecgOffset = 0;
let webcamVideo = null;
let webcamReady = false;
let webcamCanvas = null;
let webcamStream = null;
let webcamRequestPending = false;
let webcamDataReady = false;
let heartbeatTelemetryMode = "auto";
let isSensorConnected = false;
let baselineBPM = null;
let heartbeatSensorOK = false;
let webcamSensorOK = false;
let lastHeartbeatReceiveAt = -100000;
let lastWebcamSeenAt = -100000;
let calibrationActive = true;
let calibrationStartMs = 0;
let calibrationSamples = [];
let heartScore = 0;
let camScore = 0;
let debugOverlayEnabled = false;
let lastFlinchAt = -100000;
let camStressHistory = [];
let camStressLastForFlinch = 0;
let highFearSince = 0;
let monsterRestUntil = 0;
let lastCalibrationSampleAt = -1000;
let distortion = 0;
let glimpseScheduledAt = 0;
let glimpseActive = false;
let glimpseStartedAt = 0;
let glimpseEndsAt = 0;
let glimpsePosition = null;
let glimpseAimAngle = -Math.PI / 4;
let glimpseOccurrences = 0;
let glimpseAttempts = 0;
let glimpseLostHudUntil = 0;
let glimpseRetryAt = 0;
let glimpseDeadlineAt = 0;

let faceLandmarker = null;
let faceLandmarkResults = null;
let faceBlendshapes = null;
let camStress = 0;
let previousNose = null;
let flinchBoost = 0;
let isLookingAway = false;
let lastFaceAnalysisTime = 0;
let faceAnalysisLoading = true;
let faceModelStatus = "WAITING";
let faceInitializationStarted = false;
let faceDetectedLogged = false;
let faceWireframeErrorLogged = false;

let startTime = 0;
let endedAtMs = null;
let gameScreen = "TITLE";
let lastAnyKeyAt = 0;
let resultStartedAt = 0;
let playSampleNextAt = 0;
let playTelemetry = [];
let playEvents = [];
let flinchCount = 0;
let maxBPMSeen = 0;
let calibrationSamplesWithTime = [];
let liteMode = false;
let lowFpsStartedAt = 0;
let fpsFrameSamples = [];
let faceAnalysisIntervalMs = 66;
let wakeLock = null;
let globalErrorTimes = [];
let batteryFlashUntil = 0;
let currentPlayLog = null;
let huntEntryCount = 0;
let maximumFearLevel = 0;
let coreLogTimes = [];
let lastObjectiveProgressAt = 0;
let guidanceHintUntil = 0;
let guidanceHintNextAt = 0;
let guidancePingNextAt = 0;
let coreStoryUntil = 0;
let coreStoryText = "";
let lastPathUpdate = 0;

let worldWidth = COLS * TILE;
let worldHeight = ROWS * TILE;

async function requestWakeLock() {
  try {
    if (
      "wakeLock" in navigator &&
      navigator.wakeLock &&
      typeof navigator.wakeLock.request === "function"
    ) {
      wakeLock = await navigator.wakeLock.request("screen");
    }
  } catch (_) {}
}

function recordGlobalError() {
  let nowMs = millis();
  globalErrorTimes.push(nowMs);
  globalErrorTimes = globalErrorTimes.filter(time =>
    nowMs - time <= CONFIG.recovery.globalErrorWindowMs
  );
  if (globalErrorTimes.length >= CONFIG.recovery.globalErrorThreshold) {
    globalErrorTimes = [];
    try { toTitle(); } catch (_) {}
  }
}


// =====================================
// 초기 설정
// =====================================

function setup() {
  pixelDensity(1);
  frameRate(60);

  const canvas = createCanvas(windowWidth, windowHeight);
  canvas.parent("game-container");

  angleMode(RADIANS);

  darkness = createGraphics(width, height);
  lightMask = createGraphics(width, height);
  setupWebcam();
  setupEcg();
  setupPulseSensorButton();
  setupFaceLandmarker();

  window.addEventListener("mediapipe-ready", () => {
    setupFaceLandmarker();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && audioContext && ambientAudio) {
      setAmbientAudioLevels(0, 0, 0, 0.08);
      audioWasActive = false;
      nextHeartbeatAt = 0;
      secondHeartbeatAt = 0;
      nextElectricalNoiseAt = 0;
      nextDripAt = 0;
    }
if (!document.hidden) requestWakeLock();
  });

  window.addEventListener("pointerdown", initAudio, true);
  window.addEventListener("keydown", initAudio, true);

window.addEventListener("error", () => recordGlobalError());
window.addEventListener("unhandledrejection", () => recordGlobalError());
window.onerror = () => { recordGlobalError(); return false; };
window.onunhandledrejection = () => { recordGlobalError(); };
if (navigator.serial) {
autoConnectPulsePorts();
}
startSerialReconnectLoop();
requestWakeLock();

  gameScreen = "TITLE";
ensureTitleWorld();
  calibrationActive = false;
  gameEnded = false;
  lastAnyKeyAt = millis();
  if (typeof cursor === "function") cursor();
  if (pulseSensorButton) pulseSensorButton.style.display = "";
}

const WEBCAM_DISPLAY_FILTER = "grayscale(1) contrast(1.25) brightness(0.82)";

function setupWebcam() {
  webcamVideo = document.createElement("video");
  webcamVideo.setAttribute("playsinline", "true");
  webcamVideo.setAttribute("autoplay", "true");
  webcamVideo.muted = true;
  webcamVideo.autoplay = true;
  webcamVideo.playsInline = true;
  webcamVideo.style.display = "none";
  webcamVideo.style.filter = WEBCAM_DISPLAY_FILTER;
  webcamVideo.addEventListener("loadeddata", () => {
    if (
      webcamVideo.videoWidth > 0 &&
      webcamVideo.videoHeight > 0
    ) {
      webcamDataReady = true;
      console.log(
        "[Webcam] video ready:",
        webcamVideo.videoWidth + "x" + webcamVideo.videoHeight
      );
    }
  });
  document.body.appendChild(webcamVideo);

  webcamCanvas = document.createElement("canvas");
  requestWebcam();
}

async function requestWebcam() {
  if (
    webcamReady &&
    webcamStream &&
    webcamStream.getVideoTracks().some(track =>
      track.readyState === "live"
    )
  ) return;
  if (webcamRequestPending) return;
  webcamRequestPending = true;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    webcamReady = false;
    webcamRequestPending = false;
    return;
  }

  try {
    let stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 }
      },
      audio: false
    });

    if (webcamStream) {
      for (let track of webcamStream.getTracks()) {
        track.stop();
      }
    }

    webcamStream = stream;
    for (let track of stream.getVideoTracks()) {
      track.onended = () => {
        webcamReady = false;
        webcamStream = null;
        webcamDataReady = false;
      };
    }
    webcamVideo.srcObject = stream;

    try {
      await webcamVideo.play();
      await new Promise(resolve => {
        let timeoutId = setTimeout(() => {
          webcamVideo.onloadeddata = null;
          resolve();
        }, 5000);

        if (webcamVideo.readyState >= 2) {
          clearTimeout(timeoutId);
          resolve();
        } else {
          webcamVideo.onloadeddata = () => {
            clearTimeout(timeoutId);
            resolve();
          };
        }
      });
      webcamReady =
        webcamVideo.readyState >= 2 &&
        webcamVideo.videoWidth > 0 &&
        webcamVideo.videoHeight > 0;
      webcamDataReady = webcamReady;
    } catch (error) {
      webcamReady = false;
    }
  } catch (error) {
    webcamReady = false;
  } finally {
    webcamRequestPending = false;
  }
}

async function setupFaceLandmarker() {
  if (faceInitializationStarted) return;
  faceInitializationStarted = true;

  try {
    let visionApi = window.vision;

    if (!visionApi) {
      console.warn(
        "[MediaPipe] waiting for tasks-vision module"
      );
      faceInitializationStarted = false;
      faceAnalysisLoading = false;
      return;
    }

    faceModelStatus = "LOADING";
    console.log("[MediaPipe] loading model...");

let filesetResolver;
try {
 filesetResolver = await visionApi.FilesetResolver.forVisionTasks(
 "./vendor/mediapipe/wasm"
 );
} catch (localError) {
 filesetResolver = await visionApi.FilesetResolver.forVisionTasks(
 "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
 );
}

    try {
      faceLandmarker = await visionApi.FaceLandmarker.createFromOptions(
        filesetResolver,
        {
          baseOptions: {
modelAssetPath:
"./vendor/mediapipe/face_landmarker.task",
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false
        }
      );
    } catch (gpuError) {
      console.warn(
        "[MediaPipe] GPU initialization failed, retrying CPU",
        gpuError
      );
      faceLandmarker = await visionApi.FaceLandmarker.createFromOptions(
        filesetResolver,
        {
          baseOptions: {
            modelAssetPath:
              "./vendor/mediapipe/face_landmarker.task",
            delegate: "CPU"
          },
          runningMode: "VIDEO",
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false
        }
      );
    }

    faceModelStatus = "READY";
    faceAnalysisLoading = false;
    console.log("[MediaPipe] FaceLandmarker ready");
  } catch (error) {
try {
let cdnResolver =
  await visionApi.FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
faceLandmarker =
  await visionApi.FaceLandmarker.createFromOptions(
    cdnResolver,
    {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate: "CPU"
      },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: false
    }
  );
faceModelStatus = "READY";
faceAnalysisLoading = false;
} catch (fallbackError) {
faceModelStatus = "ERROR";
faceAnalysisLoading = false;
faceInitializationStarted = false;
console.error(
  "[MediaPipe] FaceLandmarker initialization failed",
  fallbackError
);
}
  }
}

function updateFaceAnalysis() {
  if (Number.isFinite(camStress)) {
    camStress = constrain(camStress > 1 ? camStress / 100 : camStress, 0, 1);
  } else {
    camStress = 0;
  }

  if (
    !faceLandmarker ||
    !webcamReady ||
    !webcamDataReady ||
    webcamVideo.readyState < 2 ||
    webcamVideo.videoWidth <= 0 ||
    webcamVideo.videoHeight <= 0 ||
    millis() - lastFaceAnalysisTime < faceAnalysisIntervalMs
  ) return;

  lastFaceAnalysisTime = millis();

  try {
    let result = faceLandmarker.detectForVideo(
      webcamVideo,
      performance.now()
    );

    faceLandmarkResults = result;
    if (
      result.faceLandmarks &&
      result.faceLandmarks.length > 0 &&
      !faceDetectedLogged
    ) {
      faceDetectedLogged = true;
      console.log(
        "[MediaPipe] face detected:",
        result.faceLandmarks[0].length,
        "landmarks"
      );
    }
    faceBlendshapes =
      result.faceBlendshapes && result.faceBlendshapes.length > 0
        ? result.faceBlendshapes[0].categories
        : null;

  if (
    result.faceLandmarks &&
    result.faceLandmarks.length > 0
  ) {
    lastWebcamSeenAt = millis();
  }

    let expressionStress = 0;
    let blendshapeValues = {};

    if (faceBlendshapes) {
      for (let category of faceBlendshapes) {
        blendshapeValues[category.categoryName] = category.score;
      }

      let eyeWide =
        (blendshapeValues.eyeWideLeft || 0) +
        (blendshapeValues.eyeWideRight || 0);
      eyeWide *= 0.5;

      let jawOpen = blendshapeValues.jawOpen || 0;
      let browInnerUp = blendshapeValues.browInnerUp || 0;

      expressionStress = constrain(
        eyeWide * 0.50 +
        jawOpen * 0.32 +
        browInnerUp * 0.18,
        0,
        1
      );
    }

    let eyesClosed =
      (blendshapeValues.eyeBlinkLeft || 0) > 0.65 &&
      (blendshapeValues.eyeBlinkRight || 0) > 0.65;
    if (
      result.faceLandmarks &&
      result.faceLandmarks.length > 0
    ) {
      let landmarks = result.faceLandmarks[0];
      let nose = landmarks[1];
      let leftEye = landmarks[33];
      let rightEye = landmarks[263];

      if (leftEye && rightEye) {
        let faceCenterX =
          (leftEye.x + rightEye.x) * 0.5;
        let noseOffset =
          abs(nose.x - faceCenterX);
        let eyeDistance =
          abs(rightEye.x - leftEye.x);

        isLookingAway =
          noseOffset > eyeDistance * 0.32;
      } else {
        isLookingAway = false;
      }

      if (eyesClosed) {
        isLookingAway = true;
      }

      if (previousNose) {
        let noseDx =
          (nose.x - previousNose.x) * webcamVideo.videoWidth;
        let noseDy =
          (nose.y - previousNose.y) * webcamVideo.videoHeight;
        let noseSpeed = sqrt(
          noseDx * noseDx +
          noseDy * noseDy
        );

        if (noseSpeed > 5) {
          flinchBoost = constrain(
            noseSpeed / 42,
            0.15,
            1
          );
        }
      }

      previousNose = {
        x: nose.x,
        y: nose.y
      };
    }

    flinchBoost *= 0.82;

    camStress = max(
      camStress * 0.88,
      expressionStress,
      flinchBoost,
      isLookingAway ? 0.12 : 0
    );
    camStress = constrain(
      camStress,
      0,
      1
    );
  } catch (error) {
    camStress *= 0.9;
  }
}

function setupEcg() {
  ecgSamples = [];
  for (let i = 0; i < 220; i++) {
    ecgSamples.push(0);
  }
}

function setupPulseSensorButton() {
  pulseSensorButton = document.createElement("button");
  pulseSensorButton.type = "button";
  pulseSensorButton.tabIndex = 0;
  pulseSensorButton.setAttribute(
    "aria-label",
    "Connect Arduino Pulse Sensor"
  );
  pulseSensorButton.textContent = "CONNECT SENSOR";
  pulseSensorButton.style.position = "fixed";
  pulseSensorButton.style.left = "18px";
  pulseSensorButton.style.bottom = "58px";
  pulseSensorButton.style.zIndex = "100";
  pulseSensorButton.style.padding = "11px 16px";
  pulseSensorButton.style.border = "2px solid rgba(125, 235, 215, 0.65)";
  pulseSensorButton.style.borderRadius = "8px";
  pulseSensorButton.style.background = "rgba(5, 12, 15, 0.92)";
  pulseSensorButton.style.color = "#aeeae0";
  pulseSensorButton.style.fontFamily = "monospace";
  pulseSensorButton.style.fontSize = "13px";
  pulseSensorButton.style.fontWeight = "700";
  pulseSensorButton.style.letterSpacing = "0.5px";
  pulseSensorButton.style.boxShadow = "0 0 12px rgba(90, 210, 195, 0.12)";
  pulseSensorButton.style.cursor = "pointer";
  pulseSensorButton.addEventListener("focus", () => {
    pulseSensorButton.style.outline = "2px solid #aeeae0";
    pulseSensorButton.style.outlineOffset = "3px";
  });
  pulseSensorButton.addEventListener("blur", () => {
    pulseSensorButton.style.outline = "";
    pulseSensorButton.style.outlineOffset = "";
  });
  pulseSensorButton.addEventListener("click", async event => {
    event.stopPropagation();
    await requestWebcam();
    await connectPulseSensor();
  });
  document.body.appendChild(pulseSensorButton);
}

function updateHeartbeatTelemetry() {
  if (isSensorConnected) {
    heartbeatBpm = currentBPM;
  } else if (heartbeatTelemetryMode === "manual") {
    tensionLevel = constrain(tensionLevel, 0, 1);
    currentBPM = heartbeatBpm;
  } else if (
    heartbeatTelemetryMode === "auto" &&
    monsterActive
  ) {
    let monsterDistance = dist(
      player.x,
      player.y,
      monster.x,
      monster.y
    );
    let distanceRatio = constrain(
      monsterDistance / (TILE * 10),
      0,
      1
    );
    tensionLevel = 1 - distanceRatio;
    heartbeatBpm = round(
      lerp(82, 168, tensionLevel)
    );
    currentBPM = heartbeatBpm;
  } else {
    if (heartbeatTelemetryMode === "auto") {
      tensionLevel = constrain(
        (currentBPM - 70) / 50,
        0,
        1
      );
    }
    heartbeatBpm = currentBPM;
  }

  ecgOffset += (heartbeatBpm / 82) * 1.2;
  let cycle = ecgOffset % 220;
  let ecgValue = 0;

  if (cycle > 74 && cycle < 82) {
    ecgValue = -0.18;
  } else if (cycle >= 82 && cycle < 86) {
    ecgValue = 0.9;
  } else if (cycle >= 86 && cycle < 91) {
    ecgValue = -0.45;
  } else if (cycle >= 91 && cycle < 98) {
    ecgValue = 0.25;
  } else {
    ecgValue = sin(cycle * 0.08) * 0.04;
  }

  ecgValue *= 1 + tensionLevel * 0.35;
  ecgSamples.push(ecgValue);
  ecgSamples.shift();
}

function median(values) {
  if (!values.length) return null;
  let sorted = values.slice().sort((a, b) => a - b);
  let middle = floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) * 0.5;
}

function collectCalibrationSample() {
  if (
    !calibrationActive ||
    !isSensorConnected ||
    !Number.isFinite(currentBPM) ||
    currentBPM < FEAR_CONFIG.bpmLow ||
    currentBPM > FEAR_CONFIG.bpmHigh
  ) return;
  let nowMs = millis();
  if (nowMs - lastCalibrationSampleAt < 500) return;
  lastCalibrationSampleAt = nowMs;

  let previous = calibrationSamples.length
    ? calibrationSamples[calibrationSamples.length - 1]
    : null;
  if (
    previous !== null &&
    abs(currentBPM - previous) / previous > FEAR_CONFIG.bpmJumpRatio
  ) return;

  calibrationSamples.push(currentBPM);
  calibrationSamplesWithTime.push({
    time: nowMs,
    bpm: currentBPM
  });
}

function finishCalibration() {
  if (!calibrationActive) return;
  let nowMs = millis();
  let recentWindow = calibrationSamplesWithTime.filter(entry =>
    nowMs - entry.time <= 10000
  );
  let recentBpms = recentWindow.map(entry => entry.bpm);
  let validMedian = median(
    recentBpms.length ? recentBpms : calibrationSamples
  );
  baselineBPM =
    calibrationSamples.length >= FEAR_CONFIG.calibrationMinSamples &&
    validMedian !== null
      ? validMedian
      : null;
  heartbeatSensorOK =
    baselineBPM !== null &&
    isSensorConnected &&
    millis() - lastHeartbeatReceiveAt <= FEAR_CONFIG.sensorTimeoutMs;
  calibrationActive = false;
  gameScreen = "PLAYING";
  updateBgm();
  if (pulseSensorButton) pulseSensorButton.style.display = "none";
  if (typeof noCursor === "function") noCursor();
  calibrationStartMs = 0;
  calibrationSamples = [];
  calibrationSamplesWithTime = [];
  startTime = millis();
  endedAtMs = null;
  lastObjectiveProgressAt = millis();
  guidanceHintUntil = 0;
  guidanceHintNextAt =
    millis() + CONFIG.guidance.idleHintMs;
  guidancePingNextAt = 0;
  coreStoryUntil = 0;
  coreStoryText = "";
  batteryFlashUntil = 0;
  huntEntryCount = 0;
  maximumFearLevel = 0;
  coreLogTimes = [];
  currentPlayLog = {
    "첫 코어까지 시간": null,
    "코어 간 시간": [],
    "결과": null,
    "총 시간": null,
    "최대 fearLevel": 0,
    "HUNT 진입 횟수": 0
  };
  monsterActive = true;
  monster.patrolWaitUntil = millis() + random(500, 1200);
  setMonsterState("PATROL", millis());
}

function updateCalibration() {
  if (!calibrationActive) return;
  collectCalibrationSample();
  let nowMs = millis();
  let elapsed = nowMs - calibrationStartMs;
  let recent = calibrationSamplesWithTime.filter(entry =>
    nowMs - entry.time <= CONFIG.screen.recentBpmWindowMs
  );
  let recentValues = recent.map(entry => entry.bpm);
  let avg = recentValues.length
    ? recentValues.reduce((sum, value) => sum + value, 0) /
      recentValues.length
    : 0;
  let variance = recentValues.length
    ? recentValues.reduce((sum, value) =>
      sum + (value - avg) * (value - avg), 0
    ) / recentValues.length
    : 0;
  let stddev = sqrt(variance);
  let stableSensors =
    calibrationSamples.length >= CONFIG.screen.calibrationValidSamples &&
    recentValues.length >= CONFIG.screen.calibrationValidSamples &&
    stddev <= CONFIG.screen.recentBpmStdMax &&
    elapsed >= CONFIG.screen.calibrationMinMs;
  let noSensors =
    !isSensorConnected &&
    (!webcamReady || !webcamSensorOK) &&
    elapsed >= CONFIG.screen.noSensorAutoPassMs;
  if (
    stableSensors ||
    noSensors ||
    elapsed >= CONFIG.screen.calibrationMaxMs
  ) {
    finishCalibration();
  }
}

function onFlinch() {
  let nowMs = millis();
  if (
    nowMs - startTime < FEAR_CONFIG.flinchStartGuardMs ||
    nowMs - lastFlinchAt < FEAR_CONFIG.flinchCooldownMs ||
    !webcamSensorOK ||
    !player
  ) return;

  lastFlinchAt = nowMs;
  flinchCount++;
  flashUntil = max(flashUntil, nowMs + FEAR_CONFIG.flinchFlashMs);
  if (monster && monsterActive) {
    monster.lastSeenPosition = { x: player.x, y: player.y };
    monster.lastSeenAt = nowMs;
    monster.flinchBoostUntil = nowMs + 1800;
    if (monster.state !== "HUNT") {
      setMonsterState("HUNT", nowMs);
    }
    lastPathUpdate = 0;
  }
  try {
    if (HorrorAudio.started) {
      HorrorAudio.playNoiseBurst(
        0.16,
        0.06,
        0,
        "bandpass",
        520,
        180
      );
    }
  } catch (error) {
    console.warn("[HorrorAudio] Flinch shock failed.", error);
  }
}

function updateFearLevel() {
  let nowMs = millis();
if (
  !calibrationActive &&
  baselineBPM === null &&
  isSensorConnected &&
  nowMs - lastHeartbeatReceiveAt <= FEAR_CONFIG.sensorTimeoutMs &&
  Number.isFinite(currentBPM) &&
  currentBPM >= FEAR_CONFIG.bpmLow &&
  currentBPM <= FEAR_CONFIG.bpmHigh
) {
  baselineBPM = currentBPM;
}
  heartbeatSensorOK =
    isSensorConnected &&
    nowMs - lastHeartbeatReceiveAt <= FEAR_CONFIG.sensorTimeoutMs &&
    Number.isFinite(currentBPM) &&
    currentBPM >= FEAR_CONFIG.bpmLow &&
    currentBPM <= FEAR_CONFIG.bpmHigh &&
    baselineBPM !== null;
  webcamSensorOK =
    webcamReady &&
    webcamDataReady &&
    nowMs - lastWebcamSeenAt <= FEAR_CONFIG.sensorTimeoutMs &&
    faceLandmarkResults &&
    faceLandmarkResults.faceLandmarks &&
    faceLandmarkResults.faceLandmarks.length > 0;

  stressNorm = constrain(
    Number.isFinite(camStress) ? (camStress > 1 ? camStress / 100 : camStress) : 0,
    0,
    1
  );
  camStress = stressNorm;
  camScore = webcamSensorOK ? stressNorm : 0;

  heartScore = 0;
  if (heartbeatSensorOK && baselineBPM > 0) {
    heartScore = constrain(
      (currentBPM - baselineBPM) / (baselineBPM * FEAR_CONFIG.heartBaselineRatio),
      0,
      1
    );
  }

  let rawFear = 0;
  if (heartbeatSensorOK && webcamSensorOK) {
    rawFear =
      heartScore * FEAR_CONFIG.heartWeight +
      camScore * FEAR_CONFIG.camWeight;
  } else if (heartbeatSensorOK) {
    rawFear = heartScore;
  } else if (webcamSensorOK) {
    rawFear = camScore;
  } else {
    let proximityFear = 0;
    if (monsterActive && player && monster) {
      let monsterDistance = dist(player.x, player.y, monster.x, monster.y);
      let proximity = constrain(
        1 - monsterDistance / (TILE * 10),
        0,
        1
      );
      proximityFear = proximity * proximity;
    }
    rawFear = constrain(
      proximityFear + random(-0.025, 0.025),
      0,
      1
    );
  }

  targetFear = constrain(rawFear, 0, 1);
  let rise = targetFear > fearLevel;
let frameScale = constrain(deltaTime, 0, 100) / (1000 / 60);
let perFrame = rise
? FEAR_CONFIG.fearRisePerFrame
: FEAR_CONFIG.fearFallPerFrame;
let smoothing = 1 - Math.pow(1 - perFrame, frameScale);
  fearLevel = constrain(
    fearLevel + (targetFear - fearLevel) * smoothing,
    0,
    1
  );

  if (webcamSensorOK) {
    camStressHistory.push({ time: nowMs, value: camStress });
    camStressHistory = camStressHistory.filter(entry =>
      nowMs - entry.time <= FEAR_CONFIG.flinchLookbackMs
    );
    let previous = [];
    let recent = [];
    for (let entry of camStressHistory) {
      if (entry.time <= nowMs - 500) previous.push(entry.value);
      else recent.push(entry.value);
  }
  let previousAvg = previous.length
    ? previous.reduce((sum, value) => sum + value, 0) / previous.length
    : camStressLastForFlinch;
  let recentAvg = recent.length
    ? recent.reduce((sum, value) => sum + value, 0) / recent.length
    : camStress;
  camStressLastForFlinch = recentAvg;
  if (
    recentAvg - previousAvg >= FEAR_CONFIG.flinchThreshold
  ) {
    onFlinch();
  }
  } else {
    camStressHistory = [];
  }
  bpmNorm = heartScore;

  window.theLastSignalDebug = {
    baselineBPM,
    currentBPM,
    camStress,
    heartScore,
    camScore,
    fearLevel,
    heartbeatSensorOK,
    webcamSensorOK,
    lastFlinchAt
  };
}

function initAudio() {
  if (!HorrorAudio.init()) return false;
  if (!HorrorAudio.started && !gameEnded) HorrorAudio.restartAmbient();
  try {
    if (!bgmTracks) createBgmAudio();
    updateBgm();
    return true;
  } catch (error) {
    console.error("[Audio] Audio graph setup failed.", error);
    return false;
  }
}

function createBgmAudio() {
  if (!audioContext || !masterGain || bgmTracks) return;
  bgmTracks = {};
  for (let [name, config] of Object.entries(BGM_TRACK_CONFIG)) {
    try {
      let audio = new Audio();
      audio.preload = "auto";
      audio.loop = config.loop;
      audio.volume = 1;
      let source = audioContext.createMediaElementSource(audio);
      let gainNode = audioContext.createGain();
      gainNode.gain.setValueAtTime(0, audioContext.currentTime);
      source.connect(gainNode);
      gainNode.connect(masterGain);

      let track = {
        audio,
        source,
        gainNode,
        targetGain: 0,
        playPending: false,
        retryAt: 0,
        pauseTimer: null,
        loadFailed: false
      };
      audio.addEventListener("error", () => {
        track.loadFailed = true;
        console.error(
          "[BGM] Failed to load " + config.src,
          audio.error
        );
      });
      bgmTracks[name] = track;
      audio.src = config.src;
    } catch (error) {
      console.error("[BGM] Failed to initialize " + name + ".", error);
    }
  }
}

function startBgmTrack(track) {
  if (
    track.loadFailed ||
    track.playPending ||
    track.audio.ended ||
    millis() < track.retryAt
  ) {
    return;
  }

  track.playPending = true;
  try {
    let playPromise = track.audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise.then(() => {
        track.playPending = false;
      }).catch(error => {
        track.playPending = false;
        if (
          track.targetGain <= 0.001 &&
          error &&
          error.name === "AbortError"
        ) {
          return;
        }
        track.retryAt = millis() + 5000;
        console.warn("Unable to play BGM track.", error);
      });
    } else {
      track.playPending = false;
    }
  } catch (error) {
    track.playPending = false;
    track.retryAt = millis() + 5000;
    console.warn("Unable to start BGM track.", error);
  }
}

function setBgmTrackGain(track, targetGain) {
  let target = constrain(targetGain, 0, MASTER_GAIN_LIMIT);
  if (abs(track.targetGain - target) > 0.002) {
    let now = audioContext.currentTime;
    track.gainNode.gain.cancelScheduledValues(now);
    track.gainNode.gain.setTargetAtTime(
      target,
      now,
      BGM_FADE_SECONDS / 3
    );
    track.targetGain = target;
  }

  if (target > 0.001) {
    if (track.pauseTimer !== null) {
      clearTimeout(track.pauseTimer);
      track.pauseTimer = null;
    }
    startBgmTrack(track);
    return;
  }

  if (!track.audio.paused && track.pauseTimer === null) {
    track.pauseTimer = setTimeout(() => {
      track.pauseTimer = null;
      if (track.targetGain <= 0.001) {
        track.gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        track.audio.pause();
      }
    }, BGM_FADE_SECONDS * 1000);
  }
}

function updateBgm() {
  if (!audioContext || !bgmTracks) return;

  let targets = {
    exploration: 0,
    monsterAppear: 0,
    chase: 0,
    gameover: 0
  };
  if (gameScreen === "PLAYING" && player && !gameEnded) {
    if (monsterActive && monster) {
      let distance = dist(player.x, player.y, monster.x, monster.y);
      let proximity = constrain(1 - distance / BGM_APPROACH_RANGE, 0, 1);
      if (monster.state === "HUNT") {
        targets.chase = BGM_GAIN.chase;
        targets.monsterAppear = BGM_GAIN.monsterAppearDuringHunt;
      } else if (monster.state === "TRANSFORM") {
        targets.exploration = BGM_GAIN.exploration * 0.18;
        targets.monsterAppear = BGM_GAIN.monsterAppear;
        targets.chase = BGM_GAIN.chase * 0.22;
      } else {
        targets.exploration =
          BGM_GAIN.exploration * (1 - proximity * 0.65);
        targets.monsterAppear = lerp(
          BGM_GAIN.monsterAppear,
          BGM_GAIN.nearMonsterFloor,
          proximity
        );
      }
    } else {
      targets.exploration = BGM_GAIN.exploration;
    }
  } else if (gameScreen === "CALIBRATION" && !gameEnded) {
    targets.exploration = BGM_GAIN.exploration * 0.4;
  } else if (gameScreen === "RESULT" && gameResult === "caught") {
    targets.gameover = BGM_GAIN.gameover;
  }

  for (let [name, track] of Object.entries(bgmTracks)) {
    setBgmTrackGain(track, targets[name] || 0);
  }

  if (
    targets.gameover > 0 &&
    !bgmMasterRestoredForResult &&
    HorrorAudio.master &&
    HorrorAudio.context
  ) {
    HorrorAudio.rampLinear(
      HorrorAudio.master.gain,
      HorrorAudio.muted ? 0 : HorrorAudio.masterVolume,
      0.12
    );
    bgmMasterRestoredForResult = true;
  } else if (targets.gameover <= 0) {
    bgmMasterRestoredForResult = false;
  }
}

function resetBgmPlayback() {
  if (!audioContext || !bgmTracks) return;

  for (let track of Object.values(bgmTracks)) {
    if (track.pauseTimer !== null) {
      clearTimeout(track.pauseTimer);
      track.pauseTimer = null;
    }
    track.audio.pause();
    if (track.audio.readyState > 0) {
      track.audio.currentTime = 0;
    }
    track.playPending = false;
    track.retryAt = 0;
    track.targetGain = 0;
    track.gainNode.gain.cancelScheduledValues(audioContext.currentTime);
    track.gainNode.gain.setValueAtTime(0, audioContext.currentTime);
  }
  updateBgm();
}

function createAmbientAudio() {
  let droneBus = audioContext.createGain();
  let tensionBus = audioContext.createGain();
  let textureBus = audioContext.createGain();
  let droneFilter = audioContext.createBiquadFilter();
  let tensionFilterLow = audioContext.createBiquadFilter();
  let tensionFilterHigh = audioContext.createBiquadFilter();
  let noiseFilter = audioContext.createBiquadFilter();
  let windBus = audioContext.createGain();
  let windFilter = audioContext.createBiquadFilter();

  droneBus.gain.value = 0;
  tensionBus.gain.value = 0;
  textureBus.gain.value = 0;
  windBus.gain.value = 0;
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 92;
  droneFilter.Q.value = 1.2;
  tensionFilterLow.type = "bandpass";
  tensionFilterLow.frequency.value = 78;
  tensionFilterLow.Q.value = 0.8;
  tensionFilterHigh.type = "bandpass";
  tensionFilterHigh.frequency.value = 126;
  tensionFilterHigh.Q.value = 0.65;
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 220;
  noiseFilter.Q.value = 0.7;
  windFilter.type = "bandpass";
  windFilter.frequency.value = 380;
  windFilter.Q.value = 0.45;

  droneFilter.connect(droneBus);
  droneBus.connect(masterGain);
  tensionFilterLow.connect(tensionBus);
  tensionFilterHigh.connect(tensionBus);
  tensionBus.connect(masterGain);
  noiseFilter.connect(textureBus);
  textureBus.connect(masterGain);
  windFilter.connect(windBus);
  windBus.connect(masterGain);

  let noiseBuffer = audioContext.createBuffer(
    1,
    Math.floor(audioContext.sampleRate * 8),
    audioContext.sampleRate
  );
  let noiseSamples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseSamples.length; i++) {
    noiseSamples[i] = Math.random() * 2 - 1;
  }

  let noiseSource = audioContext.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  noiseSource.loop = true;
  noiseSource.connect(droneFilter);
  noiseSource.connect(tensionFilterLow);
  noiseSource.connect(tensionFilterHigh);
  noiseSource.connect(noiseFilter);
  noiseSource.connect(windFilter);
  noiseSource.start();

  ambientAudio = {
    droneBus: droneBus,
    tensionBus: tensionBus,
    textureBus: textureBus,
    windBus: windBus
  };
}

function connectAudioVoice(source, gain, pan, extraNodes) {
  let panner = null;
  if (
    Number.isFinite(pan) &&
    typeof audioContext.createStereoPanner === "function"
  ) {
    panner = audioContext.createStereoPanner();
    panner.pan.value = constrain(pan, -1, 1);
    gain.connect(panner);
    panner.connect(masterGain);
  } else {
    gain.connect(masterGain);
  }

  activeSoundSources.add(source);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    if (panner) panner.disconnect();
    if (extraNodes) {
      for (let node of extraNodes) {
        node.disconnect();
      }
    }
    activeSoundSources.delete(source);
  };
}

function playNoise(
  duration,
  volume,
  pan,
  filterFrequency,
  filterType,
  filterQ
) {
  if (!audioContext || !masterGain) return;
  let safeDuration = max(0.01, duration);
  let safeVolume = constrain(volume, 0, 1);
  if (safeVolume <= 0) return;

  let frameCount = Math.floor(audioContext.sampleRate * safeDuration);
  let buffer = audioContext.createBuffer(
    1,
    frameCount,
    audioContext.sampleRate
  );
  let samples = buffer.getChannelData(0);

  for (let i = 0; i < frameCount; i++) {
    samples[i] = (Math.random() * 2 - 1) *
      (1 - i / frameCount);
  }

  let source = audioContext.createBufferSource();
  let gain = audioContext.createGain();
  let filter = Number.isFinite(filterFrequency)
    ? audioContext.createBiquadFilter()
    : null;
  gain.gain.value = safeVolume;

  source.buffer = buffer;
  if (filter) {
    filter.type = filterType || "lowpass";
    filter.frequency.value = filterFrequency;
    filter.Q.value = filterQ || 0.7;
    source.connect(filter);
    filter.connect(gain);
  } else {
    source.connect(gain);
  }
  connectAudioVoice(source, gain, pan, filter ? [filter] : null);
  source.start();
  source.stop(audioContext.currentTime + safeDuration);
}

function playCoreSound() {
  HorrorAudio.init();
  HorrorAudio.playCoreAwakened();
}

function playFlashSound() {
  HorrorAudio.init();
  HorrorAudio.playFlashClick();
}

function playFootstep(pan) {
  HorrorAudio.init();
  HorrorAudio.playFootstep(pan);
}

function playHeartbeatThump(volume) {
  playNoise(
    random(0.13, 0.19),
    volume * random(0.82, 1.08),
    undefined,
    random(72, 105),
    "lowpass",
    random(0.8, 1.4)
  );
}

function playDripSound(pan) {
  if (!audioContext || !masterGain) return;

  let duration = random(0.1, 0.18);
  let frameCount = Math.floor(audioContext.sampleRate * duration);
  let buffer = audioContext.createBuffer(
    1,
    frameCount,
    audioContext.sampleRate
  );
  let samples = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    let phase = i / frameCount;
    samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - phase, 2);
  }

  let source = audioContext.createBufferSource();
  let filter = audioContext.createBiquadFilter();
  let gain = audioContext.createGain();
  let now = audioContext.currentTime;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(random(700, 1250), now);
  filter.frequency.exponentialRampToValueAtTime(320, now + duration);
  filter.Q.value = random(1.1, 1.8);
  gain.gain.setValueAtTime(random(0.025, 0.04), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  connectAudioVoice(source, gain, pan, [filter]);
  source.start(now);
  source.stop(now + duration);
}

function setAmbientAudioLevels(drone, tension, texture, timeConstant) {
  if (!ambientAudio || !audioContext) return;
  let now = audioContext.currentTime;
  let ramp = timeConstant || 0.14;
  ambientAudio.droneBus.gain.setTargetAtTime(drone, now, ramp);
  ambientAudio.tensionBus.gain.setTargetAtTime(tension, now, ramp);
  ambientAudio.textureBus.gain.setTargetAtTime(texture, now, ramp);
  ambientAudio.windBus.gain.setTargetAtTime(texture * 1.8, now, ramp);
}

function legacyUpdateProceduralAudio() {
  if (!audioContext || !ambientAudio) return;

  let nowMs = millis();
  let audioIsActive =
    !!player &&
    !gameEnded &&
    !document.hidden &&
    audioContext.state === "running";

  if (!audioIsActive) {
    if (audioWasActive) {
      setAmbientAudioLevels(0, 0, 0, 0.08);
      audioWasActive = false;
      nextHeartbeatAt = 0;
      secondHeartbeatAt = 0;
      nextElectricalNoiseAt = 0;
      nextDripAt = 0;
    }
    if (player) {
      lastAudioPlayerX = player.x;
      lastAudioPlayerY = player.y;
    }
    return;
  }

  if (!audioWasActive) {
    audioWasActive = true;
    lastAudioPlayerX = player.x;
    lastAudioPlayerY = player.y;
    lastPlayerStepAt = nowMs;
    nextHeartbeatAt = nowMs;
    secondHeartbeatAt = 0;
    nextElectricalNoiseAt = nowMs + 500;
    nextDripAt = nowMs + random(1500, 3500);
    lastAudioControlAt = 0;
  }

  if (nowMs - lastAudioControlAt >= 120) {
    let coreTension = collectedCores / 3;
    setAmbientAudioLevels(
      0.3 + coreTension * 0.06,
      0.015 + fearLevel * 0.08 + coreTension * 0.02,
      0.018 + fearLevel * 0.02 + coreTension * 0.01
    );
    lastAudioControlAt = nowMs;
  }

  let playerTravel = dist(
    player.x,
    player.y,
    lastAudioPlayerX,
    lastAudioPlayerY
  );
  if (playerTravel > 0.1 && nowMs >= lastPlayerStepAt) {
    let pan = random(-0.15, 0.15);
    playFootstep(pan);
    lastPlayerStepAt =
      nowMs +
      constrain(390 - (player.speed - 2.5) * 75, 250, 450) *
      random(0.88, 1.14);
  }
  lastAudioPlayerX = player.x;
  lastAudioPlayerY = player.y;

  let bpmForAudio =
    (isSensorConnected || heartbeatTelemetryMode === "manual") &&
    Number.isFinite(currentBPM) &&
    currentBPM >= 35 &&
    currentBPM <= 220
      ? currentBPM
      : lerp(72, 150, constrain(fearLevel, 0, 1));
  let heartbeatInterval = 60000 / constrain(bpmForAudio, 45, 180);
  let heartbeatVolume = 0.018 + fearLevel * 0.13 + stressNorm * 0.03;

  if (nowMs >= nextHeartbeatAt) {
    playHeartbeatThump(heartbeatVolume);
    secondHeartbeatAt = nowMs + random(90, 145);
    nextHeartbeatAt = nowMs + heartbeatInterval * random(0.97, 1.03);
  }
  if (secondHeartbeatAt > 0 && nowMs >= secondHeartbeatAt) {
    playHeartbeatThump(heartbeatVolume * 0.72);
    secondHeartbeatAt = 0;
  }

  let electricalIntensity = 0;
  if (batteryLevel <= 30) {
    electricalIntensity = max(
      electricalIntensity,
      (30 - batteryLevel) / 30
    );
  }
  if (fearLevel >= 0.4) {
    electricalIntensity = max(electricalIntensity, fearLevel);
  }
  if (electricalIntensity > 0 && nowMs >= nextElectricalNoiseAt) {
    playNoise(
      random(0.035, 0.055),
      (0.008 + electricalIntensity * 0.02) * random(0.8, 1.15),
      undefined,
      random(650, 1250),
      "bandpass",
      random(0.6, 1.1)
    );
    nextElectricalNoiseAt =
      nowMs + random(700, 1700) / (0.8 + electricalIntensity * 0.5);
  }

  if (nowMs >= nextDripAt) {
    playDripSound(random(-0.75, 0.75));
    nextDripAt = nowMs + random(2200, 5600);
  }
}

function updateProceduralAudio() {
  try {
    if (gameEnded) return;
    if (!HorrorAudio.started) {
      if (audioContext && HorrorAudio.context && !gameEnded) {
        HorrorAudio.restartAmbient();
      }
      return;
    }
    HorrorAudio.update(millis());
  } catch (error) {
    console.error("[HorrorAudio] Update failed.", error);
  }
}

function safeResetGame() {
  for (let attempt = 1; attempt <= CONFIG.recovery.resetMaxAttempts; attempt++) {
    try {
      resetGame();
      return true;
    } catch (error) {
      console.error(
        "[Recovery] resetGame failed",
        attempt,
        error
      );
    }
  }
  try { toTitle(); } catch (_) {}
  console.error("[Recovery] Facility reset failed after 5 attempts.");
  return false;
}

function reportMissingPlayer(caller) {
  if (player) return true;
  if (!playerMissingReported) {
    console.error(
      `[State] Player is missing in ${caller}; TITLE initialization should create the player and facility.`
    );
    playerMissingReported = true;
  }
  return false;
}

function ensureTitleWorld() {
  if (player && grid.length && facilityRooms.length) return;
  generateFacility();
  let playerStart = tileCenter(facilityStartTile);
  player = {
    x: playerStart.x,
    y: playerStart.y,
    radius: 10,
    speed: 2.5
  };
}

function resetGame() {
  if (outcomeCueTimer !== null) {
    clearTimeout(outcomeCueTimer);
    outcomeCueTimer = null;
  }
  generateFacility();

  let playerStart = tileCenter(facilityStartTile);
  player = {
    x: playerStart.x,
    y: playerStart.y,
    radius: 10,
    speed: 2.5
  };

  collectedCores = 0;
  batteryLevel = 100;
  fearLevel = 0;
  targetFear = 0;

  if (!isSensorConnected) {
    heartbeatTelemetryMode = "auto";
    heartbeatBpm = 78;
    currentBPM = 78;
    tensionLevel = 0.16;
  }

  monsterActive = false;
  playerIsMoving = false;
  gameEnded = false;
  gameResult = "";
  gameScreen = "CALIBRATION";
  if (pulseSensorButton) pulseSensorButton.style.display = "none";
  if (typeof noCursor === "function") noCursor();
  lastAnyKeyAt = millis();
  resultStartedAt = 0;
  playTelemetry = [];
  playEvents = [];
  flinchCount = 0;
  maxBPMSeen = 0;
  playSampleNextAt = millis() + 1000;
  liteMode = false;
  fpsFrameSamples = [];
  lowFpsStartedAt = 0;
  faceAnalysisIntervalMs = 66;

  startTime = millis();
  calibrationActive = true;
  calibrationStartMs = millis();
  calibrationSamples = [];
  calibrationSamplesWithTime = [];
  baselineBPM = null;
  fearLevel = 0;
  targetFear = 0;
  heartScore = 0;
  camScore = 0;
  lastFlinchAt = -100000;
  camStressHistory = [];
  highFearSince = 0;
  monsterRestUntil = 0;
lastCalibrationSampleAt = -1000;
  distortion = 0;
  glimpseScheduledAt = 0;
  glimpseActive = false;
  glimpseStartedAt = 0;
  glimpseEndsAt = 0;
  glimpsePosition = null;
  glimpseAimAngle = flashlightAngle;
  glimpseOccurrences = 0;
  glimpseAttempts = 0;
  glimpseLostHudUntil = 0;
  glimpseRetryAt = 0;
  glimpseDeadlineAt = 0;
  lastPathUpdate = 0;
  monsterStunnedUntil = 0;
  flashUntil = 0;
  caughtShakeUntil = 0;
  lastAudioPlayerX = null;
  lastAudioPlayerY = null;
  lastPlayerStepAt = 0;
  nextHeartbeatAt = 0;
  secondHeartbeatAt = 0;
  nextElectricalNoiseAt = 0;
  nextDripAt = 0;

  placeObjects();

  if (HorrorAudio.context) {
HorrorAudio.setAlarm(false);
    HorrorAudio.restartAmbient();
  }

  monster = {
    x: monsterStart.x,
    y: monsterStart.y,
  radius: CONFIG.monster.collisionRadius,
    speed: 1.9,
    path: [],
  pathTargetCol: null,
  pathTargetRow: null,
  pathRetryAt: 0,
    lastMotionAt: 0,
    nextMotionAt: 0,
    nextHesitationAt: millis() + random(900, 1700),
    hesitateUntil: 0,
    poseTwitch: 0,
    poseLean: 0,
    state: "PATROL",
    stateEnteredAt: millis(),
    stateUntil: 0,
    patrolTarget: null,
    patrolWaitUntil: 0,
    patrolRetryAt: 0,
    lastSeenPosition: null,
    lastSeenAt: 0,
    investigateTarget: null,
    investigateWaitUntil: 0,
    rhythmState: "STALK",
    rhythmUntil: 0,
    stalkMoveUntil: millis() + random(
    CONFIG.monster.stalkMoveMinMs,
    CONFIG.monster.stalkMoveMaxMs
  ),
    stalkMoving: true,
    lurkUntil: 0,
    lurkCooldownUntil: millis() + CONFIG.monster.lurkCooldownMs,
    lungeUntil: 0,
    lungeWarningUntil: 0,
    lungeCooldownUntil: millis() + CONFIG.monster.lungeCooldownMs,
    lightExposedSince: 0,
    lightFreezeUntil: 0,
    lightFreezeCooldownUntil: millis(),
headSnapNextAt: millis() + random(
    CONFIG.monster.headSnapMinMs,
    CONFIG.monster.headSnapMaxMs
  ),
headSnapUntil: 0,
    headSnapTarget: 0,
    nextEyeBlinkAt: millis() + random(
    CONFIG.monster.eyeBlinkMinMs,
    CONFIG.monster.eyeBlinkMaxMs
  ),
    eyesBlinkUntil: 0
  };
  resetBgmPlayback();
}

function updateCamera() {
  if (!reportMissingPlayer("updateCamera")) return;

  cameraX = constrain(
    player.x - width / (2 * CAMERA_ZOOM),
    0,
    max(0, worldWidth - width / CAMERA_ZOOM)
  );

  cameraY = constrain(
    player.y - height / (2 * CAMERA_ZOOM),
    0,
    max(0, worldHeight - height / CAMERA_ZOOM)
  );
}

// =====================================
// 시설 맵 생성
// =====================================

function generateFacility() {
  grid = Array.from(
    { length: ROWS },
    () => Array(COLS).fill(1)
  );
  obstacleGrid = Array.from(
    { length: ROWS },
    () => Array(COLS).fill(0)
  );
  roomIdGrid = Array.from(
    { length: ROWS },
    () => Array(COLS).fill(-1)
  );
  facilityProps = [];
  facilityRooms = FACILITY_ROOM_LAYOUT.map((definition, index) => ({
    ...definition,
    width: definition.width + floor(random(-1, 2)),
    height: definition.height + floor(random(-1, 2)),
    id: index
  }));

  for (let room of facilityRooms) {
    for (let y = room.y; y < room.y + room.height; y++) {
      for (let x = room.x; x < room.x + room.width; x++) {
        grid[y][x] = 0;
        roomIdGrid[y][x] = room.id;
      }
    }
  }

  for (let [fromIndex, toIndex] of FACILITY_CONNECTIONS) {
    let from = getRoomCenterTile(facilityRooms[fromIndex]);
    let to = getRoomCenterTile(facilityRooms[toIndex]);
    carveFacilityCorridor(from, to);
  }

  facilityStartTile = getRoomCenterTile(facilityRooms[0]);
  placeFacilityProps();
}

function getRoomCenterTile(room) {
  return {
    x: room.x + floor(room.width / 2),
    y: room.y + floor(room.height / 2)
  };
}

function tileCenter(tile) {
  return {
    x: (tile.x + 0.5) * TILE,
    y: (tile.y + 0.5) * TILE
  };
}

function carveFacilityCorridor(from, to) {
  function carveHorizontal(y, startX, endX) {
    let minX = min(startX, endX);
    let maxX = max(startX, endX);
    let halfWidth = floor(FACILITY_CORRIDOR_WIDTH / 2);

    for (let x = minX; x <= maxX; x++) {
      for (let offset = -halfWidth; offset <= halfWidth; offset++) {
        let row = y + offset;
        if (row <= 0 || row >= ROWS - 1 || x <= 0 || x >= COLS - 1) continue;
        grid[row][x] = 0;
        roomIdGrid[row][x] = -1;
      }
    }
  }

  function carveVertical(x, startY, endY) {
    let minY = min(startY, endY);
    let maxY = max(startY, endY);
    let halfWidth = floor(FACILITY_CORRIDOR_WIDTH / 2);

    for (let y = minY; y <= maxY; y++) {
      for (let offset = -halfWidth; offset <= halfWidth; offset++) {
        let col = x + offset;
        if (y <= 0 || y >= ROWS - 1 || col <= 0 || col >= COLS - 1) continue;
        grid[y][col] = 0;
        roomIdGrid[y][col] = -1;
      }
    }
  }

  if (from.x === to.x) {
    carveVertical(from.x, from.y, to.y);
  } else if (from.y === to.y) {
    carveHorizontal(from.y, from.x, to.x);
  } else if (random() < 0.5) {
    carveHorizontal(from.y, from.x, to.x);
    carveVertical(to.x, from.y, to.y);
  } else {
    carveVertical(from.x, from.y, to.y);
    carveHorizontal(to.y, from.x, to.x);
  }
}

function placeFacilityProps() {
  const propTypes = [
    { type: "crate", width: 2, height: 1 },
    { type: "console", width: 1, height: 2 },
    { type: "drum", width: 1, height: 1 }
  ];

  for (let room of facilityRooms) {
    let targetCount = room.key === "storage" ? 3 : 2;
    let center = getRoomCenterTile(room);

    for (let placed = 0, attempts = 0; placed < targetCount && attempts < 48; attempts++) {
      let template = random(propTypes);
      let minX = room.x + 2;
      let minY = room.y + 2;
      let maxX = room.x + room.width - template.width - 2;
      let maxY = room.y + room.height - template.height - 2;
      if (maxX < minX || maxY < minY) continue;

      let x = floor(random(minX, maxX + 1));
      let y = floor(random(minY, maxY + 1));
      let centerX = x + template.width / 2;
      let centerY = y + template.height / 2;
      if (dist(centerX, centerY, center.x, center.y) < 2.5) continue;

      let canPlace = true;
      for (let py = y; py < y + template.height && canPlace; py++) {
        for (let px = x; px < x + template.width; px++) {
          if (
            grid[py][px] !== 0 ||
            roomIdGrid[py][px] !== room.id ||
            obstacleGrid[py][px] !== 0
          ) {
            canPlace = false;
            break;
          }
        }
      }
      if (!canPlace) continue;

      for (let py = y; py < y + template.height; py++) {
        for (let px = x; px < x + template.width; px++) {
          obstacleGrid[py][px] = 1;
        }
      }
      facilityProps.push({ ...template, x, y, roomId: room.id });
      placed++;
    }
  }
}


// =====================================
// 시작 지점에서 각 위치까지의 거리
// =====================================

function calculateDistances() {
  let distances = Array.from(
    { length: ROWS },
    () => Array(COLS).fill(-1)
  );

  let start = facilityStartTile;
  let queue = [start];
  let head = 0;

  if (!start || isBlockedTile(start.x, start.y)) {
    throw new Error("Facility start tile is not walkable.");
  }

  distances[start.y][start.x] = 0;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  while (head < queue.length) {

    let current = queue[head++];

    for (let [dx, dy] of dirs) {

      let nx = current.x + dx;
      let ny = current.y + dy;

      if (
        nx < 0 ||
        nx >= COLS ||
        ny < 0 ||
        ny >= ROWS
      ) continue;

      if (isBlockedTile(nx, ny)) continue;
      if (distances[ny][nx] !== -1) continue;

      distances[ny][nx] =
        distances[current.y][current.x] + 1;

      queue.push({ x: nx, y: ny });
    }
  }

  return distances;
}


// =====================================
// 아이템과 출구 배치
// =====================================

let monsterStart;

function placeObjects() {
  let distances = calculateDistances();
  let openCells = [];
  let maxDistance = 0;

  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      let distance = distances[y][x];
      if (distance < 0 || isBlockedTile(x, y)) continue;

      openCells.push({ x, y, distance });
      maxDistance = max(maxDistance, distance);
    }
  }

  if (openCells.length < 7) {
    throw new Error("Facility does not have enough reachable item locations.");
  }

  let usedCells = [];

  function pickCell(fraction) {
    let targetDistance = maxDistance * fraction;
    let candidates = openCells.filter(cell => {
      return (
        cell.distance > 12 &&
        usedCells.every(used =>
          abs(used.x - cell.x) + abs(used.y - cell.y) >= 3
        )
      );
    });
    candidates.sort((a, b) => {
      return abs(a.distance - targetDistance) - abs(b.distance - targetDistance);
    });
    let shortlist = candidates.slice(0, min(24, candidates.length));
    if (shortlist.length === 0) {
      throw new Error("Unable to place a facility item on a reachable tile.");
    }
    let selected = random(shortlist);
    usedCells.push(selected);
    return selected;
  }

  let farthestDistance = maxDistance;
  let farthestCells = openCells.filter(cell => cell.distance === farthestDistance);
  let farthest = random(farthestCells);
  usedCells.push(farthest);
  exitPoint = tileCenter(farthest);

  signalCores = [];
  for (let fraction of [0.32, 0.53, 0.72]) {
    let cell = pickCell(fraction);
    signalCores.push({
      ...tileCenter(cell),
      collected: false
    });
  }

  batteries = [];
  for (let fraction of [0.42, 0.64]) {
    let cell = pickCell(fraction);
    batteries.push({
      ...tileCenter(cell),
      collected: false
    });
  }

  let monsterCell = pickCell(0.84);
  monsterStart = tileCenter(monsterCell);
}


// =====================================
// 플레이어 이동
// =====================================
function updatePlayer() {
  if (!reportMissingPlayer("updatePlayer")) return;

  let previousX = player.x;
  let previousY = player.y;
  let dx = 0;
  let dy = 0;

  if (keyIsDown(87) || keyIsDown(UP_ARROW)) dy -= 1;
  if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) dy += 1;
  if (keyIsDown(65) || keyIsDown(LEFT_ARROW)) dx -= 1;
  if (keyIsDown(68) || keyIsDown(RIGHT_ARROW)) dx += 1;

  // 대각선 이동 속도 보정
  if (dx !== 0 && dy !== 0) {
    dx *= 0.7071;
    dy *= 0.7071;
  }

  let frameScale = min(deltaTime, 40) / 16.67;

  let nextX = player.x + dx * player.speed * frameScale;
  let nextY = player.y + dy * player.speed * frameScale;

  if (canMoveTo(nextX, player.y)) {
    player.x = nextX;
  }

  if (canMoveTo(player.x, nextY)) {
    player.y = nextY;
  }

  let actualDX = player.x - previousX;
  let actualDY = player.y - previousY;
  playerIsMoving = dist(previousX, previousY, player.x, player.y) > 0.1;

  if (actualDX !== 0 || actualDY !== 0) {
    targetFlashlightAngle = atan2(actualDY, actualDX);
  }
}
function isBlockedTile(col, row) {
  if (
    col < 0 ||
    col >= COLS ||
    row < 0 ||
    row >= ROWS
  ) return true;

  return grid[row][col] === 1 || obstacleGrid[row][col] === 1;
}

function isWall(x, y) {
  let col = floor(x / TILE);
  let row = floor(y / TILE);
  return isBlockedTile(col, row);
}

function canMoveTo(x, y) {
  if (!reportMissingPlayer("canMoveTo")) return false;

  let r = player.radius;
  let diagonal = r * 0.70710678;

  return (
    !isWall(x - r, y) &&
    !isWall(x + r, y) &&
    !isWall(x, y - r) &&
    !isWall(x, y + r) &&
    !isWall(x - diagonal, y - diagonal) &&
    !isWall(x + diagonal, y - diagonal) &&
    !isWall(x - diagonal, y + diagonal) &&
    !isWall(x + diagonal, y + diagonal)
  );
}

function canMonsterMoveTo(x, y) {
  const radius = monster && Number.isFinite(monster.radius)
    ? monster.radius
    : CONFIG.monster.collisionRadius;
  const diagonal = radius * 0.70710678;
  return (
    !isWall(x - radius, y) &&
    !isWall(x + radius, y) &&
    !isWall(x, y - radius) &&
    !isWall(x, y + radius) &&
    !isWall(x - diagonal, y - diagonal) &&
    !isWall(x + diagonal, y - diagonal) &&
    !isWall(x - diagonal, y + diagonal) &&
    !isWall(x + diagonal, y + diagonal)
  );
}

function moveMonsterWithCollision(dx, dy) {
  const startX = monster.x;
  const startY = monster.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const substepLength = max(4, monster.radius * 0.45);
  const substeps = max(1, ceil(distance / substepLength));
  const stepX = dx / substeps;
  const stepY = dy / substeps;

  for (let i = 0; i < substeps; i++) {
    let moved = false;
    const nextX = monster.x + stepX;
    if (canMonsterMoveTo(nextX, monster.y)) {
      monster.x = nextX;
      moved = true;
    }
    const nextY = monster.y + stepY;
    if (canMonsterMoveTo(monster.x, nextY)) {
      monster.y = nextY;
      moved = true;
    }
    if (!moved) break;
  }

  return Math.hypot(monster.x - startX, monster.y - startY);
}


// =====================================
// 카메라
// =====================================

function updateCamera() {
  if (!reportMissingPlayer("updateCamera")) return;

  cameraX = constrain(
    player.x - width / (2 * CAMERA_ZOOM),
    0,
    max(0, worldWidth - width / CAMERA_ZOOM)
  );

  cameraY = constrain(
    player.y - height / (2 * CAMERA_ZOOM),
    0,
    max(0, worldHeight - height / CAMERA_ZOOM)
  );
}


// =====================================
// 아이템 획득
// =====================================

function getObjectiveTarget() {
  if (!reportMissingPlayer("getObjectiveTarget")) return null;
  if (collectedCores >= 3 && exitPoint) return exitPoint;
  let nearestCore = null;
  let nearestDistance = Infinity;
  for (let core of signalCores) {
    if (core.collected || !core) continue;
    let distance = dist(player.x, player.y, core.x, core.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestCore = core;
    }
  }
  return nearestCore || exitPoint;
}

function updatePickups() {
  if (!reportMissingPlayer("updatePickups")) return;

  for (let core of signalCores) {

    if (core.collected) continue;

    if (
      dist(player.x, player.y, core.x, core.y) < 22
    ) {

      core.collected = true;
      collectedCores++;
      playCoreSound();
 lastObjectiveProgressAt = millis();
 guidanceHintUntil = 0;
 if (collectedCores <= CONFIG.logs.length) {
   coreStoryText = CONFIG.logs[collectedCores - 1];
   coreStoryUntil = millis() + CONFIG.logTypeDurationMs;
 }
  playEvents.push({
    t: round((millis() - startTime) / 1000),
    label: "CORE " + collectedCores
  });
 if (currentPlayLog) {
   let elapsedMs = millis() - startTime;
   if (collectedCores === 1) {
     currentPlayLog["첫 코어까지 시간"] =
       round(elapsedMs / 100) / 10;
   }
   let previousMs = coreLogTimes.length
     ? coreLogTimes[coreLogTimes.length - 1]
     : 0;
   let intervalSeconds = (elapsedMs - previousMs) / 1000;
   if (collectedCores > 1) {
     currentPlayLog["코어 간 시간"].push(
       round(intervalSeconds * 10) / 10
     );
   }
   coreLogTimes.push(elapsedMs);
 }

      // 첫 번째 코어 획득 시 신호 잔상 예약
      if (collectedCores === 1) {
if (glimpseAttempts === 0 && glimpseOccurrences === 0) {
  glimpseScheduledAt = millis() + random(
    CONFIG.signal.glimpseMinFirstMs,
    CONFIG.signal.glimpseMaxFirstMs
  );
  glimpseDeadlineAt =
    glimpseScheduledAt + CONFIG.signal.glimpseRetryTimeoutMs;
}
      }
if (collectedCores === 3 && monster) {
  let monsterPath = findPath(
    monster.x,
    monster.y,
    player.x,
    player.y
  );
  let pathDistance = monsterPath.length - 1;
  if (pathDistance >= 15) {
    setMonsterState("HUNT", millis());
    monster.lastSeenPosition = { x: player.x, y: player.y };
    monster.lastSeenAt = millis();
    lastPathUpdate = millis();
  }
  try {
    if (HorrorAudio && HorrorAudio.setAlarm) {
      HorrorAudio.setAlarm(true);
    }
  } catch (_) {}
}
    }
  }

  for (let item of batteries) {

    if (item.collected) continue;

    if (
      dist(player.x, player.y, item.x, item.y) < 24
    ) {

      item.collected = true;

      batteryLevel = min(
        100,
batteryLevel + CONFIG.battery.packRecovery
      );
    HorrorAudio.playBatteryElectricity();
    }
  }
}


// =====================================
// 괴물 경로 탐색
// =====================================

function findPath(startX, startY, targetX, targetY) {

  let sx = constrain(floor(startX / TILE), 0, COLS - 1);
  let sy = constrain(floor(startY / TILE), 0, ROWS - 1);

  let tx = constrain(floor(targetX / TILE), 0, COLS - 1);
  let ty = constrain(floor(targetY / TILE), 0, ROWS - 1);

  if (isBlockedTile(sx, sy) || isBlockedTile(tx, ty)) return [];

  let startId = sy * COLS + sx;
  let targetId = ty * COLS + tx;

  let previous = new Int32Array(COLS * ROWS);
  previous.fill(-2);

  let queue = [startId];
  let head = 0;

  previous[startId] = -1;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  while (head < queue.length) {

    let id = queue[head++];

    if (id === targetId) break;

    let x = id % COLS;
    let y = floor(id / COLS);

    for (let [dx, dy] of dirs) {

      let nx = x + dx;
      let ny = y + dy;

      if (
        nx < 0 ||
        nx >= COLS ||
        ny < 0 ||
        ny >= ROWS
      ) continue;

      if (isBlockedTile(nx, ny)) continue;

      let nextId = ny * COLS + nx;

      if (previous[nextId] !== -2) continue;

      previous[nextId] = id;
      queue.push(nextId);
    }
  }

  if (previous[targetId] === -2) {
    return [];
  }

  let path = [];
  let current = targetId;

  while (current !== -1) {

    let x = current % COLS;
    let y = floor(current / COLS);

    path.push({
      x: (x + 0.5) * TILE,
      y: (y + 0.5) * TILE
    });

    current = previous[current];
  }

  path.reverse();

  return path;
}


// =====================================
function updateMonsterRhythm(now, monsterDistance, exposure) {
  const cfg = CONFIG.monster;
  let m = monster;

  if (m.lightFreezeUntil > now) {
    m.rhythmState = "LURK";
    return 0;
  }

  if (exposure >= cfg.lightFreezeExposure) {
    if (m.lightExposedSince === 0) m.lightExposedSince = now;
  } else {
    m.lightExposedSince = 0;
  }
  if (
    cfg.lightFreezeEnabled &&
    m.lightExposedSince > 0 &&
    now - m.lightExposedSince >= cfg.lightFreezeStartMs &&
    now >= m.lightFreezeCooldownUntil
  ) {
    m.lightFreezeUntil = now + cfg.lightFreezeDurationMs;
    m.lightFreezeCooldownUntil = now + cfg.lightFreezeCooldownMs;
    m.lightExposedSince = 0;
    m.rhythmState = "LURK";
    return 0;
  }

  if (m.state === "HUNT" && m.rhythmState === "LURK") {
    m.rhythmState = "STALK";
    m.stalkMoving = true;
  }

  let distanceInTiles = monsterDistance / TILE;
  let lurkNear = cfg.lurkDistanceNearTiles;
  let lurkFar = cfg.lurkDistanceFarTiles;
  if (
    m.state !== "HUNT" &&
    m.rhythmState === "STALK" &&
    distanceInTiles >= lurkNear &&
    distanceInTiles <= lurkFar &&
    now >= m.lurkCooldownUntil &&
    random() < 0.003
  ) {
    m.rhythmState = "LURK";
    m.lurkUntil = now + random(
      cfg.lurkDurationMinMs,
      cfg.lurkDurationMaxMs
    );
  }
  if (m.rhythmState === "LURK") {
    if (now >= m.lurkUntil) {
      m.rhythmState = "STALK";
      m.lurkCooldownUntil = now + cfg.lurkCooldownMs;
      m.stalkMoving = true;
      m.stalkMoveUntil = now + random(
        cfg.stalkMoveMinMs,
        cfg.stalkMoveMaxMs
      );
    } else {
      return 0;
    }
  }

  if (
    m.rhythmState !== "LUNGE" &&
    distanceInTiles <= cfg.lungeDistanceTiles &&
    exposure < cfg.lightFreezeExposure &&
    now >= m.lungeCooldownUntil
  ) {
    m.rhythmState = "LUNGE";
    m.lungeWarningUntil = now + cfg.lungeWarningMs;
    m.lungeUntil = m.lungeWarningUntil + random(
      cfg.lungeDurationMinMs,
      cfg.lungeDurationMaxMs
    );
    m.lungeCooldownUntil = now + cfg.lungeCooldownMs;
    try {
      if (HorrorAudio && HorrorAudio.playNoiseBurst) {
        HorrorAudio.playNoiseBurst(
          0.14,
          0.055,
          0,
          "bandpass",
          220,
          95
        );
      }
    } catch (_) {}
  }
  if (m.rhythmState === "LUNGE") {
    if (now < m.lungeWarningUntil) return 0;
    if (now >= m.lungeUntil) {
      m.rhythmState = "STALK";
      m.stalkMoving = true;
      m.stalkMoveUntil = now + random(
        cfg.stalkMoveMinMs,
        cfg.stalkMoveMaxMs
      );
      return 0;
    }
    return cfg.lungeSpeedMax;
  }

  if (m.state === "HUNT") {
    m.rhythmState = "STALK";
    m.stalkMoving = true;
    return lerp(
      cfg.speedScaleCalm,
      cfg.speedScaleTense,
      fearLevel
    );
  }

  m.rhythmState = "STALK";
  if (m.stalkMoving && now >= m.stalkMoveUntil) {
    m.stalkMoving = false;
    let stopDuration = lerp(
      cfg.stalkStopMaxMs,
      cfg.stalkStopMinMs,
      fearLevel
    );
    m.rhythmUntil = now + stopDuration;
  } else if (!m.stalkMoving && now >= m.rhythmUntil) {
    m.stalkMoving = true;
    m.stalkMoveUntil = now + random(
      cfg.stalkMoveMinMs,
      cfg.stalkMoveMaxMs
    );
  }
  if (!m.stalkMoving) return 0;

  return lerp(
    cfg.speedScaleCalm,
    cfg.speedScaleTense,
    fearLevel
  );
}

// 괴물 이동
// =====================================

function updateMonster() {
  if (!reportMissingPlayer("updateMonster")) return;
    if (!monsterActive || millis() < monsterStunnedUntil) return;

    const now = millis();
    const monsterDistance = dist(player.x, player.y, monster.x, monster.y);
    const monsterHasSight = hasLineOfSightToMonster();
    const canDetectPlayer =
  monsterDistance <= getMonsterDetectionRadius() &&
  (
        monsterHasSight ||
        (playerIsMoving && monsterDistance <= TILE * 4)
  );

    if (monster.state === "PATROL") {
  if (fearLevel >= FEAR_CONFIG.highFearThreshold) {
        if (highFearSince === 0) highFearSince = now;
        if (
            now - highFearSince >= FEAR_CONFIG.highFearDurationMs &&
            now >= monsterRestUntil
        ) {
            monsterRestUntil = now + FEAR_CONFIG.highFearRestMs;
            highFearSince = 0;
        }
  } else {
        highFearSince = 0;
  }
  if (now < monsterRestUntil && !canDetectPlayer) return;
    }

    if (monster.state === "PATROL" && canDetectPlayer) {
  setMonsterState("DETECT", now);
  monster.stateUntil = now + CONFIG.monster.detectionPauseMs;
  monster.lastSeenPosition = { x: player.x, y: player.y };
  monster.lastSeenAt = now;
  monster.patrolTarget = null;
  monster.path = [];
  if (HorrorAudio.started) {
        HorrorAudio.duckFor(950, 0.16);
        HorrorAudio.playDetectionCue();
  }
    }

    if (monster.state === "DETECT") {
  if (canDetectPlayer) {
        monster.lastSeenPosition = { x: player.x, y: player.y };
        monster.lastSeenAt = now;
  }
  if (now >= monster.stateUntil) {
        setMonsterState("TRANSFORM", now);
        monster.stateUntil = now + CONFIG.monster.transformDurationMs;
  }
  return;
    }

    if (monster.state === "TRANSFORM") {
  if (canDetectPlayer) {
        monster.lastSeenPosition = { x: player.x, y: player.y };
        monster.lastSeenAt = now;
  }
  if (now >= monster.stateUntil) {
        setMonsterState("HUNT", now);
        monster.stateUntil = 0;
        HorrorAudio.setAlarm(true);
  }
  return;
    }

    if (monster.state === "HUNT") {
  if (canDetectPlayer) {
        monster.lastSeenPosition = { x: player.x, y: player.y };
        monster.lastSeenAt = now;
  } else if (now - monster.lastSeenAt >= CONFIG.monster.lostSightMs) {
        setMonsterState("INVESTIGATE", now);
        monster.investigateTarget = monster.lastSeenPosition
            ? { x: monster.lastSeenPosition.x, y: monster.lastSeenPosition.y }
            : { x: monster.x, y: monster.y };
        monster.investigateWaitUntil = 0;
  }
    }

    if (monster.state === "INVESTIGATE") {
  if (canDetectPlayer) {
        setMonsterState("HUNT", now);
        monster.lastSeenPosition = { x: player.x, y: player.y };
        monster.lastSeenAt = now;
        monster.investigateTarget = null;
        monster.investigateWaitUntil = 0;
  } else if (
        monster.investigateWaitUntil > 0 &&
        now >= monster.investigateWaitUntil
  ) {
        setMonsterState("PATROL", now);
        monster.patrolTarget = null;
        monster.patrolWaitUntil = now;
        monster.patrolRetryAt = 0;
        monster.investigateTarget = null;
        HorrorAudio.setAlarm(false);
  }
    }

    let destination = null;
    if (monster.state === "PATROL") {
  if (
        monster.patrolTarget &&
        dist(monster.x, monster.y, monster.patrolTarget.x, monster.patrolTarget.y) <
            TILE * 0.4
  ) {
        monster.patrolTarget = null;
        monster.patrolWaitUntil = now + random(1000, 3000);
        monster.path = [];
  }

  if (
        !monster.patrolTarget &&
        now >= monster.patrolWaitUntil &&
        now >= monster.patrolRetryAt
  ) {
        monster.patrolTarget = chooseMonsterPatrolTarget();
        if (monster.patrolTarget) {
            monster.patrolWaitUntil = 0;
            lastPathUpdate = now - 450;
        } else {
            monster.patrolRetryAt = now + 500;
        }
  }
  destination = monster.patrolTarget;
    } else if (monster.state === "HUNT") {
  destination = monster.lastSeenPosition;
    } else if (monster.state === "INVESTIGATE") {
  destination = monster.investigateTarget;
  if (
        destination &&
        dist(monster.x, monster.y, destination.x, destination.y) < TILE * 0.4
  ) {
        monster.path = [];
        if (monster.investigateWaitUntil === 0) {
            monster.investigateWaitUntil = now + random(3000, 5000);
        }
        destination = null;
  }
    }

    const pathInterval = monster.state === "HUNT"
  ? 350
  : lerp(800, 300, fearLevel);
    if (destination) {
  const targetCol = floor(destination.x / TILE);
  const targetRow = floor(destination.y / TILE);
  const targetChanged =
        monster.pathTargetCol !== targetCol ||
        monster.pathTargetRow !== targetRow;
  const retryReady = monster.path.length === 0 && now >= monster.pathRetryAt;
  if (
        targetChanged ||
        (now - lastPathUpdate >= pathInterval && now >= monster.pathRetryAt) ||
        retryReady
  ) {
        monster.path = findPath(
            monster.x,
            monster.y,
            destination.x,
            destination.y
        );
        monster.pathTargetCol = targetCol;
        monster.pathTargetRow = targetRow;
        lastPathUpdate = now;
        monster.pathRetryAt = monster.path.length ? 0 : now + 500;

        if (!monster.path.length && monster.state === "INVESTIGATE") {
            setMonsterState("PATROL", now);
            monster.investigateTarget = null;
            monster.patrolTarget = null;
            monster.patrolWaitUntil = now;
            monster.patrolRetryAt = 0;
        }
  }
    }

    let moveTarget = null;
    if (monster.path.length > 1) {
  let waypoint = monster.path[1];
  if (
        dist(monster.x, monster.y, waypoint.x, waypoint.y) <=
        monster.radius * 0.45
  ) {
        monster.path.shift();
        waypoint = monster.path[1] || null;
  }
  moveTarget = waypoint;
    } else if (monster.path.length === 1 && destination) {
  moveTarget = destination;
    }

    if (moveTarget && now >= monster.nextMotionAt) {
  const dx = moveTarget.x - monster.x;
  const dy = moveTarget.y - monster.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  if (distance > 2) {
        monster.poseTwitch = random(-3.2, 3.2);
        monster.poseLean = random(-0.15, 0.15);

        const elapsed = monster.lastMotionAt > 0
            ? min(now - monster.lastMotionAt, 180)
            : 80;
        const frameScale = max(elapsed, 16.67) / 16.67;
        const monsterExposure = getMonsterLightExposure();
        let speedScale = updateMonsterRhythm(
            now,
            monsterDistance,
            monsterExposure
        );
        if (monster.flinchBoostUntil && now < monster.flinchBoostUntil) {
            speedScale *= 1.12;
        }
        const phase = getMonsterPhase();
        speedScale = min(
            speedScale,
            FEAR_CONFIG.monsterMaxSpeedScale,
            phase.speedCap
        );
        if (speedScale > 0) {
            const step = min(monster.speed * speedScale * frameScale, distance);
            const movedDistance = moveMonsterWithCollision(
                (dx / distance) * step,
                (dy / distance) * step
            );
            if (movedDistance < 0.1) {
                monster.path = [];
                monster.pathRetryAt = now + 200;
                lastPathUpdate = now;
            }
        }

        monster.lastMotionAt = now;
        monster.nextMotionAt = now + random(65, 115);
  }
    }

    if (
  dist(monster.x, monster.y, player.x, player.y) <
  monster.radius + player.radius
    ) {
  gameEnded = true;
  gameResult = "caught";
  endedAtMs = millis();
  gameScreen = "RESULT";
  resultStartedAt = millis();
  finishPlayLog("caught");
  caughtShakeUntil = millis() + 700;
  HorrorAudio.stopFade(0.8);
    }
}

function setMonsterState(state, now) {
  if (state === "HUNT" && monster.state !== "HUNT") {
    huntEntryCount++;
    playEvents.push({
      t: round((now - startTime) / 1000),
      label: "HUNT"
    });
  }
  monster.state = state;
  if (state !== "PATROL") highFearSince = 0;
  monster.stateEnteredAt = now;
  monster.stateUntil = 0;
  monster.path = [];
  monster.pathTargetCol = null;
  monster.pathTargetRow = null;
  monster.pathRetryAt = 0;
  monster.lastMotionAt = now;
  monster.nextMotionAt = now;
  lastPathUpdate = now - 450;
}

function chooseMonsterPatrolTarget() {
  if (collectedCores >= 2 && random() < CONFIG.monster.ambushChance) {
    let nextTarget = null;
    if (collectedCores >= 3) {
      nextTarget = exitPoint;
    } else {
      let nearestDistance = Infinity;
      for (let core of signalCores) {
        if (core.collected) continue;
        let distance = dist(player.x, player.y, core.x, core.y);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nextTarget = core;
        }
      }
    }
    if (nextTarget) {
      for (let attempt = 0; attempt < 48; attempt++) {
        let col = floor(random(1, COLS - 1));
        let row = floor(random(1, ROWS - 1));
        if (isBlockedTile(col, row) || isWall(
          (col + 0.5) * TILE,
          (row + 0.5) * TILE
        )) continue;
        let candidate = {
          x: (col + 0.5) * TILE,
          y: (row + 0.5) * TILE
        };
        let targetDistanceTiles =
          dist(candidate.x, candidate.y, nextTarget.x, nextTarget.y) / TILE;
        if (
          targetDistanceTiles < 6 ||
          targetDistanceTiles > 10
        ) continue;
        let playerPath = findPath(player.x, player.y, candidate.x, candidate.y);
        let pathDistance = playerPath.length - 1;
        if (pathDistance >= 10 && pathDistance <= 25) {
          return candidate;
        }
      }
    }
  }
  for (let attempt = 0; attempt < 48; attempt++) {
    let col = floor(random(1, COLS - 1));
    let row = floor(random(1, ROWS - 1));
    if (isBlockedTile(col, row)) continue;

    let target = {
      x: (col + 0.5) * TILE,
      y: (row + 0.5) * TILE
    };
    let playerPath = findPath(
      player.x,
      player.y,
      target.x,
      target.y
    );
    let pathDistance = playerPath.length - 1;
    if (pathDistance >= 10 && pathDistance <= 25) {
      return target;
    }
  }

  return null;
}

function getMonsterCircleRadius() {
  const circleRadiusScale = CIRCLE_FEAR_MODULATION_ENABLED
    ? 1 - constrain(fearLevel, 0, 1) * DARK_CONFIG.fearRadiusShrink
    : 1;
  const bpm = Number.isFinite(currentBPM) && currentBPM > 0
    ? currentBPM
    : 78;
  const heartbeatPulse = CIRCLE_HEARTBEAT_PULSE_ENABLED
    ? sin(millis() * bpm * TWO_PI / 60000) *
      DARK_CONFIG.heartbeatPulseAmplitude
    : 0;
  let radius = batteryLevel <= 30
    ? LOW_BATTERY_CIRCLE_RADIUS
    : CIRCLE_RADIUS;
  return radius * circleRadiusScale * (1 + heartbeatPulse);
}

function getMonsterLightExposure() {
  if (!BEAM_ENABLED || !monsterActive || !player || !monster) return 0;
  if (!hasLineOfSightToMonster()) return 0;

  let dx = monster.x - player.x;
  let dy = monster.y - player.y;
  let distance = sqrt(dx * dx + dy * dy);
  let beamRange = FLASHLIGHT_BEAM_RANGE_TILES * TILE;
  if (distance > beamRange) {
    return 0;
  }

  let angleToMonster = atan2(dy, dx);
  let angleDifference = abs(atan2(
    sin(angleToMonster - flashlightAngle),
    cos(angleToMonster - flashlightAngle)
  ));
  let beamExposure = 0;
  if (angleDifference <= FLASHLIGHT_BEAM_HALF_ANGLE) {
    let distancePart = 1 - constrain(distance / beamRange, 0, 1);
    let anglePart = 1 - constrain(
      angleDifference / FLASHLIGHT_BEAM_HALF_ANGLE,
      0,
      1
    );
    beamExposure = distancePart * (0.35 + anglePart * 0.65);
  }
  let circleRadius = getMonsterCircleRadius();
  let circleExposure = distance < circleRadius
    ? Math.pow(1 - distance / circleRadius, 0.8) *
      CONFIG.monster.circleExposureWeight
    : 0;
  return constrain(max(beamExposure, circleExposure), 0, 1);
}

function getCardinalFacingAngle() {
  let options = [0, HALF_PI, PI, -HALF_PI];
  let closest = options[0];
  let smallest = 10;
  for (let option of options) {
    let difference = abs(atan2(
      sin(option - flashlightAngle),
      cos(option - flashlightAngle)
    ));
    if (difference < smallest) {
      smallest = difference;
      closest = option;
    }
  }
  return closest;
}

function findGlimpsePosition() {
  if (!player) return null;
  let playerCol = floor(player.x / TILE);
  let playerRow = floor(player.y / TILE);
  let angleOffsets = [-15, -10, -5, 0, 5, 10, 15];
  let maxWorldDistance =
    FLASHLIGHT_BEAM_RANGE_TILES * TILE - 24;

  for (let distanceTiles = 6; distanceTiles >= 5; distanceTiles--) {
    for (let degrees of angleOffsets) {
      let angle = flashlightAngle + radians(degrees);
      let worldX = player.x + cos(angle) * distanceTiles * TILE;
      let worldY = player.y + sin(angle) * distanceTiles * TILE;
      if (dist(player.x, player.y, worldX, worldY) > maxWorldDistance) {
        worldX = player.x + cos(angle) * maxWorldDistance;
        worldY = player.y + sin(angle) * maxWorldDistance;
      }
      let col = floor(worldX / TILE);
      let row = floor(worldY / TILE);
      if (
        col < 0 ||
        row < 0 ||
        col >= COLS ||
        row >= ROWS ||
        grid[row][col] !== 0 ||
        obstacleGrid[row][col] !== 0
      ) continue;
      if (!hasClearLineFromPoint(
        player.x,
        player.y,
        worldX,
        worldY
      )) continue;
      let position = tileCenter({ x: col, y: row });
      if (getGlimpseExposure(position) > 0) {
        return position;
      }
    }
  }
  return null;
}

function getGlimpseExposure(position) {
  if (!position) return 0;
  let dx = position.x - player.x;
  let dy = position.y - player.y;
  let distance = sqrt(dx * dx + dy * dy);
  if (distance > FLASHLIGHT_BEAM_RANGE_TILES * TILE) return 0;
  let angleToPosition = atan2(dy, dx);
  let angleDifference = abs(atan2(
    sin(angleToPosition - flashlightAngle),
    cos(angleToPosition - flashlightAngle)
  ));
  if (
    angleDifference <= FLASHLIGHT_BEAM_HALF_ANGLE &&
    hasClearLineFromPoint(player.x, player.y, position.x, position.y)
  ) {
    return 1;
  }
  return 0;
}

function hasClearLineFromPoint(startX, startY, endX, endY) {
  let distance = dist(startX, startY, endX, endY);
  let angle = atan2(endY - startY, endX - startX);
  for (let step = 8; step < distance - 8; step += 8) {
    if (isWall(
      startX + cos(angle) * step,
      startY + sin(angle) * step
    )) return false;
  }
  return true;
}

function endGlimpse(now) {
  if (!glimpseActive) return;
  glimpseActive = false;
  glimpsePosition = null;
  glimpseLostHudUntil = now + CONFIG.signal.glimpseLostHudMs;
  try {
    if (HorrorAudio && HorrorAudio.playGlimpseStatic) {
      HorrorAudio.playGlimpseStatic();
    }
  } catch (_) {}

  if (glimpseOccurrences < CONFIG.signal.glimpseMaxOccurrences) {
    glimpseScheduledAt = now + random(
      CONFIG.signal.glimpseMinFirstMs,
      CONFIG.signal.glimpseMaxFirstMs
    );
    glimpseDeadlineAt =
      glimpseScheduledAt + CONFIG.signal.glimpseRetryTimeoutMs;
  } else {
    glimpseScheduledAt = 0;
  }
}

function updateGlimpse(now) {
  if (glimpseActive) {
    let exposure = getGlimpseExposure(glimpsePosition);
    let distanceToPlayer = dist(
      player.x,
      player.y,
      glimpsePosition.x,
      glimpsePosition.y
    );
    let aimDifference = abs(atan2(
      sin(flashlightAngle - glimpseAimAngle),
      cos(flashlightAngle - glimpseAimAngle)
    ));
    if (
      now >= glimpseEndsAt ||
      distanceToPlayer <= TILE * CONFIG.signal.glimpseCloseTiles ||
      aimDifference > radians(18)
    ) {
      endGlimpse(now);
    } else if (exposure <= 0) {
      endGlimpse(now);
    }
    return;
  }

  if (
    glimpseScheduledAt <= 0 ||
    now < glimpseScheduledAt
  ) return;

  if (glimpseDeadlineAt > 0 && now >= glimpseDeadlineAt) {
    if (glimpseOccurrences < CONFIG.signal.glimpseMaxOccurrences) {
      glimpseScheduledAt = now + random(
        CONFIG.signal.glimpseMinFirstMs,
        CONFIG.signal.glimpseMaxFirstMs
      );
      glimpseDeadlineAt =
        glimpseScheduledAt + CONFIG.signal.glimpseRetryTimeoutMs;
    } else {
      glimpseScheduledAt = 0;
      glimpseDeadlineAt = 0;
    }
    return;
  }

  if (
    glimpseRetryAt > 0 &&
    now < glimpseRetryAt
  ) return;

  let position = findGlimpsePosition();
  if (!position) {
    glimpseRetryAt = now + CONFIG.signal.glimpseRetryMs;
    return;
  }
  if (getGlimpseExposure(position) <= 0) {
    glimpseRetryAt = now + CONFIG.signal.glimpseRetryMs;
    return;
  }

  glimpseActive = true;
  glimpsePosition = position;
  glimpseStartedAt = now;
  glimpseEndsAt = now + CONFIG.signal.glimpseActiveMs;
  glimpseAimAngle = flashlightAngle;
  glimpseOccurrences++;
  glimpseAttempts++;
  playEvents.push({
    t: round((now - startTime) / 1000),
    label: "GLIMPSE"
  });
  glimpseRetryAt = 0;
  glimpseDeadlineAt = 0;
  glimpseLostHudUntil = 0;
}

function updateSignalDistortion(now) {
  let target = 0;
  if (monsterActive && monster) {
    let monsterDistance = dist(player.x, player.y, monster.x, monster.y);
    let farDistance = TILE * CONFIG.signal.distortionFarTiles;
    let nearDistance = TILE * CONFIG.signal.distortionNearTiles;
    target = 1 - constrain(
      (monsterDistance - nearDistance) / (farDistance - nearDistance),
      0,
      1
    );
  }
  let alpha = target > distortion ? 0.08 : 0.04;
  distortion = lerp(distortion, target, alpha);
  distortion = constrain(distortion, 0, 1);
}

function isMonsterInFlashlight() {
  if (!BEAM_ENABLED || !monsterActive || !player) return false;

  let dx = monster.x - player.x;
  let dy = monster.y - player.y;
  let monsterDistance = sqrt(dx * dx + dy * dy);
  let beamRange = FLASHLIGHT_BEAM_RANGE_TILES * TILE;
  if (monsterDistance > beamRange) return false;

  let angleToMonster = atan2(dy, dx);
  let angleDifference = abs(atan2(
    sin(angleToMonster - flashlightAngle),
    cos(angleToMonster - flashlightAngle)
  ));
  if (angleDifference > FLASHLIGHT_BEAM_HALF_ANGLE) return false;

  return hasLineOfSightToMonster();
}

function hasLineOfSightToMonster() {
  if (!monsterActive || !player) return false;

  let dx = monster.x - player.x;
  let dy = monster.y - player.y;
  let monsterDistance = sqrt(dx * dx + dy * dy);
  let angleToMonster = atan2(dy, dx);
  let rayX = cos(angleToMonster);
  let rayY = sin(angleToMonster);
  for (let distance = 8; distance < monsterDistance - 8; distance += 8) {
    if (isWall(player.x + rayX * distance, player.y + rayY * distance)) {
      return false;
    }
  }

  return true;
}

function getMonsterPhase() {
  let cores = constrain(collectedCores, 1, 3);
  for (let i = CONFIG.monster.phases.length - 1; i >= 0; i--) {
    if (cores >= CONFIG.monster.phases[i].cores) {
      return CONFIG.monster.phases[i];
    }
  }
  return CONFIG.monster.phases[0];
}

function getMonsterDetectionRadius() {
let phase = getMonsterPhase();
let baseRadius = lerp(TILE * 9, TILE * 15, fearLevel);
  return baseRadius * lerp(
    1,
    FEAR_CONFIG.monsterDetectionMaxScale,
    fearLevel
) * phase.detectScale;
}


// =====================================
// 시설 맵 그리기
// =====================================

function drawMap(fullMap) {
  let startCol = fullMap ? 0 : max(0, floor(cameraX / TILE) - 1);
  let endCol = fullMap
    ? COLS - 1
    : min(COLS - 1, ceil((cameraX + width / CAMERA_ZOOM) / TILE) + 1);
  let startRow = fullMap ? 0 : max(0, floor(cameraY / TILE) - 1);
  let endRow = fullMap
    ? ROWS - 1
    : min(ROWS - 1, ceil((cameraY + height / CAMERA_ZOOM) / TILE) + 1);

  for (let y = startRow; y <= endRow; y++) {
    for (let x = startCol; x <= endCol; x++) {

      let px = x * TILE;
      let py = y * TILE;

      if (grid[y][x] === 1) {
        drawWall(px, py, x, y);
      } else {
        drawFloor(px, py, x, y);
      }
    }
  }

  drawFacilityProps();
}

function drawFloor(x, y, col, row) {

  let variation = (col * 13 + row * 7) % 5;
  let brightness = DARK_CONFIG.tileBrightness;
  let roomId = roomIdGrid[row][col];
  let tint = roomId >= 0 ? ROOM_FLOOR_TINTS[roomId] : [0, 0, 0];

  noStroke();

  fill(
    (32 + variation * 2 + tint[0]) * brightness,
    (39 + variation * 2 + tint[1]) * brightness,
    (43 + variation * 2 + tint[2]) * brightness
  );

  rect(x, y, TILE, TILE);

  stroke(58 * brightness, 64 * brightness, 68 * brightness, 150);
  strokeWeight(1);

  line(x, y, x + TILE, y);
  line(x, y, x, y + TILE);

  noStroke();

  fill(12 * brightness, 15 * brightness, 18 * brightness, 100);

  let markX = x + 10 + (col * 17 % 30);
  let markY = y + 10 + (row * 11 % 30);

  ellipse(markX, markY, 8, 3);

  // 바닥의 배수구
  if ((col * 7 + row * 11) % 37 === 0) {

    fill(14 * brightness, 17 * brightness, 19 * brightness);
    rect(x + 13, y + 18, 29, 16);

    stroke(65 * brightness, 70 * brightness, 72 * brightness);
    strokeWeight(1);

    for (let i = 0; i < 4; i++) {
      line(
        x + 17 + i * 7,
        y + 20,
        x + 17 + i * 7,
        y + 32
      );
    }
  }
}

function drawFacilityProps() {
  for (let prop of facilityProps) {
    let x = prop.x * TILE;
    let y = prop.y * TILE;
    let w = prop.width * TILE;
    let h = prop.height * TILE;

    push();
    noStroke();
    if (prop.type === "crate") {
      fill(42, 43, 42);
      rect(x + 3, y + 3, w - 6, h - 6);
      stroke(82, 77, 68);
      strokeWeight(2);
      noFill();
      rect(x + 7, y + 7, w - 14, h - 14);
      line(x + 9, y + 9, x + w - 9, y + h - 9);
    } else if (prop.type === "console") {
      fill(38, 43, 43);
      rect(x + 5, y + 3, w - 10, h - 6);
      stroke(76, 84, 82);
      strokeWeight(2);
      noFill();
      rect(x + 9, y + 7, w - 18, h - 14);
      noStroke();
      fill(86, 92, 82, 130);
      rect(x + 14, y + 12, max(5, w - 28), 5);
    } else {
      fill(48, 47, 42);
      rect(x + 5, y + 5, w - 10, h - 10);
      stroke(88, 82, 70);
      strokeWeight(2);
      line(x + 8, y + h / 2, x + w - 8, y + h / 2);
    }
    pop();
  }
}

function drawWall(x, y, col, row) {

  let brightness = DARK_CONFIG.tileBrightness;
  noStroke();

  fill(64 * brightness, 76 * brightness, 82 * brightness);
  rect(x, y, TILE, TILE);

  fill(48 * brightness, 59 * brightness, 65 * brightness);
  rect(x + 4, y + 4, TILE - 8, TILE - 8);

  stroke(108 * brightness, 116 * brightness, 122 * brightness);
  strokeWeight(1);
  noFill();

  rect(x + 5, y + 5, TILE - 10, TILE - 10);

  noStroke();
  fill(110 * brightness, 115 * brightness, 118 * brightness);

  circle(x + 10, y + 10, 3);
  circle(x + TILE - 10, y + 10, 3);
  circle(x + 10, y + TILE - 10, 3);
  circle(x + TILE - 10, y + TILE - 10, 3);

  // 일부 벽의 경고 표시
  if ((col * 3 + row * 5) % 13 === 0) {

    fill(135 * brightness, 93 * brightness, 42 * brightness);
    rect(x + 15, y + 15, TILE - 30, 5);

    fill(205 * brightness, 155 * brightness, 65 * brightness);
    rect(x + 15, y + 24, TILE - 30, 3);
  }
}


// =====================================
// 신호 코어와 배터리
// =====================================

function drawItems() {

  // 출구
  push();

  translate(exitPoint.x, exitPoint.y);

  rectMode(CENTER);

  noStroke();

  fill(
    collectedCores >= 3
      ? color(15, 80, 48)
      : color(75, 25, 22)
  );

  rect(0, 0, 34, 42, 3);

  noFill();

  stroke(
    collectedCores >= 3
      ? color(80, 245, 145)
      : color(180, 70, 55)
  );

  strokeWeight(2);

  rect(0, 0, 29, 38, 2);

  noStroke();

  fill(collectedCores >= 3 ? 100 : 190, 220, 120);
  circle(8, 0, 4);

  fill(220);
  textAlign(CENTER);
  textSize(9);
  text("EXIT", 0, -30);

  pop();


  // 신호 코어
  for (let core of signalCores) {

    if (core.collected) continue;

    let pulse = sin(frameCount * 0.07) * 3;
    let pulseCycle = (millis() % 3000) / 3000;
    let pulseSize = 20 + pulseCycle * 92;
    let pulseAlpha = 150 * (1 - pulseCycle);

    push();
    translate(core.x, core.y);

    noFill();
    stroke(60, 235, 210, pulseAlpha);
    strokeWeight(2);
    circle(0, 0, pulseSize);

    stroke(40, 230, 200, 150);
    strokeWeight(2);

    circle(0, 0, 27 + pulse);

    noStroke();

    fill(30, 115, 105);
    circle(0, 0, 16);

    fill(120, 255, 220);
    circle(0, 0, 7);

    pop();
  }


  // 배터리 팩
  for (let item of batteries) {

    if (item.collected) continue;

    push();
    translate(item.x, item.y);

    rectMode(CENTER);

    fill(20, 60, 85);
    stroke(70, 180, 240);
    strokeWeight(2);

    rect(0, 0, 20, 27, 3);

    noStroke();
    fill(110, 220, 255);

    rect(0, -16, 8, 4);

    fill(120, 230, 255);
    rect(0, 0, 6, 12);

    pop();
  }
}


// =====================================
// 플레이어 그리기
// =====================================

function drawPlayer() {
  if (!reportMissingPlayer("drawPlayer")) return;

  push();

  noStroke();

  fill(0, 0, 0, 150);
  ellipse(
    player.x + 3,
    player.y + 5,
    24,
    13
  );

  fill(190, 205, 210);
  circle(player.x, player.y, 19);

  fill(60, 75, 80);
  circle(player.x, player.y, 11);

  fill(240, 245, 240);
  circle(player.x + 2, player.y - 2, 4);

  pop();
}


// =====================================
// 괴물 그리기
// =====================================

function drawGlimpseMonster(now) {
  if (!reportMissingPlayer("drawGlimpseMonster")) return;
  if (!glimpseActive || !glimpsePosition) return;
  let exposure = getGlimpseExposure(glimpsePosition);
  if (exposure <= 0) return;
  let cfg = CONFIG.monster;
  let alpha = 150 + exposure * 95;

  push();
  translate(glimpsePosition.x, glimpsePosition.y);
  rotate(atan2(player.y - glimpsePosition.y, player.x - glimpsePosition.x));
  stroke(255, 58, 52, alpha);
  strokeWeight(max(2.5, cfg.limbWidth * 0.2));
  fill(cfg.bodyColor[0], cfg.bodyColor[1], cfg.bodyColor[2], alpha);
  ellipse(0, 0, cfg.bodyWidth * 1.18, cfg.bodyHeight);

  for (let pair = 0; pair < 3; pair++) {
    let shoulderX = cfg.bodyWidth * (0.32 - pair * 0.24);
    let armLength = cfg.bodyHeight * (pair === 0 ? 5.2 : 3.8);
    for (let side of [-1, 1]) {
      let shoulderY = side * cfg.bodyHeight * 0.2;
      let elbowX = shoulderX + (pair === 0 ? armLength * 0.16 : 0);
      let elbowY = shoulderY + side * armLength * 0.56;
      let endX = elbowX + (pair === 0 ? armLength * 0.28 : -armLength * 0.1);
      let endY = shoulderY + side * armLength;
      noFill();
      stroke(24, 2, 7, alpha);
      strokeWeight(cfg.limbWidth + 3);
      bezier(
        shoulderX, shoulderY,
        shoulderX + armLength * 0.18, shoulderY + side * armLength * 0.28,
        elbowX - armLength * 0.12, elbowY - side * armLength * 0.12,
        endX, endY
      );
      stroke(218, 34, 42, alpha);
      strokeWeight(cfg.limbWidth);
      bezier(
        shoulderX, shoulderY,
        shoulderX + armLength * 0.18, shoulderY + side * armLength * 0.28,
        elbowX - armLength * 0.12, elbowY - side * armLength * 0.12,
        endX, endY
      );
      noStroke();
      fill(
        cfg.extremityColor[0],
        cfg.extremityColor[1],
        cfg.extremityColor[2],
        alpha
      );
      circle(endX, endY, cfg.limbWidth * 1.7);
    }
  }

  let headForward = cfg.bodyWidth * 0.72;
  noStroke();
  fill(cfg.headColor[0], cfg.headColor[1], cfg.headColor[2], alpha);
  circle(headForward, 0, cfg.headRadius * 2);
  let pulse = (now - glimpseStartedAt) % 220;
  if (pulse > 140) {
    drawingContext.save();
    drawingContext.shadowColor = "rgba(255, 236, 214, 0.9)";
    drawingContext.shadowBlur = MONSTER_FX.eyeGlowBlur;
    fill(cfg.eyeColor[0], cfg.eyeColor[1], cfg.eyeColor[2], 255);
    circle(headForward + cfg.headRadius * 0.28,
      -cfg.headRadius * 0.38, cfg.eyeRadius);
    circle(headForward + cfg.headRadius * 0.28,
      cfg.headRadius * 0.38, cfg.eyeRadius);
    drawingContext.restore();
  }
  pop();
}

function drawMonsterLegacy() {
  if (!reportMissingPlayer("drawMonsterLegacy")) return;

  if (!monsterActive) return;

  let now = millis();
  let developerViewActive =
    developerMode && gameScreen === "PLAYING";
  let monsterDistance = dist(player.x, player.y, monster.x, monster.y);
  let monsterInLight = isMonsterInFlashlight();
  let state = getMonsterFxState(now);
  if (state.lastAnimationFrame !== frameCount) {
    updateMonsterFxState(state, now);
    state.lastAnimationFrame = frameCount;
  }

  if (!monsterInLight && !developerViewActive) {
    if (state.exposedSince !== null) {
      state.exposedSince = null;
    }
    return;
  }

  if (!developerViewActive && state.exposedSince === null) {
    state.exposedSince = now;
  }

  let overexposed = !developerViewActive &&
    state.exposedSince !== null &&
    now - state.exposedSince >= MONSTER_FX.exposureLimitMs;
  let detailTier = developerViewActive
    ? 2
    : monsterDistance <= TILE * MONSTER_FX.nearDistanceTiles
      ? 2
      : monsterDistance <= TILE * MONSTER_FX.farDistanceTiles
        ? 1
        : 0;
  let bodyAlpha = [120, 190, 242][detailTier];
  if (overexposed) bodyAlpha *= 0.92;

  if (now >= state.nextEyeBlinkAt) {
    state.eyesOffUntilFrame = frameCount +
      floor(random(
        MONSTER_FX.eyeOffMinFrames,
        MONSTER_FX.eyeOffMaxFrames + 1
      ));
    state.nextEyeBlinkAt = now + random(
      MONSTER_FX.eyeBlinkMinMs,
      MONSTER_FX.eyeBlinkMaxMs
    );
  }
  let eyesVisible = frameCount >= state.eyesOffUntilFrame;
  let bodyLength = MONSTER_FX.bodyLength;
  let huntPrep = monster.state === "HUNT"
    ? constrain(
      1 - (now - state.modeEnteredAt) / MONSTER_FX.huntPrepMs,
      0,
      1
    )
    : 0;
  let huntSurge = monster.state === "HUNT" ? state.huntSurge : 0;
  let bodyRotation = state.bodyAngle + HALF_PI + state.bodyRoll;
  let twitch = state.microRoll + (monster.poseTwitch || 0) * 0.12;
  let limbAlpha = bodyAlpha * (detailTier === 0 ? 0.58 : 0.86);
  let crouch = 0.035 +
    state.movementStrength * 0.055 +
    huntPrep * 0.13 +
    huntSurge * 0.07;

  push();
  translate(
    monster.x + state.microX,
    monster.y + state.microY + state.visualBob
  );
  rotate(bodyRotation);
  scale(1 + crouch * 0.3, 1 - crouch);

  noStroke();
  fill(0, 0, 1, bodyAlpha * 0.48);
  ellipse(1, bodyLength * 0.08, 26, bodyLength * 0.92);

  let limbs = state.limbs;
  let gaitSpeedScale = monster.state === "HUNT" ? 1.35 : 1;
  let armLeft = getMonsterLimbPose(
    limbs[0], state.gaitPhase, state.movementStrength, gaitSpeedScale, true
  );
  let armRight = getMonsterLimbPose(
    limbs[1], state.gaitPhase, state.movementStrength, gaitSpeedScale, true
  );
  let legLeft = getMonsterLimbPose(
    limbs[2], state.gaitPhase, state.movementStrength, gaitSpeedScale, false
  );
  let legRight = getMonsterLimbPose(
    limbs[3], state.gaitPhase, state.movementStrength, gaitSpeedScale, false
  );

  drawMonsterLimb(
    -7, -bodyLength * 0.28,
    -17 + armLeft.elbowX, -bodyLength * 0.39 + armLeft.elbowY,
    -25 + armLeft.endX, -bodyLength * 0.53 + armLeft.endY,
    6.2, limbAlpha, -1, "hand", armLeft.rotation
  );
  drawMonsterLimb(
    8, -bodyLength * 0.3,
    20 + armRight.elbowX, -bodyLength * 0.14 + armRight.elbowY,
    11 + armRight.endX, bodyLength * 0.02 + armRight.endY,
    4.8, limbAlpha, 1, "hand", armRight.rotation
  );
  drawMonsterLimb(
    -5, bodyLength * 0.24,
    -16 + legLeft.elbowX, bodyLength * 0.48 + legLeft.elbowY,
    -12 + legLeft.endX, bodyLength * 0.68 + legLeft.endY,
    5.2, limbAlpha, -1, "foot", legLeft.rotation
  );
  drawMonsterLimb(
    5, bodyLength * 0.27,
    14 + legRight.elbowX, bodyLength * 0.39 + legRight.elbowY,
    25 + legRight.endX, bodyLength * 0.33 + legRight.endY,
    4.8, limbAlpha, 1, "foot", legRight.rotation
  );

  noStroke();
  fill(29, 30, 31, bodyAlpha);
  beginShape();
  vertex(-3, -bodyLength * 0.48);
  bezierVertex(
    -10, -bodyLength * 0.45,
    -9, -bodyLength * 0.39,
    -6, -bodyLength * 0.34
  );
  bezierVertex(
    -3, -bodyLength * 0.28,
    -12, -bodyLength * 0.22,
    -7, -bodyLength * 0.14
  );
  bezierVertex(
    -2, -bodyLength * 0.07,
    -9, bodyLength * 0.01,
    -5 + twitch * 0.15, bodyLength * 0.1
  );
  bezierVertex(
    -2, bodyLength * 0.18,
    -8, bodyLength * 0.26,
    -3, bodyLength * 0.34
  );
  bezierVertex(
    1, bodyLength * 0.4,
    7, bodyLength * 0.34,
    7, bodyLength * 0.27
  );
  bezierVertex(
    7, bodyLength * 0.18,
    12, bodyLength * 0.1,
    5, bodyLength * 0.02
  );
  bezierVertex(
    0, -bodyLength * 0.05,
    9, -bodyLength * 0.13,
    4, -bodyLength * 0.21
  );
  bezierVertex(
    0, -bodyLength * 0.29,
    7, -bodyLength * 0.36,
    3, -bodyLength * 0.42
  );
  bezierVertex(
    1, -bodyLength * 0.48,
    0, -bodyLength * 0.49,
    -3, -bodyLength * 0.48
  );
  endShape(CLOSE);

  fill(43, 44, 45, bodyAlpha * 0.68);
  noStroke();
  beginShape();
  vertex(-1, -bodyLength * 0.3);
  bezierVertex(
    -5, -bodyLength * 0.2,
    0 + twitch * 0.1, -bodyLength * 0.12,
    -2, -bodyLength * 0.02
  );
  bezierVertex(
    -5, bodyLength * 0.08,
    2, bodyLength * 0.18,
    2, bodyLength * 0.28
  );
  bezierVertex(
    0, bodyLength * 0.18,
    -4, bodyLength * 0.08,
    -2, -bodyLength * 0.01
  );
  bezierVertex(
    0, -bodyLength * 0.12,
    -4, -bodyLength * 0.2,
    -1, -bodyLength * 0.3
  );
  endShape(CLOSE);

  let neckAngle = atan2(
    sin(state.neckAngle - state.bodyAngle),
    cos(state.neckAngle - state.bodyAngle)
  );
  let headX = 5 + sin(neckAngle) * 15 + state.neckX;
  let headY = -bodyLength * 0.52 + (1 - cos(neckAngle)) * 10 + state.neckY;
  let neckCurveX = headX * 0.38 + sin(neckAngle) * 9;
  strokeCap(ROUND);
  noFill();
  stroke(15, 16, 17, bodyAlpha);
  strokeWeight(8);
  bezier(
    0, -bodyLength * 0.29,
    5, -bodyLength * 0.37,
    neckCurveX - 5, headY + 14,
    headX, headY + 6
  );
  stroke(35, 36, 37, bodyAlpha * 0.92);
  strokeWeight(4.5);
  bezier(
    0, -bodyLength * 0.29,
    5, -bodyLength * 0.37,
    neckCurveX - 5, headY + 14,
    headX, headY + 6
  );

  push();
  translate(headX, headY);
  rotate(state.headAngle - bodyRotation);
  noStroke();
  fill(20, 21, 22, bodyAlpha);
  beginShape();
  vertex(-4, -4);
  bezierVertex(-6, -8, 1, -9, 5, -5);
  bezierVertex(9, -2, 6, 4, 2, 6);
  bezierVertex(-2, 8, -7, 4, -6, 0);
  bezierVertex(-6, -2, -5, -3, -4, -4);
  endShape(CLOSE);

  if (eyesVisible) {
    let eyeAlpha = [58, 130, 205][detailTier];
    drawingContext.save();
    drawingContext.shadowColor = "rgba(185, 255, 220, " +
      (eyeAlpha / 255) + ")";
    drawingContext.shadowBlur = MONSTER_FX.eyeGlowBlur;
    fill(195, 245, 215, eyeAlpha);
    circle(5.1, -2.8, MONSTER_FX.eyeSize);
    circle(6.2, 2.3, MONSTER_FX.eyeSize * 0.82);
    drawingContext.restore();
  }
  pop();

  pop();
}

function drawMonsterEyesOverlay() {
  if (!reportMissingPlayer("drawMonsterEyesOverlay")) return;
  if (!monsterActive || !monster || !player) return;
  if (!hasLineOfSightToMonster()) return;
  let distance = dist(player.x, player.y, monster.x, monster.y);
  if (distance > TILE * 6) return;
  if (monster.eyesBlinkUntil && millis() < monster.eyesBlinkUntil) return;
  let alpha = lerp(
    CONFIG.monster.edgeEyeAlphaMin,
    CONFIG.monster.edgeEyeAlphaMax,
    constrain(1 - distance / (TILE * 6), 0, 1)
  );
  let headAngle = getMonsterFxState(millis()).headAngle;
  let eyeCenterDistance =
    CONFIG.monster.bodyWidth * 0.72 +
    CONFIG.monster.headRadius * 0.28;
  let eyeSeparation = CONFIG.monster.headRadius * 0.38;
  let headWorldX = monster.x + cos(headAngle) * eyeCenterDistance;
  let headWorldY = monster.y + sin(headAngle) * eyeCenterDistance;
  let screenX = (headWorldX - cameraX) * CAMERA_ZOOM;
  let screenY = (headWorldY - cameraY) * CAMERA_ZOOM;
  let eyeOffsetX = -sin(headAngle) * eyeSeparation * CAMERA_ZOOM;
  let eyeOffsetY = cos(headAngle) * eyeSeparation * CAMERA_ZOOM;
  push();
  noStroke();
  drawingContext.save();
  drawingContext.shadowColor = "rgba(255,227,205," +
    constrain(alpha, 0.45, 0.8) + ")";
  drawingContext.shadowBlur = 5;
  fill(
    CONFIG.monster.eyeColor[0],
    CONFIG.monster.eyeColor[1],
    CONFIG.monster.eyeColor[2],
    255 * constrain(alpha, 0.45, 0.8)
  );
  circle(
    screenX - eyeOffsetX,
    screenY - eyeOffsetY,
    CONFIG.monster.eyeRadius * 1.25
  );
  circle(
    screenX + eyeOffsetX,
    screenY + eyeOffsetY,
    CONFIG.monster.eyeRadius * 1.25
  );
  drawingContext.restore();
  pop();
}

function drawMonster() {
  if (!reportMissingPlayer("drawMonster")) return;
  if (!monsterActive || !monster) return;

  let now = millis();
  let cfg = CONFIG.monster;
  let developerViewActive =
    developerMode && gameScreen === "PLAYING";
  let targetExposure = developerViewActive ? 1 : getMonsterLightExposure();
  let fx = getMonsterFxState(now);
  let movementX = monster.x - fx.lastX;
  let movementY = monster.y - fx.lastY;
  if (
    monster.state === "HUNT" &&
    Math.sqrt(movementX * movementX + movementY * movementY) > 0.08 &&
    now - fx.lastTrailAt >= MONSTER_FX.trailIntervalMs
  ) {
    fx.trail.unshift({
      x: fx.lastX,
      y: fx.lastY,
      angle: Math.atan2(movementY, movementX),
      at: now
    });
    fx.trail.length = Math.min(fx.trail.length, MONSTER_FX.trailCount);
    fx.lastTrailAt = now;
  }
  if (fx.lastAnimationFrame !== frameCount) {
    updateMonsterFxState(fx, now);
    fx.lastAnimationFrame = frameCount;
  }
  if (fx.lightExposureCurrent === undefined) fx.lightExposureCurrent = targetExposure;

  let frameScale = constrain(deltaTime, 0, 100) / (1000 / 60);
  let perFrame = targetExposure > fx.lightExposureCurrent
    ? cfg.lightLerpUpPerFrame
    : cfg.lightLerpDownPerFrame;
  let lerpAmount = 1 - Math.pow(1 - perFrame, frameScale);
  fx.lightExposureCurrent = lerp(
    fx.lightExposureCurrent,
    targetExposure,
    lerpAmount
  );
  fx.lightExposureCurrent = constrain(fx.lightExposureCurrent, 0, 1);
  let exposure = fx.lightExposureCurrent;

  let distance = dist(player.x, player.y, monster.x, monster.y);
  let eyeAlpha = lerp(
    cfg.edgeEyeAlphaMin,
    cfg.edgeEyeAlphaMax,
    constrain(exposure, 0, 1)
  );
  let isStopping = monster.state === "DETECT" ||
    monster.rhythmState === "LURK" ||
    monster.lightFreezeUntil > now;
  let isPursuing = monster.state === "HUNT";
  let transformProgress = monster.state === "TRANSFORM"
    ? constrain(
      (now - monster.stateEnteredAt) / cfg.transformDurationMs,
      0,
      1
    )
    : 0;
  let easedTransform = transformProgress * transformProgress *
    (3 - 2 * transformProgress);
  let uprightBlend = monster.state === "PATROL" || monster.state === "DETECT"
    ? 1
    : monster.state === "TRANSFORM"
      ? 1 - easedTransform
      : monster.state === "INVESTIGATE"
        ? constrain((now - monster.stateEnteredAt) / 1300, 0, 1)
        : 0;
  let bodyAngle = isPursuing
    ? fx.bodyAngle
    : monster.state === "TRANSFORM"
      ? -HALF_PI + monsterAngleDifference(-HALF_PI, fx.bodyAngle) * easedTransform
      : -HALF_PI;
  let lungePrep = monster.rhythmState === "LUNGE" &&
    now < monster.lungeWarningUntil;
  let lungeActive = monster.rhythmState === "LUNGE" &&
    now >= monster.lungeWarningUntil &&
    now < monster.lungeUntil;

  if (now >= monster.nextEyeBlinkAt) {
    monster.eyesBlinkUntil = now + random(
      cfg.eyeBlinkDurationMinMs,
      cfg.eyeBlinkDurationMaxMs
    );
    monster.nextEyeBlinkAt = now + random(
      cfg.eyeBlinkMinMs,
      cfg.eyeBlinkMaxMs
    );
  }
  let eyesClosed = now < monster.eyesBlinkUntil;

  let playerAngle = atan2(player.y - monster.y, player.x - monster.x);
  let headAngleTarget =
    monster.state === "DETECT" ||
    monster.state === "TRANSFORM" ||
    monster.state === "HUNT"
      ? playerAngle
      : lerp(bodyAngle, playerAngle, exposure > 0.25 ? 0.75 : 0.35);
  if (now >= monster.headSnapNextAt) {
    let snap = radians(random(
      cfg.headSnapAngleMin,
      cfg.headSnapAngleMax
    )) * (random() < 0.5 ? -1 : 1);
    monster.headSnapTarget = headAngleTarget + snap;
    monster.headSnapUntil = now + random(
      cfg.headSnapDurationMinMs,
      cfg.headSnapDurationMaxMs
    );
    monster.headSnapNextAt = now + random(
      cfg.headSnapMinMs,
      cfg.headSnapMaxMs
    );
  }
  fx.headAngle = smoothMonsterAngle(
    fx.headAngle,
    now < monster.headSnapUntil ? monster.headSnapTarget : headAngleTarget,
    constrain((now - fx.lastUpdateAt) / 1000, 0, 0.1),
    isStopping ? 620 : monster.state === "TRANSFORM" ? 300 : 250
  );

  push();
  translate(monster.x, monster.y);
  rotate(bodyAngle);

  if (exposure <= 0) {
    pop();
    return;
  }

  let detailAlpha = exposure < 0.5
    ? lerp(35, 105, exposure * 2)
    : lerp(105, 175, (exposure - 0.5) * 2);
  let jitter = isStopping ? 0.35 : 0.1;
  let movePhase = fx.gaitPhase;

  if (isPursuing && fx.movementStrength > 0.12) {
    for (let i = 0; i < fx.trail.length; i++) {
      let trail = fx.trail[i];
      let age = now - trail.at;
      if (age >= MONSTER_FX.trailDurationMs) continue;
      let trailAlpha = detailAlpha *
        (1 - age / MONSTER_FX.trailDurationMs) *
        (0.42 - i * 0.08);
      push();
      translate(trail.x - monster.x, trail.y - monster.y);
      rotate(trail.angle - bodyAngle);
      stroke(145, 30, 36, trailAlpha);
      strokeWeight(max(2, cfg.limbWidth * 0.24));
      fill(58, 8, 13, trailAlpha);
      ellipse(0, 0, cfg.bodyWidth, cfg.bodyHeight * 0.9);
      noFill();
      stroke(125, 25, 32, trailAlpha * 0.8);
      strokeWeight(max(2, cfg.limbWidth * 0.42));
      line(
        -cfg.bodyWidth * 0.22,
        -cfg.bodyHeight * 0.28,
        -MONSTER_FX.bodyLength * 0.58,
        -cfg.bodyHeight * 0.62
      );
      line(
        -cfg.bodyWidth * 0.22,
        cfg.bodyHeight * 0.28,
        -MONSTER_FX.bodyLength * 0.58,
        cfg.bodyHeight * 0.62
      );
      pop();
    }
  }

  let bodyStretch = lerp(
    1.04,
    1.14 + fx.movementStrength * 0.2 +
      (lungeActive ? 0.38 : lungePrep ? 0.12 : 0),
    1 - uprightBlend
  );
  let bodyHeightScale = lerp(
    1.12,
    1 - fx.movementStrength * 0.1 - (lungeActive ? 0.08 : 0),
    1 - uprightBlend
  );
  let bodyWidth = cfg.bodyWidth * bodyStretch;
  let bodyHeight = cfg.bodyHeight * bodyHeightScale;
  stroke(137, 29, 35, detailAlpha * 0.82);
  strokeWeight(max(2.5, cfg.limbWidth * 0.22));
  fill(
    cfg.bodyColor[0],
    cfg.bodyColor[1],
    cfg.bodyColor[2],
    detailAlpha
  );
  beginShape();
  vertex(-bodyWidth * 0.46, -bodyHeight * 0.08);
  bezierVertex(
    -bodyWidth * 0.48, -bodyHeight * 0.42,
    -bodyWidth * 0.22, -bodyHeight * 0.54,
    bodyWidth * 0.04, -bodyHeight * 0.45
  );
  bezierVertex(
    bodyWidth * 0.18, -bodyHeight * 0.58,
    bodyWidth * 0.42, -bodyHeight * 0.32,
    bodyWidth * 0.42, -bodyHeight * 0.06
  );
  bezierVertex(
    bodyWidth * 0.48, bodyHeight * 0.20,
    bodyWidth * 0.28, bodyHeight * 0.46,
    bodyWidth * 0.06, bodyHeight * 0.39
  );
  bezierVertex(
    -bodyWidth * 0.18, bodyHeight * 0.54,
    -bodyWidth * 0.42, bodyHeight * 0.30,
    -bodyWidth * 0.46, -bodyHeight * 0.08
  );
  endShape(CLOSE);

  let headForward = cfg.bodyWidth * 0.72;
  stroke(23, 3, 7, detailAlpha);
  strokeWeight(cfg.limbWidth * 1.5);
  line(bodyWidth * 0.18, 0, headForward * 0.7, 0);
  stroke(112, 22, 29, detailAlpha * 0.85);
  strokeWeight(cfg.limbWidth * 0.55);
  line(bodyWidth * 0.22, 0, headForward * 0.72, 0);
  noStroke();
  fill(cfg.bodyColor[0], cfg.bodyColor[1], cfg.bodyColor[2], detailAlpha);
  ellipse(
    bodyWidth * 0.2,
    0,
    bodyWidth * 0.36,
    bodyHeight * 0.65
  );

  let limbCount = cfg.limbCount;
  for (let i = 0; i < limbCount; i++) {
    let side = i % 2 === 0 ? -1 : 1;
    let pairIndex = Math.floor(i / 2);
    let shoulderX = cfg.bodyWidth * (0.34 - pairIndex * 0.22);
    let shoulderY = side * cfg.bodyHeight * 0.22;
    let lengthScale = lerp(
      cfg.limbLengthMin,
      cfg.limbLengthMax,
      (i * 0.37 + 0.21) % 1
    );
    let phase = movePhase + i * TWO_PI / limbCount;
    let reach = monster.state === "DETECT"
      ? 0
      : sin(phase) *
        (0.18 + fx.movementStrength * 0.7 +
          easedTransform * 0.3 +
          (lungeActive ? 0.65 : lungePrep ? 0.25 : 0));
    let limbScale = pairIndex === 0 ? 1.34 : 0.86;
    let limbLength = cfg.bodyHeight * lengthScale * limbScale +
      MONSTER_FX.bodyLength * 0.07;
    let forwardReach = pairIndex === 0
      ? limbLength * (
        0.1 +
        (isPursuing ? 0.22 : 0) +
        easedTransform * 0.22 +
        (lungeActive ? 0.55 : lungePrep ? 0.22 : 0)
      )
      : 0;
    let elbowX = shoulderX + forwardReach * 0.52 +
      reach * limbLength * 0.2;
    let elbowY = shoulderY + side * limbLength * 0.58;
    let endX = elbowX + forwardReach * 0.48 -
      reach * limbLength * 0.16;
    let endY = elbowY + side * limbLength * 0.46 +
      sin(now * 0.009 + i * 2.17) * jitter;

    let showHand = exposure >= 0.25 || i < 2;
    if (!showHand) continue;

    noFill();
    stroke(10, 16, 19, detailAlpha);
    strokeWeight(cfg.limbWidth + 3);
    bezier(
      shoulderX, shoulderY,
      shoulderX + reach * limbLength * 0.12,
      shoulderY + side * limbLength * 0.34,
      elbowX - reach * limbLength * 0.1,
      elbowY - side * limbLength * 0.08,
      endX, endY
    );
    stroke(132, 25, 32, detailAlpha);
    strokeWeight(cfg.limbWidth);
    bezier(
      shoulderX, shoulderY,
      shoulderX + reach * limbLength * 0.12,
      shoulderY + side * limbLength * 0.34,
      elbowX - reach * limbLength * 0.1,
      elbowY - side * limbLength * 0.08,
      endX, endY
    );
    stroke(
      cfg.extremityColor[0],
      cfg.extremityColor[1],
      cfg.extremityColor[2],
      detailAlpha
    );
    strokeWeight(max(1.5, cfg.limbWidth * 0.2));
    line(
      endX,
      endY,
      endX + reach * cfg.limbWidth * 0.8,
      endY + side * cfg.limbWidth
    );
    line(
      endX,
      endY,
      endX - reach * cfg.limbWidth * 0.55,
      endY + side * cfg.limbWidth * 0.9
    );
    noStroke();
    fill(
      cfg.extremityColor[0],
      cfg.extremityColor[1],
      cfg.extremityColor[2],
      detailAlpha
    );
    ellipse(endX, endY, cfg.limbWidth * 1.8, cfg.limbWidth * 1.5);
  }

  noStroke();
  fill(
    cfg.headColor[0],
    cfg.headColor[1],
    cfg.headColor[2],
    detailAlpha
  );
  push();
  rotate(fx.headAngle - bodyAngle);
  stroke(154, 38, 43, detailAlpha);
  strokeWeight(3);
  fill(
    cfg.headColor[0],
    cfg.headColor[1],
    cfg.headColor[2],
    detailAlpha
  );
  circle(headForward, 0, cfg.headRadius * 2);
  stroke(205, 184, 169, detailAlpha * 0.72);
  strokeWeight(1.4);
  fill(24, 1, 7, detailAlpha);
  beginShape();
  vertex(headForward + cfg.headRadius * 0.25, -cfg.headRadius * 0.28);
  vertex(headForward + cfg.headRadius * 0.96, 0);
  vertex(headForward + cfg.headRadius * 0.25, cfg.headRadius * 0.28);
  endShape(CLOSE);
  noStroke();
  fill(210, 192, 177, detailAlpha);
  triangle(
    headForward + cfg.headRadius * 0.31,
    -cfg.headRadius * 0.25,
    headForward + cfg.headRadius * 0.58,
    -cfg.headRadius * 0.02,
    headForward + cfg.headRadius * 0.38,
    cfg.headRadius * 0.07
  );
  triangle(
    headForward + cfg.headRadius * 0.31,
    cfg.headRadius * 0.25,
    headForward + cfg.headRadius * 0.58,
    cfg.headRadius * 0.02,
    headForward + cfg.headRadius * 0.38,
    -cfg.headRadius * 0.07
  );
  if (!eyesClosed && exposure >= 0.25) {
    drawingContext.save();
    drawingContext.shadowColor = "rgba(255, 45, 50, " +
      constrain(eyeAlpha + exposure * 0.35, 0, 1) + ")";
    drawingContext.shadowBlur = MONSTER_FX.eyeGlowBlur;
    fill(
      cfg.eyeColor[0],
      cfg.eyeColor[1],
      cfg.eyeColor[2],
      max(detailAlpha * 0.8, 255 * eyeAlpha)
    );
    circle(
      headForward + cfg.headRadius * 0.28,
      -cfg.headRadius * 0.38,
      max(cfg.eyeRadius, MONSTER_FX.eyeSize)
    );
    circle(
      headForward + cfg.headRadius * 0.28,
      cfg.headRadius * 0.38,
      max(cfg.eyeRadius, MONSTER_FX.eyeSize)
    );
    drawingContext.restore();
  }
  pop();

  pop();
}

function getMonsterLimbPose(limb, gaitPhase, movementStrength, speedScale, isArm) {
  let phase = gaitPhase * limb.cycleScale + limb.phase;
  let swing = sin(phase);
  let reach = cos(phase + limb.reachPhase);
  let motion = constrain(movementStrength * speedScale, 0, 1.4);
  let idleMotion = sin(gaitPhase * 0.18 + limb.phase) * 0.35;
  let amount = motion + idleMotion;

  return {
    elbowX: limb.elbowX + reach * amount * 2.8,
    elbowY: limb.elbowY + swing * amount * 2.2,
    endX: limb.endX + reach * amount * (isArm ? 4.6 : 5.2),
    endY: limb.endY + swing * amount * (isArm ? 7.5 : 6.0),
    rotation: limb.rotation + swing * amount * (isArm ? 0.1 : 0.075)
  };
}

function drawMonsterLimb(
  shoulderX,
  shoulderY,
  elbowX,
  elbowY,
  endX,
  endY,
  width,
  alpha,
  curveDirection,
  endType,
  poseRotation
) {
  let rotatePoint = function(x, y) {
    let dx = x - shoulderX;
    let dy = y - shoulderY;
    let cosine = cos(poseRotation);
    let sine = sin(poseRotation);
    return {
      x: shoulderX + dx * cosine - dy * sine,
      y: shoulderY + dx * sine + dy * cosine
    };
  };
  let elbow = rotatePoint(elbowX, elbowY);
  let end = rotatePoint(endX, endY);
  elbowX = elbow.x;
  elbowY = elbow.y;
  endX = end.x;
  endY = end.y;

  let drawCurvedSegment = function(x1, y1, x2, y2, curve) {
    let dx = x2 - x1;
    let dy = y2 - y1;
    let length = max(1, sqrt(dx * dx + dy * dy));
    let normalX = -dy / length;
    let normalY = dx / length;
    bezier(
      x1,
      y1,
      x1 + dx * 0.34 + normalX * curve,
      y1 + dy * 0.34 + normalY * curve,
      x2 - dx * 0.18 + normalX * curve,
      y2 - dy * 0.18 + normalY * curve,
      x2,
      y2
    );
  };

  strokeCap(ROUND);
  noFill();
  stroke(14, 15, 16, alpha);
  strokeWeight(width + 3);
  drawCurvedSegment(
    shoulderX, shoulderY, elbowX, elbowY,
    curveDirection * width * 1.15
  );
  drawCurvedSegment(
    elbowX, elbowY, endX, endY,
    -curveDirection * width * 1.4
  );

  stroke(36, 37, 38, alpha * 0.95);
  strokeWeight(width);
  drawCurvedSegment(
    shoulderX, shoulderY, elbowX, elbowY,
    curveDirection * width
  );
  drawCurvedSegment(
    elbowX, elbowY, endX, endY,
    -curveDirection * width * 1.2
  );

  noStroke();
  fill(22, 23, 24, alpha);
  ellipse(elbowX, elbowY, width * 1.45, width * 1.7);
  fill(31, 32, 33, alpha);
  ellipse(shoulderX, shoulderY, width * 1.2, width * 1.5);
  let endAngle = atan2(endY - elbowY, endX - elbowX);
  drawMonsterExtremity(endX, endY, endAngle, width * 1.35, alpha, endType);
}

function drawMonsterExtremity(x, y, angle, size, alpha, type) {
  push();
  translate(x, y);
  rotate(angle);
  noStroke();
  fill(22, 23, 24, alpha);

  if (type === "hand") {
    beginShape();
    vertex(-size * 0.45, -size * 0.4);
    bezierVertex(
      -size * 0.08, -size * 0.9,
      size * 0.35, -size * 0.65,
      size * 0.42, -size * 0.15
    );
    bezierVertex(
      size * 0.85, size * 0.2,
      size * 0.55, size * 0.85,
      size * 0.1, size * 0.7
    );
    bezierVertex(
      -size * 0.4, size * 0.65,
      -size * 0.68, size * 0.15,
      -size * 0.45, -size * 0.4
    );
    endShape(CLOSE);

    stroke(16, 17, 18, alpha);
    strokeWeight(max(1, size * 0.22));
    strokeCap(ROUND);
    bezier(
      size * 0.2, -size * 0.3,
      size * 0.75, -size * 0.9,
      size * 1.1, -size * 0.55,
      size * 0.8, -size * 0.1
    );
    bezier(
      size * 0.32, size * 0.05,
      size * 1.05, size * 0.15,
      size * 1.05, size * 0.8,
      size * 0.62, size * 0.82
    );
  } else {
    beginShape();
    vertex(-size * 0.6, -size * 0.45);
    bezierVertex(
      -size * 0.05, -size * 0.78,
      size * 0.6, -size * 0.55,
      size * 0.65, -size * 0.12
    );
    bezierVertex(
      size * 0.9, size * 0.3,
      size * 0.35, size * 1.15,
      -size * 0.3, size * 1.35
    );
    bezierVertex(
      -size * 0.75, size * 0.82,
      -size * 0.9, size * 0.2,
      -size * 0.6, -size * 0.45
    );
    endShape(CLOSE);
  }
  pop();
}

function getMonsterFxState(now) {
  if (monsterFxState && monsterFxState.monsterRef === monster) {
    return monsterFxState;
  }

  let playerAngle = atan2(player.y - monster.y, player.x - monster.x);
let initialBodyAngle = monster.path && monster.path.length > 1
    ? atan2(
      monster.path[1].y - monster.y,
      monster.path[1].x - monster.x
    )
: playerAngle;
  let limbProfiles = [
    { snapScale: 1, cycleScale: 1.08, turnScale: -0.7 },
    { snapScale: 0.65, cycleScale: 0.83, turnScale: 0.45 },
    { snapScale: 0.8, cycleScale: 1.24, turnScale: 0.62 },
    { snapScale: 0.9, cycleScale: 0.94, turnScale: -0.38 }
  ];
  let limbs = limbProfiles.map(profile => ({
    elbowX: 0,
    elbowY: 0,
    endX: 0,
    endY: 0,
    targetElbowX: 0,
    targetElbowY: 0,
    targetEndX: 0,
    targetEndY: 0,
    rotation: 0,
    targetRotation: 0,
    snapScale: profile.snapScale,
    cycleScale: profile.cycleScale * random(0.9, 1.1),
    turnScale: profile.turnScale,
    phase: random(0, TWO_PI),
    reachPhase: random(0.4, 1.4),
    responseMs: random(
      MONSTER_FX.limbResponseMinMs,
      MONSTER_FX.limbResponseMaxMs
    ),
    nextAt: now + random(0, MONSTER_FX.limbSnapMaxMs)
  }));
  let currentMonsterState = monster.state || "PATROL";
  monsterFxState = {
    monsterRef: monster,
    exposedSince: null,
    lastX: monster.x,
    lastY: monster.y,
trail: [],
lastTrailAt: now,
    bodyAngle: initialBodyAngle,
    targetBodyAngle: initialBodyAngle,
    bodyRoll: 0,
    movementStrength: 0,
    gaitPhase: random(0, TWO_PI),
    visualBob: 0,
    limbs: limbs,
    neckX: 0,
    neckY: 0,
    targetNeckX: 0,
    targetNeckY: 0,
    neckAngle: initialBodyAngle,
    headAngle: playerAngle,
    currentMonsterState: currentMonsterState,
    modeEnteredAt: now,
    huntSurge: 0,
    huntSurgeStartedAt: -Infinity,
    nextHuntSurgeAt: now + random(500, 1000),
    scanTargetOffset: 0,
    nextScanAt: now + random(
      MONSTER_FX.scanIntervalMinMs,
      MONSTER_FX.scanIntervalMaxMs
    ),
    attentionUntil: 0,
    nextAttentionAt: now + random(1800, 3600),
    nextMicroMoveAt: now + random(
      MONSTER_FX.idleMoveMinMs,
      MONSTER_FX.idleMoveMaxMs
    ),
    microX: 0,
    microY: 0,
    microRoll: 0,
    breathPeriodMs: random(2300, 3900),
    breathPhase: random(0, TWO_PI),
    lastUpdateAt: now,
    lastAnimationFrame: -1,
    nextEyeBlinkAt: now + random(
      MONSTER_FX.eyeBlinkMinMs,
      MONSTER_FX.eyeBlinkMaxMs
    ),
    eyesOffUntilFrame: -1
  };
  return monsterFxState;
}

function monsterAngleDifference(fromAngle, toAngle) {
  return atan2(
    sin(toAngle - fromAngle),
    cos(toAngle - fromAngle)
  );
}

function smoothMonsterAngle(current, target, dt, responseMs) {
  let amount = 1 - Math.exp(-dt * 1000 / responseMs);
  return current + monsterAngleDifference(current, target) * amount;
}

function updateMonsterFxState(state, now) {
  let dt = constrain((now - state.lastUpdateAt) / 1000, 0, 0.1);
  state.lastUpdateAt = now;
  if (dt === 0) dt = 1 / 120;

  let currentMonsterState = monster.state || "PATROL";
  if (currentMonsterState !== state.currentMonsterState) {
    state.currentMonsterState = currentMonsterState;
    state.modeEnteredAt = now;
    state.scanTargetOffset = random(-0.2, 0.2);
    state.nextScanAt = now + random(
      MONSTER_FX.scanIntervalMinMs,
      MONSTER_FX.scanIntervalMaxMs
    );
    if (currentMonsterState === "HUNT") {
      state.huntSurgeStartedAt = now;
      state.nextHuntSurgeAt = now + random(550, 900);
    }
  }

  let playerAngle = atan2(player.y - monster.y, player.x - monster.x);
  if (currentMonsterState === "TRANSFORM") {
    state.targetBodyAngle = playerAngle;
  }
  let moveX = monster.x - state.lastX;
  let moveY = monster.y - state.lastY;
  let movedDistance = sqrt(moveX * moveX + moveY * moveY);
  let isMoving = movedDistance > 0.08;
  if (isMoving) {
    state.targetBodyAngle = atan2(moveY, moveX);
  }
  state.lastX = monster.x;
  state.lastY = monster.y;

  let movementTarget = isMoving ? 1 : 0;
  let movementResponseMs = movementTarget > state.movementStrength ? 85 : 260;
  let movementAlpha = 1 - Math.exp(-dt * 1000 / movementResponseMs);
  state.movementStrength +=
    (movementTarget - state.movementStrength) * movementAlpha;

  let huntMode = currentMonsterState === "HUNT";
  let detectionMode = currentMonsterState === "DETECT";
  let transformMode = currentMonsterState === "TRANSFORM";
  let bodyResponseMs = huntMode
    ? MONSTER_FX.huntBodyTurnResponseMs
    : MONSTER_FX.bodyTurnResponseMs;
  state.bodyAngle = smoothMonsterAngle(
    state.bodyAngle,
    state.targetBodyAngle,
    dt,
    bodyResponseMs
  );
  let turnDifference = monsterAngleDifference(
    state.bodyAngle,
    state.targetBodyAngle
  );

  state.gaitPhase +=
    dt * TWO_PI * 1000 / MONSTER_FX.crawlCycleMs *
    (0.2 + state.movementStrength * (huntMode ? 1.45 : 1));

  if (currentMonsterState === "INVESTIGATE" && now >= state.nextScanAt) {
    state.scanTargetOffset = random(-0.68, 0.68);
    state.nextScanAt = now + random(
      MONSTER_FX.scanIntervalMinMs,
      MONSTER_FX.scanIntervalMaxMs
    );
  } else if (
    currentMonsterState === "PATROL" &&
    !isMoving &&
    now >= state.nextScanAt
  ) {
    state.scanTargetOffset = random(-0.36, 0.36);
    state.nextScanAt = now + random(1200, 2800);
  }

  if (
    currentMonsterState === "PATROL" &&
    !isMoving &&
    now >= state.nextAttentionAt
  ) {
    if (random() < 0.55) {
      state.attentionUntil = now + random(220, 480);
    }
    state.nextAttentionAt = now + random(1800, 4200);
  }

  let headTargetAngle;
  if (huntMode || detectionMode || transformMode) {
    headTargetAngle = playerAngle;
  } else if (
    currentMonsterState === "PATROL" &&
    !isMoving &&
    now < state.attentionUntil
  ) {
    headTargetAngle = playerAngle;
  } else if (currentMonsterState === "INVESTIGATE") {
    headTargetAngle = state.bodyAngle + state.scanTargetOffset;
  } else if (isMoving) {
    headTargetAngle = state.targetBodyAngle + state.scanTargetOffset * 0.15;
  } else {
    headTargetAngle = state.bodyAngle + state.scanTargetOffset;
  }

  state.headAngle = smoothMonsterAngle(
    state.headAngle,
    headTargetAngle,
    dt,
    detectionMode
      ? 650
      : transformMode
        ? 320
        : huntMode
      ? MONSTER_FX.huntHeadTurnResponseMs
      : currentMonsterState === "INVESTIGATE"
        ? 175
        : MONSTER_FX.headTurnResponseMs
  );
  state.neckAngle = smoothMonsterAngle(
    state.neckAngle,
    state.headAngle,
    dt,
    detectionMode
      ? 520
      : transformMode
        ? 240
        : huntMode
      ? MONSTER_FX.huntNeckTurnResponseMs
      : MONSTER_FX.neckTurnResponseMs
  );

  if (
    (currentMonsterState === "PATROL" ||
      currentMonsterState === "INVESTIGATE") &&
    !isMoving &&
    now >= state.nextMicroMoveAt
  ) {
    let postureScale = currentMonsterState === "INVESTIGATE" ? 0.65 : 1;
    state.microX += random(-1.3, 1.3) * postureScale;
    state.microY += random(-1.1, 1.1) * postureScale;
    state.microRoll += random(-0.06, 0.06) * postureScale;
    state.targetNeckX = random(-2.4, 2.4) * postureScale;
    state.targetNeckY = random(-1.6, 1.6) * postureScale;
    state.nextMicroMoveAt = now + random(
      currentMonsterState === "INVESTIGATE" ? 700 : MONSTER_FX.idleMoveMinMs,
      currentMonsterState === "INVESTIGATE" ? 1900 : MONSTER_FX.idleMoveMaxMs
    );
  }

  for (let limb of state.limbs) {
    if (detectionMode) {
      limb.targetElbowX = 0;
      limb.targetElbowY = 0;
      limb.targetEndX = 0;
      limb.targetEndY = 0;
    } else if (now >= limb.nextAt) {
      let impulseScale = 0.2 + state.movementStrength * 0.8 +
        (huntMode ? 0.22 : 0) +
        (transformMode
          ? constrain(
            (now - monster.stateEnteredAt) /
              CONFIG.monster.transformDurationMs,
            0,
            1
          ) * 0.3
          : 0);
      limb.targetElbowX = random(-4, 4) * limb.snapScale * impulseScale;
      limb.targetElbowY = random(-3, 3) * limb.snapScale * impulseScale;
      limb.targetEndX = random(-6, 6) * limb.snapScale * impulseScale;
      limb.targetEndY = random(-7, 7) * limb.snapScale * impulseScale;
      limb.nextAt = now + random(
        MONSTER_FX.limbSnapMinMs,
        MONSTER_FX.limbSnapMaxMs
      );
    }

    let limbAlpha = 1 - Math.exp(-dt * 1000 / limb.responseMs);
    limb.elbowX += (limb.targetElbowX - limb.elbowX) * limbAlpha;
    limb.elbowY += (limb.targetElbowY - limb.elbowY) * limbAlpha;
    limb.endX += (limb.targetEndX - limb.endX) * limbAlpha;
    limb.endY += (limb.targetEndY - limb.endY) * limbAlpha;
    limb.targetRotation = constrain(
      turnDifference * limb.turnScale,
      -0.42,
      0.42
    );
    limb.rotation +=
      (limb.targetRotation - limb.rotation) *
      (1 - Math.exp(-dt * 1000 / limb.responseMs));
  }

  if (huntMode) {
    if (now >= state.nextHuntSurgeAt) {
      state.huntSurgeStartedAt = now;
      state.nextHuntSurgeAt = now + random(760, 1450);
    }
    state.huntSurge = Math.exp(
      -max(0, now - state.huntSurgeStartedAt) /
      MONSTER_FX.huntSurgeFadeMs
    );
  } else {
    state.huntSurge = 0;
  }

  let microAlpha = 1 - Math.exp(-dt / 0.58);
  state.microX += (0 - state.microX) * microAlpha;
  state.microY += (0 - state.microY) * microAlpha;
  state.microRoll += (0 - state.microRoll) * (1 - Math.exp(-dt / 0.42));
  let neckAlpha = 1 - Math.exp(-dt * 1000 / 240);
  state.neckX += (state.targetNeckX - state.neckX) * neckAlpha;
  state.neckY += (state.targetNeckY - state.neckY) * neckAlpha;

  let breath = sin(
    now * TWO_PI / state.breathPeriodMs + state.breathPhase
  );
  let bodyRollTarget = detectionMode
    ? breath * 0.004
    : constrain(
    turnDifference * 0.13 +
    breath * (isMoving ? 0.025 : 0.012) +
    state.microRoll * 0.3 +
    state.huntSurge * 0.025,
    -0.16,
    0.16
    );
  state.bodyRoll +=
    (bodyRollTarget - state.bodyRoll) *
    (1 - Math.exp(-dt * 1000 / 190));
  let bobTarget = isMoving
    ? -abs(sin(state.gaitPhase * 1.35)) *
      (1.1 + state.movementStrength * 1.6)
    : breath * 0.45;
  if (huntMode) bobTarget -= state.huntSurge * 1.4;
  state.visualBob +=
    (bobTarget - state.visualBob) *
    (1 - Math.exp(-dt * 1000 / 115));
}

function drawMonsterSignalDistortion(targetMonster, strength) {
  strength = constrain(strength, 0, 1);
  if (strength <= 0) return;

  push();
  translate(
    (targetMonster.x - cameraX) * CAMERA_ZOOM,
    (targetMonster.y - cameraY) * CAMERA_ZOOM
  );

  let context = drawingContext;
  context.save();
  context.beginPath();
  context.arc(0, 0, MONSTER_FX.glitchRadius, 0, TWO_PI);
  context.clip();

  noFill();
  let scanlineCount = max(1, ceil(MONSTER_FX.glitchMaxScanlines * strength));
  for (let i = 0; i < scanlineCount; i++) {
    let y = random(-MONSTER_FX.glitchRadius, MONSTER_FX.glitchRadius);
    let halfWidth = random(8, MONSTER_FX.glitchRadius * 0.72);
    let x = random(-MONSTER_FX.glitchRadius * 0.35, MONSTER_FX.glitchRadius * 0.35);

    stroke(180, 230, 215, MONSTER_FX.glitchMaxAlpha * strength);
    strokeWeight(random(0.5, 1.1));
    line(x - halfWidth, y, x + halfWidth, y);

    let offset = random(
      MONSTER_FX.chromaticOffsetMin,
      MONSTER_FX.chromaticOffsetMax
    );
    stroke(255, 75, 70, MONSTER_FX.glitchMaxAlpha * strength * 0.55);
    line(x - halfWidth - offset, y, x + halfWidth - offset, y);
    stroke(130, 255, 210, MONSTER_FX.glitchMaxAlpha * strength * 0.6);
    line(x - halfWidth + offset, y, x + halfWidth + offset, y);
  }

  context.restore();
  pop();
}


function drawLighting() {
  if (!reportMissingPlayer("drawLighting")) return;

  let playerScreenX = (player.x - cameraX) * CAMERA_ZOOM;
  let playerScreenY = (player.y - cameraY) * CAMERA_ZOOM;
let circleRadius = getMonsterCircleRadius();
  let circleScreenRadius = circleRadius * CAMERA_ZOOM;
  const beamRange = FLASHLIGHT_BEAM_RANGE_TILES * TILE;
  let beamBrightnessScale = 1;

  let batteryFlickerScale = 1;
  flickerAmount = 0;

  if (batteryLevel <= 30) {
    flickerAmount = constrain((30 - batteryLevel) / 30, 0.12, 1);
    let flickerPulse =
      sin(millis() * 0.017) * 0.18 +
      sin(millis() * 0.043) * 0.12 +
      random(-0.08, 0.08);
    batteryFlickerScale = 1 -
      flickerAmount * constrain(0.28 + flickerPulse, 0.12, 0.48);
  }

flickerAmount = constrain(
flickerAmount + fearLevel * 0.5,
0,
1
);
if (batteryLevel > 30 && fearLevel >= 0.7) {
batteryFlickerScale =
1 - flickerAmount * random(0.04, 0.09);
}

  beamBrightnessScale = batteryFlickerScale;

  // 오프스크린 버퍼를 매 프레임 clear한 뒤 재사용한다.
  darkness.clear();
  darkness.background(3, 8, 14, DARK_CONFIG.ambientAlpha);
  lightMask.clear();

  let buildVisibilityPoints = function(
    rayCount,
    maxDistance,
    isCircle
  ) {
    let points = [];
    for (let i = 0; i < rayCount; i++) {
      let rayAngle = isCircle
        ? (i / rayCount) * TWO_PI
        : flashlightAngle - FLASHLIGHT_BEAM_HALF_ANGLE +
          (i / (rayCount - 1)) * FLASHLIGHT_BEAM_HALF_ANGLE * 2;
      let cosRay = cos(rayAngle);
      let sinRay = sin(rayAngle);
      let hitDistance = maxDistance;

      for (
        let worldStep = DARK_CONFIG.rayStep;
        worldStep <= maxDistance;
        worldStep += DARK_CONFIG.rayStep
      ) {
        let worldX = player.x + cosRay * worldStep;
        let worldY = player.y + sinRay * worldStep;
        if (isWall(worldX, worldY)) {
          let clearDistance = Math.max(
            0,
            worldStep - DARK_CONFIG.rayStep
          );
          let blockedDistance = worldStep;
          for (let refine = 0; refine < 3; refine++) {
            let midpoint = (clearDistance + blockedDistance) * 0.5;
            let midpointX = player.x + cosRay * midpoint;
            let midpointY = player.y + sinRay * midpoint;
            if (isWall(midpointX, midpointY)) {
              blockedDistance = midpoint;
            } else {
              clearDistance = midpoint;
            }
          }
          hitDistance = clearDistance;
          break;
        }
      }

      points.push({
        x: playerScreenX + cosRay * hitDistance * CAMERA_ZOOM,
        y: playerScreenY + sinRay * hitDistance * CAMERA_ZOOM
      });
    }
    return points;
  };

  let circlePoints = buildVisibilityPoints(
liteMode
  ? CONFIG.performance.liteCircleRayCount
  : DARK_CONFIG.circleRayCount,
    circleRadius,
    true
  );
  let beamPoints = BEAM_ENABLED
    ? buildVisibilityPoints(
liteMode
  ? CONFIG.performance.liteBeamRayCount
  : DARK_CONFIG.beamRayCount,
      beamRange,
      false
    )
    : [];

  let applyVisibility = function(
    targetContext,
    points,
    fillStyle,
    compositeOperation,
    isFan
  ) {
    targetContext.save();
    targetContext.globalCompositeOperation = compositeOperation;
    let layerCount = isFan ? DARK_CONFIG.beamEdgeLayers : 1;

    for (let edgeLayer = 0; edgeLayer < layerCount; edgeLayer++) {
      let firstPoint = isFan ? edgeLayer : 0;
      let lastPoint = isFan
        ? points.length - 1 - edgeLayer
        : points.length - 1;
      if (firstPoint >= lastPoint) break;

      targetContext.globalAlpha = isFan
        ? lerp(
          DARK_CONFIG.beamEdgeMinAlpha,
          DARK_CONFIG.beamEdgeMaxAlpha,
          edgeLayer / (DARK_CONFIG.beamEdgeLayers - 1)
        )
        : 1;
      targetContext.beginPath();
      if (isFan) {
        targetContext.moveTo(playerScreenX, playerScreenY);
      } else {
        targetContext.moveTo(points[firstPoint].x, points[firstPoint].y);
      }
      for (let i = firstPoint; i <= lastPoint; i++) {
        targetContext.lineTo(points[i].x, points[i].y);
      }
      targetContext.closePath();
      targetContext.fillStyle = fillStyle;
      targetContext.fill();
    }

    targetContext.restore();
  };

  let context = lightMask.drawingContext;
  let circleGradient = context.createRadialGradient(
    playerScreenX,
    playerScreenY,
    0,
    playerScreenX,
    playerScreenY,
    circleScreenRadius
  );
  circleGradient.addColorStop(
    0,
    "rgba(205, 238, 232, " + DARK_CONFIG.circleNearLift + ")"
  );
  circleGradient.addColorStop(
    0.58,
    "rgba(145, 190, 188, " + DARK_CONFIG.circleMidLift + ")"
  );
  circleGradient.addColorStop(
    1,
    "rgba(78, 118, 122, " + DARK_CONFIG.circleEdgeLift + ")"
  );
  applyVisibility(
    context,
    circlePoints,
    circleGradient,
    "lighter",
    false
  );

  let beamGradient = null;
  if (BEAM_ENABLED) {
    let beamScreenRadius = beamRange * CAMERA_ZOOM;
    beamGradient = context.createRadialGradient(
      playerScreenX,
      playerScreenY,
      0,
      playerScreenX,
      playerScreenY,
      beamScreenRadius
    );
    beamGradient.addColorStop(
      0,
    "rgba(205, 238, 232, " +
        (DARK_CONFIG.beamNearLift * beamBrightnessScale) + ")"
    );
    beamGradient.addColorStop(
      0.58,
    "rgba(145, 190, 188, " +
        (DARK_CONFIG.beamMidLift * beamBrightnessScale) + ")"
    );
  beamGradient.addColorStop(
    0.82,
    "rgba(112, 156, 158, " +
      (DARK_CONFIG.beamEdgeLift * 0.88 * beamBrightnessScale) + ")"
  );
    beamGradient.addColorStop(
      1,
    "rgba(78, 118, 122, " +
        (DARK_CONFIG.beamEdgeLift * beamBrightnessScale) + ")"
    );
    applyVisibility(
      context,
      beamPoints,
      beamGradient,
      "lighter",
      true
    );
  }

  let darknessContext = darkness.drawingContext;
  darknessContext.save();
  darknessContext.globalCompositeOperation = "destination-out";
  darknessContext.drawImage(lightMask.canvas, 0, 0, width, height);
  darknessContext.restore();
  context = darknessContext;

  // 원형 비네팅도 버퍼의 단일 그라데이션으로 처리한다.
vignetteStrength = lerp(
  FEAR_CONFIG.vignetteMin,
  FEAR_CONFIG.vignetteMax,
  fearLevel
);
vignetteStrength = constrain(vignetteStrength, 0, 1);
  let vignette = context.createRadialGradient(
    width / 2,
    height / 2,
    min(width, height) * 0.28,
    width / 2,
    height / 2,
    max(width, height) * 0.72
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(0.72, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(
    1,
    "rgba(2, 8, 14, " +
      (0.12 + vignetteStrength * 0.68) +
    ")"
  );
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);

  image(darkness, 0, 0);
drawMonsterEyesOverlay();

  let mainContext = drawingContext;
  if (
    monsterActive &&
    (
      isMonsterInFlashlight() ||
      dist(player.x, player.y, monster.x, monster.y) <=
        TILE * MONSTER_FX.glitchDistanceTiles
    )
  ) {
    drawMonsterSignalDistortion(monster, fearLevel);
  }

  let circleWarmLight = mainContext.createRadialGradient(
    playerScreenX,
    playerScreenY,
    0,
    playerScreenX,
    playerScreenY,
    circleScreenRadius
  );
  circleWarmLight.addColorStop(
    0,
    "rgba(255, 225, 170, " + DARK_CONFIG.circleWarmNearAlpha + ")"
  );
  circleWarmLight.addColorStop(
    0.7,
    "rgba(255, 225, 170, " + DARK_CONFIG.circleWarmEdgeAlpha + ")"
  );
  circleWarmLight.addColorStop(1, "rgba(255, 225, 170, 0)");
  applyVisibility(
    mainContext,
    circlePoints,
    circleWarmLight,
    "lighter",
    false
  );

  if (BEAM_ENABLED) {
    let beamScreenRadius = beamRange * CAMERA_ZOOM;
    let beamWarmLight = mainContext.createRadialGradient(
      playerScreenX,
      playerScreenY,
      0,
      playerScreenX,
      playerScreenY,
      beamScreenRadius
    );
    beamWarmLight.addColorStop(
      0,
      "rgba(255, 225, 170, " +
        (DARK_CONFIG.beamWarmNearAlpha * beamBrightnessScale) + ")"
    );
    beamWarmLight.addColorStop(
      0.58,
      "rgba(255, 225, 170, " +
        (DARK_CONFIG.beamWarmMidAlpha * beamBrightnessScale) + ")"
    );
    beamWarmLight.addColorStop(
      1,
      "rgba(255, 225, 170, " +
        (DARK_CONFIG.beamWarmEdgeAlpha * beamBrightnessScale) + ")"
    );
    applyVisibility(
      mainContext,
      beamPoints,
      beamWarmLight,
      "lighter",
      true
    );
  }

  let drawOverlayGlow = function(
    worldX,
    worldY,
    glowRadius,
    innerColor,
    middleColor
  ) {
    let screenX = (worldX - cameraX) * CAMERA_ZOOM;
    let screenY = (worldY - cameraY) * CAMERA_ZOOM;
    let screenRadius = glowRadius * CAMERA_ZOOM;
    let glow = mainContext.createRadialGradient(
      screenX,
      screenY,
      0,
      screenX,
      screenY,
      screenRadius
    );
    glow.addColorStop(0, innerColor);
    glow.addColorStop(0.32, middleColor);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    mainContext.fillStyle = glow;
    mainContext.fillRect(
      screenX - screenRadius,
      screenY - screenRadius,
      screenRadius * 2,
      screenRadius * 2
    );
  };

  mainContext.save();
  mainContext.globalCompositeOperation = "lighter";

  for (let core of signalCores) {
    if (core.collected) continue;

    let corePulse = 0.82 + 0.18 * sin(millis() * 0.004);
    drawOverlayGlow(
      core.x,
      core.y,
      34,
      "rgba(75, 255, 224, " + (0.32 * corePulse) + ")",
      "rgba(20, 200, 185, " + (0.12 * corePulse) + ")"
    );
  }

  for (let item of batteries) {
    if (item.collected) continue;

    drawOverlayGlow(
      item.x,
      item.y,
      26,
      "rgba(100, 195, 255, 0.18)",
      "rgba(55, 130, 205, 0.07)"
    );
  }

  if (collectedCores >= 3 && exitPoint) {
    let exitBlink = millis() % 900 < 450;
    drawOverlayGlow(
      exitPoint.x,
      exitPoint.y,
      48,
      exitBlink
        ? "rgba(105, 255, 155, 0.42)"
        : "rgba(75, 210, 125, 0.12)",
      exitBlink
        ? "rgba(35, 205, 100, 0.16)"
        : "rgba(25, 150, 80, 0.05)"
    );
  }

  mainContext.restore();

  // 손전등 중심부의 은은한 Bloom
  push();

  noStroke();

  for (let i = 5; i >= 1; i--) {

    fill(255, 232, 190, 5);

    circle(
      playerScreenX,
      playerScreenY,
      i * 18
    );
  }

  pop();
}



// =====================================
// 게임 상태 갱신
// =====================================

function updateObjectiveGuidance(nowMs) {
  if (!reportMissingPlayer("updateObjectiveGuidance")) return;
  if (gameEnded) return;
  let target = getObjectiveTarget();
  if (!target) return;

  if (nowMs - lastObjectiveProgressAt >= CONFIG.guidance.idleHintMs) {
    if (
      nowMs >= guidanceHintNextAt &&
      nowMs >= guidanceHintUntil
    ) {
      guidanceHintUntil =
        nowMs + CONFIG.guidance.hintDurationMs;
      guidanceHintNextAt =
        guidanceHintUntil + CONFIG.guidance.hintRepeatMs;
    }
  }

  let targetDistance = dist(player.x, player.y, target.x, target.y);
  let distanceTiles = targetDistance / TILE;
  if (distanceTiles <= CONFIG.guidance.pingDistanceTiles) {
    let proximity = 1 - constrain(
      distanceTiles / CONFIG.guidance.pingDistanceTiles,
      0,
      1
    );
    let pingInterval = lerp(
      CONFIG.guidance.pingIntervalFarMs,
      CONFIG.guidance.pingIntervalNearMs,
      proximity
    );
    if (nowMs >= guidancePingNextAt) {
      let angleToTarget = atan2(target.y - player.y, target.x - player.x);
      let pan = sin(angleToTarget - flashlightAngle);
      try {
        if (HorrorAudio && HorrorAudio.playSignalPing) {
          HorrorAudio.playSignalPing(pan, lerp(0.35, 1, proximity));
        }
      } catch (_) {}
      guidancePingNextAt =
        nowMs + pingInterval * random(0.92, 1.08);
    }
  }
}

function toTitle() {
  if (outcomeCueTimer !== null) {
    clearTimeout(outcomeCueTimer);
    outcomeCueTimer = null;
  }
  try { if (HorrorAudio) HorrorAudio.stopFade(0.6); } catch (_) {}
  gameScreen = "TITLE";
  calibrationActive = false;
  gameEnded = false;
  gameResult = "";
  monster = null;
  ensureTitleWorld();
  lastAnyKeyAt = millis();
  if (typeof cursor === "function") cursor();
  if (pulseSensorButton) pulseSensorButton.style.display = "";
}

function updateScreenState(nowMs) {
  if (!liteMode) {
    fpsFrameSamples.push(frameRate());
    if (fpsFrameSamples.length > 60) fpsFrameSamples.shift();
    if (fpsFrameSamples.length >= 60) {
      let average = fpsFrameSamples.reduce((sum, value) => sum + value, 0) /
        fpsFrameSamples.length;
      if (average < CONFIG.performance.liteFpsThreshold) {
        if (lowFpsStartedAt === 0) lowFpsStartedAt = nowMs;
        if (nowMs - lowFpsStartedAt >= CONFIG.performance.liteLowFpsDurationMs) {
          liteMode = true;
          faceAnalysisIntervalMs =
            CONFIG.performance.liteFaceIntervalMs;
          console.info("[Performance] LITE mode enabled.");
        }
      } else {
        lowFpsStartedAt = 0;
      }
    }
  }
  if (gameScreen === "PLAYING") {
    if (nowMs - lastAnyKeyAt >= CONFIG.screen.playingIdleTimeoutMs) {
      toTitle();
      return;
    }
  } else if (gameScreen === "CALIBRATION") {
    if (nowMs - lastAnyKeyAt >= CONFIG.screen.calibrationIdleTimeoutMs) {
      toTitle();
      return;
    }
  } else if (gameScreen === "RESULT") {
    if (
      resultStartedAt > 0 &&
      nowMs - resultStartedAt >= CONFIG.screen.resultTimeoutMs
    ) {
      toTitle();
      return;
    }
  }
  if (gameScreen === "PLAYING") {
    if (nowMs >= playSampleNextAt) {
      playTelemetry.push({
        t: round((nowMs - startTime) / 1000),
        bpm: heartbeatSensorOK ? currentBPM : null,
        fear: constrain(fearLevel, 0, 1),
        state: monster ? monster.state : "NONE"
      });
      maxBPMSeen = max(
        maxBPMSeen,
        heartbeatSensorOK ? currentBPM : 0
      );
      playSampleNextAt = nowMs + 1000;
    }
  }
}

function finishPlayLog(result) {
  if (!currentPlayLog) return;
  let nowMs = millis();
  let totalSeconds = max(0, (nowMs - startTime) / 1000);
  currentPlayLog["결과"] = result;
  currentPlayLog["총 시간"] = round(totalSeconds * 10) / 10;
  currentPlayLog["최대 fearLevel"] =
    round(maximumFearLevel * 1000) / 1000;
  currentPlayLog["HUNT 진입 횟수"] = huntEntryCount;
  if (!Array.isArray(window.theLastSignalPlayLog)) {
    window.theLastSignalPlayLog = [];
  }
  window.theLastSignalPlayLog.push(currentPlayLog);
  try {
    console.table(window.theLastSignalPlayLog);
  } catch (_) {}
}

function updateGame() {
  if (!reportMissingPlayer("updateGame")) return;
  if (gameScreen === "TITLE" || gameScreen === "RESULT") return;
  if (gameScreen === "CALIBRATION") {
    updateCalibration();
    return;
  }
  if (gameEnded) return;

  updateCalibration();
  updateFearLevel();
maximumFearLevel = max(maximumFearLevel, fearLevel);

  if (calibrationActive) return;

  updatePlayer();
  updateFlashlightRotation();
  updatePickups();
  updateHeartbeatTelemetry();
updateGlimpse(millis());
updateSignalDistortion(millis());
updateObjectiveGuidance(millis());

  // 손전등 배터리 소모
  batteryLevel = max(
    0,
batteryLevel - deltaTime * CONFIG.battery.drainPerMs
  );

  updateMonster();

  // 출구 도달
  if (
    collectedCores >= 3 &&
    dist(
      player.x,
      player.y,
      exitPoint.x,
      exitPoint.y
    ) < 30
  ) {

    gameEnded = true;
    gameResult = "escaped";
  endedAtMs = millis();
  gameScreen = "RESULT";
  resultStartedAt = millis();
  finishPlayLog("escaped");
  HorrorAudio.stopFade(0.65);
  if (outcomeCueTimer !== null) clearTimeout(outcomeCueTimer);
  outcomeCueTimer = setTimeout(() => {
    outcomeCueTimer = null;
    if (gameScreen === "RESULT" && gameResult === "escaped") {
      HorrorAudio.playVictoryCue();
    }
  }, 720);
  }
}


// =====================================
// 화면 UI
// =====================================

function drawFaceWireframe(x, y, w, h) {
  let faceLandmarks =
    faceLandmarkResults &&
    faceLandmarkResults.faceLandmarks &&
    faceLandmarkResults.faceLandmarks[0];
  if (
    !faceLandmarks ||
    faceLandmarks.length === 0 ||
    millis() - lastWebcamSeenAt > 1000
  ) {
    faceLandmarks = null;
  }

  let pushed = false;
  let contextSaved = false;
  try {
    push();
    pushed = true;
    drawingContext.save();
    contextSaved = true;
    if (!faceLandmarks) return drawFaceGuideFrameContent(x, y, w, h);
    return drawFaceWireframeContent(x, y, w, h, faceLandmarks);
  } catch (error) {
    if (!faceWireframeErrorLogged) {
      console.error("[FaceWireframe] Rendering failed.", error);
      faceWireframeErrorLogged = true;
    }
    return null;
  } finally {
    try {
      if (contextSaved) drawingContext.restore();
    } finally {
      if (pushed) pop();
    }
  }
}

function drawFaceGuideFrameContent(x, y, w, h) {
  let scaleFactor = min(w / 200, h / 115);
  let boxW = w * 0.48;
  let boxH = h * 0.72;
  let boxLeft = x + (w - boxW) / 2;
  let boxRight = boxLeft + boxW;
  let boxTop = y + (h - boxH) / 2;
  let boxBottom = boxTop + boxH;
  let corner = min(boxW, boxH) * 0.16;
  let targetColor = color(0, 255, 204);
  let scanY = lerp(
    boxTop + 4 * scaleFactor,
    boxBottom - 4 * scaleFactor,
    (sin(frameCount * 0.032) + 1) * 0.5
  );

  stroke(0, 255, 204, 185);
  strokeWeight(max(0.8, 0.9 * scaleFactor));
  noFill();
  line(boxLeft, boxTop + corner, boxLeft, boxTop);
  line(boxLeft, boxTop, boxLeft + corner, boxTop);
  line(boxRight - corner, boxTop, boxRight, boxTop);
  line(boxRight, boxTop, boxRight, boxTop + corner);
  line(boxLeft, boxBottom - corner, boxLeft, boxBottom);
  line(boxLeft, boxBottom, boxLeft + corner, boxBottom);
  line(boxRight - corner, boxBottom, boxRight, boxBottom);
  line(boxRight, boxBottom - corner, boxRight, boxBottom);
  stroke(0, 255, 204, 220);
  strokeWeight(max(0.7, 0.8 * scaleFactor));
  line(boxLeft + 4 * scaleFactor, scanY, boxRight - 4 * scaleFactor, scanY);

  return { boxTop, boxRight, targetColor, tracked: false };
}

function drawFaceWireframeContent(x, y, w, h, faceLandmarks) {

  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  for (let landmark of faceLandmarks) {
    minX = min(minX, landmark.x);
    maxX = max(maxX, landmark.x);
    minY = min(minY, landmark.y);
    maxY = max(maxY, landmark.y);
  }

  let scaleFactor = min(w / 200, h / 115);
  let warning = gameScreen !== "TITLE" && camStress > 0.38;
  let targetColor = warning
    ? color(255, 51, 51)
    : color(0, 255, 204);
  let boxLeft = x + (1 - maxX) * w;
  let boxRight = x + (1 - minX) * w;
  let boxTop = y + minY * h;
  let boxBottom = y + maxY * h;
  let jitterX = warning
    ? random(-1.2 * scaleFactor, 1.2 * scaleFactor)
    : 0;
  let jitterY = warning
    ? random(-1.2 * scaleFactor, 1.2 * scaleFactor)
    : 0;
  boxLeft += jitterX;
  boxRight += jitterX;
  boxTop += jitterY;
  boxBottom += jitterY;

  let nodeIndexes = [
    10, 109, 338, 67, 297, 54, 284, 162, 389,
    132, 361, 172, 397, 136, 365, 150, 379, 152,
    70, 300, 105, 334, 107, 336,
    33, 263, 133, 362, 159, 386, 145, 374,
    168, 6, 1, 98, 327, 61, 291, 0, 17
  ];
  let uniqueNodeIndexes = [];
  for (let index of nodeIndexes) {
    if (
      uniqueNodeIndexes.indexOf(index) === -1 &&
      faceLandmarks[index]
    ) {
      uniqueNodeIndexes.push(index);
    }
  }

  let wirePoints = {};
  for (let index of uniqueNodeIndexes) {
    wirePoints[index] = {
      x: x + (1 - faceLandmarks[index].x) * w,
      y: y + faceLandmarks[index].y * h
    };
  }

  let wireTriangles = [
    [10, 109, 168],
    [10, 338, 168],
    [109, 67, 70],
    [338, 297, 300],
    [67, 54, 33],
    [297, 284, 263],
    [54, 162, 132],
    [284, 389, 361],
    [162, 172, 98],
    [389, 397, 327],
    [172, 136, 61],
    [397, 365, 291],
    [136, 150, 17],
    [365, 379, 17],
    [150, 152, 17],
    [379, 152, 17],
    [168, 6, 1],
    [6, 98, 1],
    [6, 327, 1],
    [98, 61, 1],
    [327, 291, 1],
    [61, 0, 17],
    [291, 0, 17],
    [105, 33, 159],
    [334, 263, 386],
    [107, 133, 145],
    [336, 362, 374],
    [70, 105, 33],
    [300, 334, 263]
  ];
  stroke(
    warning ? 255 : 0,
    warning ? 51 : 255,
    warning ? 51 : 210,
    165
  );
  strokeWeight(0.9 * scaleFactor);
  noFill();
  for (let triangleIndexes of wireTriangles) {
    let pointA = wirePoints[triangleIndexes[0]];
    let pointB = wirePoints[triangleIndexes[1]];
    let pointC = wirePoints[triangleIndexes[2]];
    if (!pointA || !pointB || !pointC) continue;
    triangle(
      pointA.x,
      pointA.y,
      pointB.x,
      pointB.y,
      pointC.x,
      pointC.y
    );
  }

  let wireContours = [
    [109, 67, 54, 162, 172, 136, 150, 152],
    [338, 297, 284, 389, 397, 365, 379, 152],
    [70, 105, 107, 133, 145, 159, 33, 70],
    [300, 334, 336, 362, 374, 386, 263, 300],
    [61, 0, 291, 17, 61],
    [98, 1, 327]
  ];
  stroke(
    warning ? 255 : 0,
    warning ? 51 : 255,
    warning ? 51 : 210,
    130
  );
  strokeWeight(0.9 * scaleFactor);
  noFill();
  for (let contour of wireContours) {
    beginShape();
    for (let index of contour) {
      let point = wirePoints[index];
      if (!point) continue;
      vertex(point.x, point.y);
    }
    endShape();
  }

  noStroke();
  fill(
    warning ? 255 : 0,
    warning ? 51 : 255,
    warning ? 51 : 210,
    240
  );
  drawingContext.save();
  try {
    drawingContext.shadowBlur = (warning ? 7 : 4) * scaleFactor;
    drawingContext.shadowColor = warning ? "#ff3333" : "#00ffd2";
    for (let index of uniqueNodeIndexes) {
      let point = wirePoints[index];
      if (!point) continue;
      drawingContext.beginPath();
      drawingContext.arc(
        point.x,
        point.y,
        1.8 * scaleFactor,
        0,
        TWO_PI
      );
      drawingContext.fill();
    }
  } finally {
    drawingContext.restore();
  }

  let scanProgress =
    (sin(frameCount * (warning ? 0.055 : 0.032)) + 1) * 0.5;
  let scanY = lerp(
    boxTop + 4 * scaleFactor,
    boxBottom - 4 * scaleFactor,
    scanProgress
  );
  stroke(
    red(targetColor),
    green(targetColor),
    blue(targetColor),
    220
  );
  strokeWeight(0.8 * scaleFactor);
  line(boxLeft, scanY, boxRight, scanY);

  return { boxTop, boxRight, targetColor, tracked: true };
}

function drawHUD() {
  if (!reportMissingPlayer("drawHUD")) return;

  push();

  textAlign(LEFT, TOP);
  noStroke();

  // 왼쪽 상단 패널
  fill(5, 8, 11, 210);
  rect(18, 18, 290, 115, 9);

  fill(125, 235, 215);
  textSize(17);
  textStyle(BOLD);

  text("THE LAST SIGNAL", 32, 30);

  fill(135, 150, 155);
  textSize(10);
  textStyle(NORMAL);

  text("ABANDONED FACILITY  /  SECTOR 01", 32, 57);

  fill(225);
  textSize(12);

  text(
    "신호 코어 : " + collectedCores + " / 3",
    32,
    83
  );

  fill(155, 165, 170);

  let elapsedEnd = endedAtMs === null ? millis() : endedAtMs;
  let elapsed = floor((elapsedEnd - startTime) / 1000);

  let minutes = floor(elapsed / 60);
  let seconds = elapsed % 60;

  let timeText =
    nf(minutes, 2) + ":" + nf(seconds, 2);

  text("생존 시간 : " + timeText, 32, 105);


  // 우측 상단 3단 모니터 레이아웃
  let panelX = width - 240;
  let cardWidth = 220;
  let webcamY = 18;
  let webcamHeight = 135;
  let heartY = 163;
  let heartHeight = 95;
  let batteryY = 268;
  let batteryHeight = 78;

  // 카드 공통 스타일
  fill(5, 12, 15, 225);
  stroke(70, 120, 125, 160);
  strokeWeight(1);
  rect(panelX, webcamY, cardWidth, webcamHeight, 7);
  rect(panelX, heartY, cardWidth, heartHeight, 7);
  rect(panelX, batteryY, cardWidth, batteryHeight, 7);
  noStroke();

  // 1. 웹캠 야간 투시 화면
  fill(3, 16, 18);
  rect(panelX + 10, webcamY + 10, cardWidth - 20, 115, 4);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(
    panelX + 10,
    webcamY + 10,
    cardWidth - 20,
    115
  );
  drawingContext.clip();

  if (
    webcamReady &&
    webcamVideo.readyState >= 2 &&
    webcamVideo.videoWidth > 0 &&
    webcamVideo.videoHeight > 0
  ) {
    drawingContext.save();
    drawingContext.translate(
      panelX + cardWidth - 10,
      webcamY + 10
    );
    drawingContext.scale(-1, 1);
  drawingContext.filter = WEBCAM_DISPLAY_FILTER;
    drawingContext.drawImage(
      webcamVideo,
      0,
      0,
      cardWidth - 20,
      115
    );
    drawingContext.restore();

    let wireframe = drawFaceWireframe(
      panelX + 10,
      webcamY + 10,
      cardWidth - 20,
      115
    );
    if (wireframe && wireframe.tracked) {
      let boxTop = wireframe.boxTop;
      let boxRight = wireframe.boxRight;
      let targetColor = wireframe.targetColor;

        // 우측 상단 생체 추적 라벨
        noStroke();
        fill(targetColor);
        textAlign(RIGHT, BOTTOM);
        textSize(7);
        text(
          "ID: SUBJECT_01",
          boxRight + 1,
          boxTop - 8
        );
        text(
          "LINK: ACTIVE",
          boxRight + 1,
          boxTop - 1
        );
    }
    noStroke();
    fill(
      camStress > 0.45 ? 255 : 150,
      camStress > 0.45 ? 70 : 210,
      camStress > 0.45 ? 65 : 205,
      220
    );
    textAlign(LEFT, BOTTOM);
    textSize(9);
    text(
distortion >= CONFIG.signal.distortionHudTextThreshold &&
floor(millis() / 400) % 5 === 1
  ? "STRESS : ERR"
  :   "REACTION (EST.) : " +
    nf(floor(camStress * 100), 2) + "%",
      panelX + 14,
      webcamY + 121
    );
    if (isLookingAway) {
      textAlign(RIGHT, BOTTOM);
      textSize(7);
      text(
        "GAZE AWAY",
        panelX + cardWidth - 14,
        webcamY + 121
      );
    }
  } else {
    fill(8, 18, 20);
    rect(panelX + 10, webcamY + 10, cardWidth - 20, 115);

    for (let i = 0; i < 60; i++) {
      fill(
        random(30, 90),
        random(70, 130),
        random(70, 130),
        random(30, 100)
      );
      rect(
        random(panelX + 10, panelX + cardWidth - 10),
        random(webcamY + 10, webcamY + 125),
        random(1, 16),
        1
      );
    }

    fill(150, 210, 205);
    textAlign(CENTER, CENTER);
    textSize(15);
    text("NO SIGNAL", panelX + cardWidth / 2, webcamY + 67);
    drawFaceWireframe(
      panelX + 10,
      webcamY + 10,
      cardWidth - 20,
      115
    );
  }

  // 가로 스캔라인
  noFill();
  stroke(100, 230, 215, 38);
  strokeWeight(1);
  for (let y = webcamY + 12; y < webcamY + 124; y += 4) {
    line(panelX + 10, y, panelX + cardWidth - 10, y);
  }
  drawingContext.restore();
  noStroke();

  // 2. 심박수 및 실시간 ECG
  fill(130, 220, 210);
  textAlign(LEFT, TOP);
  textSize(10);
  text("HEART RATE", panelX + 12, heartY + 10);

  fill(230, 245, 242);
  textSize(18);
  let bpmText = currentBPM + " BPM" +
    (!heartbeatSensorOK ? "  SIM" : "");
  if (
    distortion >= CONFIG.signal.distortionHudTextThreshold &&
    floor(millis() / 400) % 5 === 0
  ) {
    bpmText = "ERR";
  }
  text(bpmText, panelX + 12, heartY + 27);

  let ecgX = panelX + 12;
  let ecgY = heartY + 58;
  let ecgWidth = cardWidth - 24;
  let ecgHeight = 25;

  stroke(35, 125, 115);
  strokeWeight(1);
  line(ecgX, ecgY + ecgHeight / 2, ecgX + ecgWidth, ecgY + ecgHeight / 2);

  noFill();
  let ecgColor = lerpColor(
    color(120, 255, 220),
    color(255, 55, 55),
    fearLevel
  );
  stroke(ecgColor);
  strokeWeight(1.5);
  beginShape();
  for (let i = 0; i < ecgSamples.length; i++) {
    let x = ecgX + (i / (ecgSamples.length - 1)) * ecgWidth;
    let flatPhase = floor(millis() / 400) % 8 === 0 &&
      i > ecgSamples.length * 0.3 &&
      i < ecgSamples.length * 0.55;
    let noise = distortion * sin(i * 1.73 + millis() * 0.023) * 3.8;
    let y = ecgY + ecgHeight / 2 -
      (flatPhase ? 0 : ecgSamples[i] * ecgHeight * 0.55) +
      noise;
    vertex(x, y);
  }
  endShape();
  noStroke();

  if (distortion > 0.05) {
    let rgbOffset = 0.5 + distortion * 1.2;
    stroke(255, 55, 55, 35 * distortion);
    strokeWeight(0.7);
    line(ecgX - rgbOffset, ecgY + 2, ecgX + ecgWidth - rgbOffset, ecgY + 2);
    stroke(55, 255, 220, 35 * distortion);
    line(ecgX + rgbOffset, ecgY + ecgHeight - 2,
      ecgX + ecgWidth + rgbOffset, ecgY + ecgHeight - 2);
    noStroke();
  }

  if (millis() < glimpseLostHudUntil) {
    fill(255, 70, 70, 220);
    textAlign(CENTER, CENTER);
    textSize(14);
    text("SIGNAL LOST", panelX + cardWidth / 2, heartY + heartHeight / 2);
  }

  // 3. 손전등 배터리
  fill(150, 220, 240);
  textAlign(LEFT, TOP);
  textSize(10);
  text("FLASHLIGHT POWER", panelX + 12, batteryY + 10);

  fill(235);
  textSize(18);
  text(floor(batteryLevel) + "%", panelX + 12, batteryY + 27);

  fill(45, 52, 58);
  rect(panelX + 12, batteryY + 56, cardWidth - 24, 10, 5);

  fill(
    batteryLevel > 30
      ? color(65, 190, 200)
      : color(220, 65, 55)
  );
  rect(
    panelX + 12,
    batteryY + 56,
    (cardWidth - 24) * batteryLevel / 100,
    10,
    5
  );

 if (millis() < batteryFlashUntil) {
 fill(255, 70, 55, 170);
 rect(panelX + 12, batteryY + 56, cardWidth - 24, 10, 5);
 }


  // 하단 조작 안내
  fill(5, 8, 11, 195);
  rect(18, height - 47, 360, 30, 6);

  fill(180, 190, 195);
  textSize(11);

  text(
    "WASD: 이동 / 조준   SPACE: 플래시   R: 재시작",
    30,
    height - 38
  );


  // 출구 안내
  if (collectedCores < 3) {

    fill(235, 180, 90);
    textAlign(CENTER);
    textSize(13);

    text(
      "출구를 열려면 신호 코어 3개를 찾으세요",
      width / 2,
      24
    );

  } else {

    fill(100, 255, 165);
    textAlign(CENTER);
    textSize(13);

    text(
      "EXIT UNLOCKED - FIND THE EXIT",
      width / 2,
      24
    );
  }


  pop();
}


// =====================================
// 게임 종료 화면
// =====================================

function drawEndScreen() {

  fill(0, 0, 0, 220);
  noStroke();
  rect(0, 0, width, height);

  textAlign(CENTER, CENTER);

  if (gameResult === "escaped") {

    fill(90, 245, 155);
    textSize(42);

    text(
      "YOU ESCAPED",
      width / 2,
      height / 2 - 25
    );

    fill(220);
    textSize(16);

    text(
      "THE SIGNAL HAS BEEN RESTORED",
      width / 2,
      height / 2 + 23
    );

  } else {

    fill(235, 65, 55);
    textSize(42);

    text(
      "SIGNAL LOST",
      width / 2,
      height / 2 - 25
    );

    fill(220);
    textSize(16);

    text(
      "괴물에게 잡혔습니다",
      width / 2,
      height / 2 + 23
    );
  }

  fill(170);
  textSize(13);

  text(
    "R 키를 눌러 재시작",
    width / 2,
    height / 2 + 75
  );

let elapsedSeconds = endedAtMs && startTime
? max(0, (endedAtMs - startTime) / 1000)
: 0;
let samplesWithFear = playTelemetry.filter(sample =>
Number.isFinite(sample.fear)
);
let averageFear = samplesWithFear.length
? samplesWithFear.reduce((sum, sample) => sum + sample.fear, 0) /
  samplesWithFear.length
: 0;
let maxFear = maximumFearLevel;
let bpmRise =
baselineBPM !== null
  ? max(0, maxBPMSeen - baselineBPM)
  : null;
let graphX = width / 2 - 200;
let graphY = height / 2 + 118;
let graphW = 400;
let graphH = 60;
noFill();
stroke(110, 160, 155);
rect(graphX, graphY, graphW, graphH);

if (playTelemetry.length > 1) {
noFill();
stroke(120, 235, 215);
beginShape();
for (let i = 0; i < playTelemetry.length; i++) {
  let sample = playTelemetry[i];
  let x = graphX + (i / (playTelemetry.length - 1)) * graphW;
  let y = graphY + graphH - sample.fear * graphH;
  vertex(x, y);
}
endShape();
}
noStroke();
for (let event of playEvents) {
let total = max(1, elapsedSeconds);
let x = graphX + constrain(event.t / total, 0, 1) * graphW;
fill(255, 190, 90);
circle(x, graphY + 8, 5);
}

fill(180);
textSize(11);
textAlign(CENTER, TOP);
text(
"PLAY " + nf(elapsedSeconds, 1, 1) + "s  /  " +
"MAX BPM +" + (bpmRise === null ? "N/A" : bpmRise) +
"  /  움찔거림 " + flinchCount,
width / 2,
graphY + 70
);
text(
"긴장 지수 " + round(averageFear * 100) +
"  /  최대 " + round(maxFear * 100),
width / 2,
graphY + 88
);
textSize(9);
fill(140);
text(
"심박수와 얼굴 움직임으로 추정한 수치이며, 의학적 측정이 아닙니다.",
width / 2,
graphY + 108
);
}

function drawDeveloperMap() {
  const mapScale = min(
    width / worldWidth,
    height / worldHeight
  );
  const mapWidth = worldWidth * mapScale;
  const mapHeight = worldHeight * mapScale;
  const mapX = (width - mapWidth) / 2;
  const mapY = (height - mapHeight) / 2;

  push();
  translate(mapX, mapY);
  scale(mapScale);
  drawMap(true);
  drawItems();

  if (monsterActive && monster) {
    drawMonster();
    drawDeveloperMarker(
      monster.x,
      monster.y,
      24,
      monster.state || "ACTIVE",
      color(125, 255, 215),
      mapScale
    );
  } else if (monsterStart) {
    drawDeveloperMarker(
      monsterStart.x,
      monsterStart.y,
      20,
      "DORMANT",
      color(125, 255, 215, 190),
      mapScale
    );
  }

  drawDeveloperMarker(
    player.x,
    player.y,
    18,
    "PLAYER",
    color(245, 255, 230),
    mapScale
  );
  pop();
}

function drawDeveloperMarker(x, y, diameter, label, markerColor, mapScale) {
  push();
  translate(x, y);
  noFill();
  stroke(markerColor);
  strokeWeight(1.5 / mapScale);
  circle(0, 0, diameter / mapScale);
  noStroke();
  fill(markerColor);
  textAlign(CENTER, CENTER);
  textSize(10 / mapScale);
  text(label, 0, -diameter / mapScale);
  pop();
}

function drawDeveloperModeStatus() {
  push();
  noStroke();
  fill(125, 255, 215);
  textAlign(LEFT, TOP);
  textSize(12);
  text("DEV MODE (V: 끄기)", 12, 12);
  pop();
}


// =====================================
// 메인 실행
// =====================================

function drawCalibrationOverlay() {
  if (!calibrationActive) return;
  push();
  fill(5, 10, 12, 235);
  noStroke();
  rect(width / 2 - 250, height / 2 - 72, 500, 144, 10);

  fill(170, 235, 220);
  textAlign(CENTER, CENTER);
  textSize(20);
  text("센서를 잡고 편안히 호흡하세요", width / 2, height / 2 - 35);
  textSize(12);
  fill(145, 185, 178);
  text("스페이스 키로 캘리브레이션 건너뛰기", width / 2, height / 2 + 42);

  fill(200, 235, 225);
  text(
    isSensorConnected
      ? "현재 BPM: " + currentBPM
      : "NO PULSE - CHECK SENSOR",
    width / 2,
    height / 2 - 8
  );
  text(
    baselineBPM === null
      ? "BASELINE LOCKING..."
      : "BASELINE LOCKED: " + round(baselineBPM) + " BPM",
    width / 2,
    height / 2 + 16
  );
  if (!webcamSensorOK) {
    text("FACE NOT FOUND", width / 2, height / 2 + 54);
  }

  let progress = constrain(
    (millis() - calibrationStartMs) / CONFIG.screen.calibrationMaxMs,
    0,
    1
  );
  noFill();
  stroke(75, 120, 115);
  rect(width / 2 - 190, height / 2 + 5, 380, 16, 8);
  noStroke();
  fill(125, 220, 200);
  rect(width / 2 - 188, height / 2 + 7, 376 * progress, 12, 6);
  pop();
}

function drawSignalDistortionOverlay() {
  if (distortion <= 0.01) return;
  push();
  noStroke();
  let particleCount = floor(
    distortion * 52 * (liteMode ? 0.5 : 1)
  );
  let alphaLimit = distortion * CONFIG.signal.maxNoiseAlpha;
  for (let i = 0; i < particleCount; i++) {
    let x = random(width);
    let y = random(height);
    fill(
      random(140, 210),
      random(170, 255),
      random(170, 255),
      random(3, max(4, alphaLimit))
    );
    rect(x, y, random(1, 3), 1);
  }

  let panelX = width - 240;
  let cardWidth = 220;
  let rgbOffset = distortion * 1.2;
  stroke(255, 70, 70, 20 * distortion);
  strokeWeight(1);
  for (let y = 20; y < height - 80; y += 18) {
    line(panelX - rgbOffset, y, panelX + cardWidth - rgbOffset, y);
  }
  stroke(80, 255, 220, 20 * distortion);
  for (let y = 24; y < height - 80; y += 18) {
    line(panelX + rgbOffset, y, panelX + cardWidth + rgbOffset, y);
  }
  pop();
}

function drawDebugOverlay() {
  if (!debugOverlayEnabled) return;
  let status = window.theLastSignalDebug || {};
  let heartStatus = heartbeatSensorOK ? "OK" : "NG";
  let webcamStatus = webcamSensorOK ? "OK" : "NG";
  let lastFlinchText = lastFlinchAt > 0
    ? nf((millis() - lastFlinchAt) / 1000, 1, 1) + " sec ago"
    : "NONE";
  push();
  fill(5, 8, 11, 220);
  noStroke();
  rect(18, height - 172, 270, 154, 8);
  fill(145, 225, 210);
  textAlign(LEFT, TOP);
  textSize(12);
  text(
    "F3 SENSOR DEBUG\n" +
    "baselineBPM: " + (baselineBPM === null ? "N/A" : nf(baselineBPM, 0, 1)) + "\n" +
    "current BPM: " + nf(currentBPM, 0, 1) + "\n" +
    "camStress: " + nf(camStress, 1, 3) + "\n" +
    "heartScore: " + nf(heartScore, 1, 3) + "\n" +
    "camScore: " + nf(camScore, 1, 3) + "\n" +
    "fearLevel: " + nf(fearLevel, 1, 3) + "\n" +
    "심박 " + heartStatus + " / 웹캠 " + webcamStatus + "\n" +
    "last flinch: " + lastFlinchText + "\n" +
    "FPS: " + nf(frameRate(), 1, 1) +
    " / face: " + nf(faceAnalysisLoading ? 0 : faceAnalysisIntervalMs, 1, 1) +
    "ms / MODE: " + (liteMode ? "LITE" : "FULL"),
    30,
    height - 142
  );
  pop();
}

function drawObjectiveGuidance() {
  if (gameEnded || !player) return;
  let nowMs = millis();
  let target = getObjectiveTarget();
  if (!target) return;

  if (nowMs < guidanceHintUntil) {
    let dx = target.x - player.x;
    let dy = target.y - player.y;
    let angle = atan2(dy, dx);
    let centerX = width * 0.5;
    let centerY = height * 0.5;
    let radiusX = max(80, width * 0.43);
    let radiusY = max(80, height * 0.43);
    let arrowX = constrain(
      centerX + cos(angle) * radiusX,
      38,
      width - 38
    );
    let arrowY = constrain(
      centerY + sin(angle) * radiusY,
      38,
      height - 38
    );
    let targetDistance = dist(player.x, player.y, target.x, target.y);
    let distanceRatio = constrain(
      targetDistance / (TILE * CONFIG.guidance.pingDistanceTiles),
      0,
      1
    );
    let signalPercent = round(38 + (1 - distanceRatio) * 62);

    push();
    translate(arrowX, arrowY);
    rotate(angle);
    noStroke();
    fill(105, 235, 215, 230);
    triangle(14, 0, -10, -8, -10, 8);
    pop();

    noStroke();
    fill(105, 235, 215);
    textAlign(CENTER, CENTER);
    textSize(11);
    text(
      (collectedCores >= 3 ? "EXIT " : "SIGNAL ") +
      signalPercent + "%",
      constrain(arrowX, 52, width - 52),
      constrain(arrowY + 18, 52, height - 52)
    );
  }

  if (nowMs < coreStoryUntil && coreStoryText) {
    let elapsed = CONFIG.logTypeDurationMs -
      (coreStoryUntil - nowMs);
    let progress = constrain(
      elapsed / CONFIG.logTypeDurationMs,
      0,
      1
    );
    let visibleLength = floor(coreStoryText.length * progress);
    let visibleText = coreStoryText.substr(0, visibleLength);
    push();
    textAlign(CENTER, CENTER);
    textSize(12);
    let boxWidth = min(620, width - 40);
    let boxHeight = 38;
    let boxY = height - 94;
    fill(5, 10, 12, 220);
    noStroke();
    rect(
      width / 2 - boxWidth / 2,
      boxY - boxHeight / 2,
      boxWidth,
      boxHeight,
      6
    );
    fill(155, 230, 215);
    text(visibleText, width / 2, boxY);
    pop();
  }
}

function getCameraStatus() {
  if (!webcamReady) {
    return { value: "연결 안 됨", ready: false };
  }

  let faceRecentlySeen = millis() - lastWebcamSeenAt <= 1000;
  return faceRecentlySeen
    ? { value: "얼굴 인식됨", ready: true }
    : { value: "얼굴 없음", ready: false };
}

function getHeartStatus() {
  if (!isSensorConnected) {
    return { value: "연결 안 됨", ready: false };
  }

  let nowMs = millis();
  let validRecentBpm =
    nowMs - lastHeartbeatReceiveAt <= 3000 &&
    Number.isFinite(currentBPM) &&
    currentBPM >= FEAR_CONFIG.bpmLow &&
    currentBPM <= FEAR_CONFIG.bpmHigh;
  return validRecentBpm
    ? { value: "정상 · " + Math.round(currentBPM) + " BPM", ready: true }
    : { value: "신호 없음", ready: false };
}

function drawTitleScreen() {
  background(3, 8, 10);
  push();
  textAlign(CENTER, CENTER);
  fill(170, 235, 220);
  let logoSize = min(height * 0.055, 42);
  textSize(logoSize);
  let glitch = floor(millis() / 500) % 3 === 0
    ? random(-1.5, 1.5)
    : 0;
  text("THE LAST SIGNAL", width / 2 + glitch, height * 0.07);
  fill(115, 235, 215);
  textSize(logoSize * 0.4);
  text(CONFIG.title.subtitle, width / 2, height * 0.125);

  let titleTextSize = constrain(
    height * CONFIG.title.stepsTitleSizeRatio,
    CONFIG.title.stepsTitleMinSize,
    CONFIG.title.stepsTitleMaxSize
  );
  let stepTextSize = constrain(
    height * CONFIG.title.stepsTextSizeRatio,
    CONFIG.title.stepsTextMinSize,
    CONFIG.title.stepsTextMaxSize
  );
  let stepLineGap = stepTextSize * CONFIG.title.stepsLineSpacing;
  let titleStepGap = stepLineGap * CONFIG.title.stepsTitleSpacing;
  let controlsGap = stepLineGap * CONFIG.title.controlsSpacing;
  let controlsTextSize = stepTextSize * 0.85;
  let stepsContentHeight =
    titleTextSize / 2 +
    titleStepGap +
    stepLineGap * 2 +
    controlsGap +
    controlsTextSize / 2;
  let cardY = height * 0.205;
  let cardMargin = height * CONFIG.title.stepsCardMarginRatio;
  let promptY = height * CONFIG.title.startPromptYRatio;
  let promptMargin = height * CONFIG.title.stepsPromptMarginRatio;
  let maxCardHeight = max(
    0,
    promptY -
      promptMargin -
      cardY -
      cardMargin -
      stepsContentHeight
  );
  let cardW = min(
    width * 0.39,
    height * 0.6875,
    maxCardHeight * 440 / 250
  );
  let cardH = cardW * 250 / 440;
  let cardGap = min(width * 0.035, height * 0.05);
  let groupW = cardW * 2 + cardGap;
  let leftX = (width - groupW) / 2;
  let rightX = leftX + cardW + cardGap;
  let inset = cardW * 0.023;
  let videoX = leftX + inset;
  let videoY = cardY + inset;
  let videoW = cardW - inset * 2;
  let videoH = cardH - inset * 2;

  fill(5, 14, 16, 245);
  stroke(70, 140, 135);
  strokeWeight(1.5);
  rect(leftX, cardY, cardW, cardH, 10);
  noStroke();
  fill(8, 18, 20);
  rect(videoX, videoY, videoW, videoH, 5);

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(videoX, videoY, videoW, videoH);
  drawingContext.clip();
  let wireframeX = videoX;
  let wireframeY = videoY;
  let wireframeW = videoW;
  let wireframeH = videoH;
  if (
    webcamReady &&
    webcamVideo &&
    webcamVideo.readyState >= 2 &&
    webcamVideo.videoWidth > 0 &&
    webcamVideo.videoHeight > 0
  ) {
    let sourceRatio = webcamVideo.videoWidth / webcamVideo.videoHeight;
    let targetRatio = videoW / videoH;
    let drawW = videoW;
    let drawH = videoH;
    let offsetX = 0;
    let offsetY = 0;
    if (sourceRatio > targetRatio) {
      drawW = videoH * sourceRatio;
      offsetX = (videoW - drawW) / 2;
    } else {
      drawH = videoW / sourceRatio;
      offsetY = (videoH - drawH) / 2;
    }
    wireframeX = videoX + offsetX;
    wireframeY = videoY + offsetY;
    wireframeW = drawW;
    wireframeH = drawH;

    drawingContext.save();
    drawingContext.translate(videoX + videoW - offsetX, videoY + offsetY);
    drawingContext.scale(-1, 1);
    drawingContext.filter = WEBCAM_DISPLAY_FILTER;
    drawingContext.drawImage(webcamVideo, 0, 0, drawW, drawH);
    drawingContext.restore();
  } else {
    fill(145, 225, 210);
    textAlign(CENTER, CENTER);
    textSize(min(height * 0.022, 17));
    text("카메라를 허용해 주세요", leftX + cardW / 2, cardY + cardH / 2);
  }
  drawFaceWireframe(wireframeX, wireframeY, wireframeW, wireframeH);
  drawingContext.restore();

  fill(5, 14, 16, 245);
  stroke(70, 140, 135);
  rect(rightX, cardY, cardW, cardH, 10);
  noStroke();
  fill(145, 225, 210);
  textAlign(CENTER, CENTER);
  textSize(min(height * 0.03, 23));
  text("사전 점검", rightX + cardW / 2, cardY + cardH * 0.19);

  let heartStatus = getHeartStatus();
  let cameraStatus = getCameraStatus();
  let checks = [
    { label: "심박 센서", value: heartStatus.value, ready: heartStatus.ready },
    { label: "카메라", value: cameraStatus.value, ready: cameraStatus.ready },
    {
      label: "사운드",
      value: HorrorAudio.context ? "준비됨" : "아무 키나 누르세요",
      ready: !!HorrorAudio.context
    }
  ];
  textAlign(LEFT, CENTER);
  textSize(min(height * 0.024, 18));
  for (let i = 0; i < checks.length; i++) {
    let rowY = cardY + cardH * (0.39 + i * 0.22);
    fill(checks[i].ready ? color(65, 225, 135) : color(245, 75, 70));
    circle(rightX + cardW * 0.12, rowY, min(cardW * 0.025, 14));
    fill(220, 240, 235);
    text(checks[i].label, rightX + cardW * 0.2, rowY - cardH * 0.035);
    fill(checks[i].ready ? color(125, 235, 175) : color(240, 125, 115));
    textSize(min(height * 0.02, 15));
    text(checks[i].value, rightX + cardW * 0.2, rowY + cardH * 0.04);
    textSize(min(height * 0.024, 18));
  }

  let stepsY = cardY + cardH + cardMargin + titleTextSize / 2;
  fill(140, 225, 210);
  textAlign(CENTER, CENTER);
  textSize(titleTextSize);
  text(CONFIG.title.stepsTitle, width / 2, stepsY);
  fill(205, 225, 220);
  textSize(stepTextSize);
  for (let i = 0; i < CONFIG.title.steps.length; i++) {
    text(
      CONFIG.title.steps[i],
      width / 2,
      stepsY + titleStepGap + stepLineGap * i
    );
  }

  fill(165, 205, 198);
  textSize(controlsTextSize);
  text(
    "WASD 이동·조준   SPACE 플래시",
    width / 2,
    stepsY + titleStepGap + stepLineGap * 2 + controlsGap
  );

  let promptAlpha = 0.7 + 0.3 * sin(TWO_PI * millis() / 1000);
  fill(220, 245, 238, 255 * promptAlpha);
  textSize(min(height * 0.036, 29));
  text("스페이스 키를 눌러 시작 · 사운드 활성화", width / 2, promptY);
  fill(170, 200, 195);
  textSize(min(height * 0.016, 12));
  text("카메라 영상은 저장되지 않습니다.", width / 2, height * 0.93);
  pop();
}

function draw() {
  updateScreenState(millis());
  if (webcamReady) updateFaceAnalysis();
  updateGame();
  updateProceduralAudio();
  updateBgm();
  updateCamera();

  background(5, 7, 10);

  if (gameScreen === "TITLE") {
    drawTitleScreen();
    return;
  }
  if (!reportMissingPlayer("draw")) return;

  if (
    developerMode &&
    gameScreen === "PLAYING" &&
    player
  ) {
    drawDeveloperMap();
    drawDeveloperModeStatus();
    return;
  }

  push();

  if (gameResult === "caught" && caughtShakeUntil > millis()) {
    let shakeStrength = map(
      caughtShakeUntil - millis(),
      0,
      700,
      0,
      16
    );
    translate(
      random(-shakeStrength, shakeStrength),
      random(-shakeStrength, shakeStrength)
    );
  }
  if (
    fearLevel >= FEAR_CONFIG.chromaticThreshold &&
    !gameEnded
  ) {
    let jitter = FEAR_CONFIG.chromaticStrengthPx *
      (fearLevel - FEAR_CONFIG.chromaticThreshold) /
      (1 - FEAR_CONFIG.chromaticThreshold);
    translate(
      random(-jitter, jitter),
      random(-jitter, jitter)
    );
  }
  if (
    gameScreen === "PLAYING" &&
    monsterActive &&
    monster &&
    monster.state === "HUNT"
  ) {
    let proximity = constrain(
      1 - dist(player.x, player.y, monster.x, monster.y) / (TILE * 3.5),
      0,
      1
    );
    let shake = proximity * 2.4;
    translate(
      sin(millis() * 0.022) * shake,
      cos(millis() * 0.031) * shake * 0.7
    );
  }

  // 플레이어 중심으로 카메라 확대
  translate(
    -cameraX * CAMERA_ZOOM,
    -cameraY * CAMERA_ZOOM
  );

  scale(CAMERA_ZOOM);

  drawMap();
  drawItems();
  if (glimpseActive) {
    drawGlimpseMonster(millis());
  } else {
    drawMonster();
  }
  drawPlayer();

  pop();

  if (collectedCores >= 3) {
    let emergency = (millis() % 900) < 450;

    if (emergency) {
      noStroke();
      fill(255, 35, 35, 24);
      rect(0, 0, width, height);

      fill(160, 20, 20, 220);
      rect(width / 2 - 170, 10, 340, 34, 8);

      fill(255, 210, 210);
      textAlign(CENTER, CENTER);
      textSize(15);
      text("EXIT OVERRIDE  /  INCOMING THREAT", width / 2, 27);
    }
  }

  if (millis() < flashUntil) {
    let flashProgress = (flashUntil - millis()) / 220;
    noStroke();
    fill(255, 247, 205, 230 * flashProgress);
    rect(0, 0, width, height);
  }

  if (gameResult === "caught" && millis() < caughtShakeUntil) {
    noStroke();
    for (let i = 0; i < 140; i++) {
      let noiseX = random(width);
      let noiseY = random(height);
      fill(random(180, 255), random(20, 70), random(20, 60), random(15, 60));
      rect(noiseX, noiseY, random(1, 5), random(1, 3));
    }
  }

  if (fearLevel > 0.15) {
    noStroke();
    let noiseCount = floor(8 + fearLevel * 72);
    let noiseAlpha = 3 + fearLevel * 24;

    for (let i = 0; i < noiseCount; i++) {
      fill(
        random(120, 255),
        random(10, 45),
        random(10, 45),
        random(2, noiseAlpha)
      );
      rect(
        random(width),
        random(height),
        random(1, 4),
        random(1, 2)
      );
    }
  }

  // 조명과 UI는 화면 크기에 맞춰 표시
  drawLighting();
  drawHUD();
  drawObjectiveGuidance();
  drawSignalDistortionOverlay();
  drawCalibrationOverlay();
  drawDebugOverlay();

  if (SHOW_MONSTER_DEBUG) {
    push();
    let debugX = max(8, width - 160);
    noStroke();
    fill(5, 8, 11, 190);
    rect(debugX, height - 34, 152, 22, 4);
    fill(140, 225, 210);
    textAlign(RIGHT, CENTER);
    textSize(10);
    text(
      "MONSTER: " + (monsterActive ? monster.state : "DORMANT"),
      width - 16,
      height - 23
    );
    pop();
  }

  if (gameEnded) {
    drawEndScreen();
  }
}




// =====================================
// 키보드 입력
// =====================================

function keyPressed() {
  if (key === "v" || key === "V") {
    if (!developerModeKeyLatched) {
      developerModeKeyLatched = true;
      if (CONFIG.dev.enabled && gameScreen === "PLAYING" && player) {
        developerMode = !developerMode;
      }
    }
    return false;
  }

  initAudio();
lastAnyKeyAt = millis();
if (key === "f" || key === "F") {
  try {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  } catch (_) {}
  return false;
}
if (pulseSensorButton) {
  pulseSensorButton.style.display =
    gameScreen === "TITLE" ? "" : "none";
}

if (keyIsDown(SHIFT) && (key === "r" || key === "R")) {
  toTitle();
  return false;
}

if (key === "[" || key === "]") {
  let delta = key === "[" ? -0.1 : 0.1;
  HorrorAudio.masterVolume = constrain(
    HorrorAudio.masterVolume + delta,
    0,
    1
  );
  if (HorrorAudio.master && HorrorAudio.context) {
    HorrorAudio.rampLinear(
      HorrorAudio.master.gain,
      HorrorAudio.muted ? 0 : HorrorAudio.masterVolume,
      0.08
    );
  }
  return false;
}

if (gameScreen === "TITLE" && key === " ") {
  safeResetGame();
  return false;
}

if (
  gameScreen === "RESULT" &&
  (key === "r" || key === "R")
) {
      safeResetGame();
  return false;
}

if (keyCode === 114 && keyIsDown(SHIFT)) {
    debugOverlayEnabled = !debugOverlayEnabled;
    return false;
  }

  if (calibrationActive && key === " ") {
    finishCalibration();
    return false;
  }

  if (key === "m" || key === "M") {
    let muted = HorrorAudio.toggleMute();
    console.log("[HorrorAudio] " + (muted ? "muted" : "unmuted"));
    return false;
  }

if (CONFIG.dev.enabled && key === "1" && !isSensorConnected) {
    heartbeatTelemetryMode = "manual";
    heartbeatBpm = constrain(
      heartbeatBpm - 10,
      60,
      160
    );
    currentBPM = heartbeatBpm;
    tensionLevel = constrain(
      (currentBPM - 70) / 50,
      0,
      1
    );
  }

if (CONFIG.dev.enabled && key === "2" && !isSensorConnected) {
    heartbeatTelemetryMode = "manual";
    heartbeatBpm = constrain(
      heartbeatBpm + 10,
      60,
      160
    );
    currentBPM = heartbeatBpm;
    tensionLevel = constrain(
      (currentBPM - 70) / 50,
      0,
      1
    );
  }

  if (gameEnded && (key === "r" || key === "R")) {
    safeResetGame();
  }

if (key === " " && !gameEnded && batteryLevel >= CONFIG.battery.flashCost) {

batteryLevel -= CONFIG.battery.flashCost;
    flashUntil = millis() + 220;
    playFlashSound();

    if (monsterActive && millis() >= monsterStunnedUntil) {
      let distanceToMonster = dist(
        player.x,
        player.y,
        monster.x,
        monster.y
      );
      let monsterAngle = atan2(
        monster.y - player.y,
        monster.x - player.x
      );
      let angleDifference = abs(atan2(
        sin(monsterAngle - flashlightAngle),
        cos(monsterAngle - flashlightAngle)
      ));

      if (
        distanceToMonster <= FLASHLIGHT_BEAM_RANGE_TILES * TILE &&
        angleDifference <= FLASHLIGHT_BEAM_HALF_ANGLE
      ) {
        monsterStunnedUntil = millis() + 2500;
      }
    }

    return false;
  }

  if (key === " " && !gameEnded && batteryLevel < CONFIG.battery.flashCost) {
    try {
      if (HorrorAudio && HorrorAudio.playBatteryElectricity) {
        HorrorAudio.playBatteryElectricity();
      }
    } catch (_) {}
    batteryFlashUntil = millis() + CONFIG.battery.lowFlashDurationMs;
    return false;
  }

  if (
    keyCode === UP_ARROW ||
    keyCode === DOWN_ARROW ||
    keyCode === LEFT_ARROW ||
    keyCode === RIGHT_ARROW
  ) {
    return false;
  }
}

function keyReleased() {
  if (key === "v" || key === "V") {
    developerModeKeyLatched = false;
  }
}

// =====================================
// Arduino / Web Serial 준비
// =====================================

let arduinoPort = null;
let arduinoReader = null;
let serialBuffer = "";
let pulseSensorButton = null;
let serialReconnectTimer = null;
let serialConnecting = false;

async function cleanupPulseSensor() {
  isSensorConnected = false;
  heartbeatTelemetryMode = "auto";
  serialBuffer = "";
  try {
    if (arduinoReader) {
      try { await arduinoReader.cancel(); } catch (_) {}
      try { arduinoReader.releaseLock(); } catch (_) {}
    }
  } catch (_) {}
  arduinoReader = null;
  try {
    if (arduinoPort) {
      await arduinoPort.close();
    }
  } catch (_) {}
  arduinoPort = null;
}

function startSerialReconnectLoop() {
  if (serialReconnectTimer) clearInterval(serialReconnectTimer);
  serialReconnectTimer = setInterval(() => {
    if (
      !serialConnecting &&
      (!arduinoPort || !isSensorConnected)
    ) {
      autoConnectPulsePorts();
    }
  }, CONFIG.recovery.serialRetryMs);
}

async function autoConnectPulsePorts() {
  if (!("serial" in navigator) || serialConnecting) return;
  serialConnecting = true;
  try {
    let ports = await navigator.serial.getPorts();
    if (ports && ports.length > 0) {
      arduinoPort = ports[0];
      await connectPulseSensor(true);
    }
  } catch (error) {
    console.info("Allowed serial port auto-connect unavailable.", error);
  } finally {
    serialConnecting = false;
  }
}

async function connectPulseSensor(autoConnect = false) {
  if (!("serial" in navigator)) {
    console.info("Web Serial API is not available in this browser.");
    return;
  }

  try {
if (!autoConnect || !arduinoPort) {
  arduinoPort = await navigator.serial.requestPort();
}
    await arduinoPort.open({ baudRate: 9600 });
    arduinoReader = arduinoPort.readable.getReader();
    heartbeatTelemetryMode = "arduino";
    isSensorConnected = true;
    if (pulseSensorButton) {
      pulseSensorButton.textContent = "SENSOR CONNECTED";
      pulseSensorButton.style.border =
        "2px solid rgba(95, 255, 220, 0.95)";
      pulseSensorButton.style.color = "#72ffe1";
      pulseSensorButton.style.background =
        "rgba(8, 38, 36, 0.96)";
      pulseSensorButton.style.boxShadow =
        "0 0 14px rgba(90, 255, 220, 0.32)";
    }

    while (arduinoPort && arduinoPort.readable) {
      let result = await arduinoReader.read();
      if (result.done) {
await cleanupPulseSensor();
        break;
      }

      serialBuffer += new TextDecoder("utf-8", {
        fatal: false
      }).decode(
        result.value,
        { stream: true }
      );

      let lines = serialBuffer.split(/\r?\n/);
      serialBuffer = lines.pop() || "";

      for (let line of lines) {
        let bpmText = line.replace(/\D/g, "");
        let bpm = parseInt(bpmText, 10);
        if (Number.isFinite(bpm) && bpm > 20 && bpm < 220) {
          console.log("수신된 BPM:", bpm);
        lastHeartbeatReceiveAt = millis();
          currentBPM = bpm;
          heartbeatBpm = bpm;
        }
      }
    }
  } catch (error) {
  await cleanupPulseSensor();
    isSensorConnected = false;
    serialBuffer = "";
    heartbeatTelemetryMode = "auto";
    if (pulseSensorButton) {
      pulseSensorButton.textContent = "CONNECT SENSOR";
      pulseSensorButton.style.border =
        "2px solid rgba(125, 235, 215, 0.65)";
      pulseSensorButton.style.color = "#aeeae0";
      pulseSensorButton.style.background =
        "rgba(5, 12, 15, 0.92)";
      pulseSensorButton.style.boxShadow =
        "0 0 12px rgba(90, 210, 195, 0.12)";
    }
    console.info("Arduino connection stopped.", error);
  }
}

async function connectArduino() {
  await connectPulseSensor();
}


// =====================================
// 화면 크기 변경
// =====================================

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  if (typeof darkness !== "undefined" && darkness) {
    darkness.remove();
  }

if (typeof lightMask !== "undefined" && lightMask) {
  lightMask.remove();
}
darkness = createGraphics(width, height);
lightMask = createGraphics(width, height);

  updateCamera();
}

function updateFlashlightRotation() {

  // 현재 각도와 목표 각도의 차이 계산
  // -PI ~ PI 범위에서 가장 짧은 회전 방향 선택
  let angleDifference = atan2(
    sin(targetFlashlightAngle - flashlightAngle),
    cos(targetFlashlightAngle - flashlightAngle)
  );

  // Keep the 60 FPS turn rate consistent across frame rates.
  let frameDelta = constrain(deltaTime, 0, 100) / (1000 / 60);
  let turnAmount = 1 - Math.pow(1 - FLASHLIGHT_TURN_SPEED, frameDelta);
  flashlightAngle += angleDifference * turnAmount;
}