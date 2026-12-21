import { Quaternion } from "../../Yuu API/Basic Types/Quaternion";
import { Vector3 } from "../../Yuu API/Basic Types/Vector3";
import { Entity } from "../../Yuu API/Entity/Entity";
import { GameTimers } from "../GameKit/GameTimers";
import { composeSong } from "./Composer";
import { fileSfx, SfxName, synthesized, synthesizedNames } from "./Sfx";
import { Songs } from "./Songs";
import { outputRate, SynthJob } from "./Synth";


/**
 * Settings for how the arcade sounds.
 * Levels are in decibels (0 is full scale, every -6 is half as loud) and are added to the master volume.
 */
export const ArcadeAudioConfig = {
  /** Set to false to turn all arcade sound off (no sound is generated or played) */
  enabled: true,

  /** true: sound comes from the cabinet and fades with distance. false: plays the same everywhere. */
  isSpatial: true,

  /** Meters at which spatial sound is half as loud, and meters at which it stops completely */
  unitSize: 5,
  maxDistance: 14,

  musicDb: -9,
  sfxDb: -2,

  /** Master volume before the player touches the slider (0 to 1) */
  defaultVolume: 0.8,

  /** How many sound effects can play at the same time */
  sfxVoices: 6,

  /** Songs kept in memory (the home song is always kept), each one is about 1.5 to 2 MB */
  songCacheSize: 4,
};


/** Master volume 0 to 1 to decibels, shaped so the slider feels even (0.5 is -12 dB). 0 is silence. */
export function volumeToDb(volume: number): number {
  return volume <= 0.0001 ? -80 : 40 * Math.log10(Math.min(1, volume));
}

/** The engine's volume is 0 to 1 over -80 dB to +6 dB */
export function dbToEngineVolume(db: number): number {
  return Math.min(1, Math.max(0, (db + 80) / 86));
}


type Voice = { entity: Entity, playingName: string | undefined, lastUsed: number };

const sliceMs = 12;
const loopCheckMs = 40;


/**
 * Plays the arcade's music and sound effects. One shared instance, `ArcadeAudio`.
 * Nothing is saved: the volume goes back to the default the next time the arcade opens.
 */
class ArcadeAudioSystem {
  private readonly timers = new GameTimers();
  private pos = Vector3.zero;

  private masterVolume = ArcadeAudioConfig.defaultVolume;
  private muted = false;
  private readonly listeners = new Set<() => void>();

  private musicEntity: Entity | undefined;
  private voices: Voice[] = [];
  private nextUse = 1;

  // Music
  private readonly songCache = new Map<string, { samples: Int16Array, seconds: number }>();
  private wantedTrack: string | undefined;
  private playingTrack: { id: string, seconds: number } | undefined;
  private job: { id: string, synth: SynthJob, seconds: number, timerID: number } | undefined;
  private loopTimerID = -1;

  // Sound effects
  private readonly sfxCache = new Map<SfxName, Int16Array>();
  private warmQueue: SfxName[] = [];
  private warmTimerID = -1;

  /** Where the sound comes from (the cabinet screen) */
  setPosition(pos: Vector3) {
    this.pos = pos;

    if (this.musicEntity) {
      this.musicEntity.pos = pos;
    }

    this.voices.forEach((voice) => { voice.entity.pos = pos; });
  }

  // Volume --------------------------------------------------------------------------------------------------------------

  get volume(): number {
    return this.masterVolume;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  setVolume(volume: number) {
    this.masterVolume = Math.min(1, Math.max(0, volume));
    this.applyMusicVolume();
    this.notify();
  }

  setMuted(isMuted: boolean) {
    this.muted = isMuted;
    this.applyMusicVolume();
    this.notify();
  }

  /** Called whenever the volume or mute changes. Returns a function that removes the listener. */
  onVolumeChanged(listener: () => void): () => void {
    this.listeners.add(listener);

    return () => { this.listeners.delete(listener); };
  }

  private notify() {
    this.listeners.forEach((listener) => { listener(); });
  }

  /** Master gain in dB, -80 when muted */
  private get masterDb(): number {
    return this.muted ? -80 : volumeToDb(this.masterVolume);
  }

  private applyMusicVolume() {
    if (this.musicEntity) {
      this.musicEntity.audio.volume.set(dbToEngineVolume(this.masterDb + ArcadeAudioConfig.musicDb));
    }
  }

  // Music ---------------------------------------------------------------------------------------------------------------

  /**
   * Starts a song (replacing the current one). The song is generated in the background the first time, so it
   * may start a moment later. Unknown ids are silent.
   * @param id 'home' or a game id
   */
  playMusic(id: string) {
    if (!ArcadeAudioConfig.enabled) {
      return;
    }

    if (this.wantedTrack === id && (this.playingTrack?.id === id || this.job?.id === id)) {
      return;
    }

    this.wantedTrack = id;
    this.stopMusicPlayback();
    this.cancelJob();

    const cached = this.songCache.get(id);

    if (cached) {
      // Moves it to the most recently used spot
      this.songCache.delete(id);
      this.songCache.set(id, cached);
      this.startPlayback(id, cached.samples, cached.seconds);

      return;
    }

    const def = Songs[id];

    if (!def) {
      return;
    }

    const song = composeSong(def);
    const synth = new SynthJob({ length: song.length, events: song.events, loop: true, peak: 0.8 });
    const timerID = this.timers.every(16, () => {
      if (this.job && this.job.synth.step(sliceMs)) {
        const finished = this.job;

        this.job = undefined;
        this.timers.cancel(finished.timerID);
        this.rememberSong(finished.id, finished.synth.result, finished.seconds);

        if (this.wantedTrack === finished.id) {
          this.startPlayback(finished.id, finished.synth.result, finished.seconds);
        }
      }
    });

    this.job = { id: id, synth: synth, seconds: song.length, timerID: timerID };
  }

  stopMusic() {
    this.wantedTrack = undefined;
    this.stopMusicPlayback();
    this.cancelJob();
  }

  private cancelJob() {
    if (this.job) {
      this.timers.cancel(this.job.timerID);
      this.job = undefined;
    }
  }

  private rememberSong(id: string, samples: Int16Array, seconds: number) {
    this.songCache.set(id, { samples: samples, seconds: seconds });

    // Drop the least recently used songs, but never home
    for (const key of [...this.songCache.keys()]) {
      if (this.songCache.size <= ArcadeAudioConfig.songCacheSize) {
        break;
      }

      if (key !== 'home' && key !== id) {
        this.songCache.delete(key);
      }
    }
  }

  private ensureMusicEntity(): Entity {
    if (!this.musicEntity) {
      this.musicEntity = new Entity(this.pos, Quaternion.one, Vector3.one, undefined, 'Empty');
    }

    return this.musicEntity;
  }

  private configureEntity(entity: Entity) {
    entity.audio.maxDistance.set(ArcadeAudioConfig.maxDistance);
    entity.audio.unitSize.set(ArcadeAudioConfig.unitSize);
  }

  private startPlayback(id: string, samples: Int16Array, seconds: number) {
    const entity = this.ensureMusicEntity();

    entity.audio.createFromByteArray(samples, ArcadeAudioConfig.isSpatial);
    this.configureEntity(entity);
    this.applyMusicVolume();
    entity.audio.play();

    this.playingTrack = { id: id, seconds: seconds };

    // The engine has no looping for generated audio, so the song is restarted right before it ends
    if (this.loopTimerID < 0) {
      this.loopTimerID = this.timers.every(loopCheckMs, () => { this.checkLoop(); });
    }
  }

  private checkLoop() {
    const track = this.playingTrack;

    if (track && this.musicEntity) {
      const position = this.musicEntity.audio.currentPosInSeconds.get();
      const isPlaying = this.musicEntity.audio.isPlaying();

      if (!isPlaying || (position >= 0 && position >= track.seconds - 0.06)) {
        this.musicEntity.audio.play();
      }
    }
  }

  private stopMusicPlayback() {
    this.playingTrack = undefined;

    if (this.loopTimerID >= 0) {
      this.timers.cancel(this.loopTimerID);
      this.loopTimerID = -1;
    }

    if (this.musicEntity) {
      this.musicEntity.audio.stop();
    }
  }

  // Sound effects ------------------------------------------------------------------------------------------------------

  /**
   * Plays a sound effect
   * @param options.pitch 1 is normal, 1.25 is higher. Handy for making repeated sounds less samey.
   * @param options.volumeDb adjusts the level for this one sound
   */
  playSfx(name: SfxName, options: { pitch?: number, volumeDb?: number } = {}) {
    if (!ArcadeAudioConfig.enabled) {
      return;
    }

    const file = fileSfx[name];
    let samples: Int16Array | undefined;

    if (!file) {
      samples = this.getSfxSamples(name);

      if (!samples) {
        return;
      }
    }

    const voice = this.pickVoice(name);
    const db = this.masterDb + ArcadeAudioConfig.sfxDb + (file?.volumeDb ?? 0) + (options.volumeDb ?? 0);

    if (db <= -79) {
      return;
    }

    // A voice that last played this same sound still has it loaded, so only the first time costs anything
    if (voice.playingName !== name) {
      if (file) {
        voice.entity.audio.createFromFilePath(file.path, ArcadeAudioConfig.isSpatial);
      }
      else {
        voice.entity.audio.createFromByteArray(samples!, ArcadeAudioConfig.isSpatial);
      }

      this.configureEntity(voice.entity);
      voice.playingName = name;
    }

    voice.entity.audio.volume.set(dbToEngineVolume(db));
    voice.entity.audio.pitch.set(options.pitch ?? 1);
    voice.entity.audio.play();
    voice.lastUsed = this.nextUse++;
  }

  private pickVoice(name: SfxName): Voice {
    // 1. A voice that already holds this sound and is free, 2. the free voice used longest ago, 3. the busy voice used longest ago
    let sameFree: Voice | undefined;
    let anyFree: Voice | undefined;
    let oldest: Voice | undefined;

    for (const voice of this.voices) {
      const isBusy = voice.entity.audio.isPlaying();

      if (!isBusy && voice.playingName === name && !sameFree) {
        sameFree = voice;
      }

      if (!isBusy && (!anyFree || voice.lastUsed < anyFree.lastUsed)) {
        anyFree = voice;
      }

      if (!oldest || voice.lastUsed < oldest.lastUsed) {
        oldest = voice;
      }
    }

    const found = sameFree ?? anyFree ?? oldest;

    if (found) {
      return found;
    }

    // First use: create the voices
    for (let i = 0; i < ArcadeAudioConfig.sfxVoices; i++) {
      this.voices.push({ entity: new Entity(this.pos, Quaternion.one, Vector3.one, undefined, 'Empty'), playingName: undefined, lastUsed: 0 });
    }

    return this.voices[0];
  }

  private getSfxSamples(name: SfxName): Int16Array | undefined {
    let samples = this.sfxCache.get(name);

    if (!samples) {
      const def = synthesized[name];

      if (!def) {
        return undefined;
      }

      samples = new SynthJob({ length: def.length, events: def.events, loop: false, peak: 0.8 }).runToEnd();
      this.sfxCache.set(name, samples);
    }

    return samples;
  }

  /**
   * Generates the sound effects a little at a time while nothing else is happening, so the first win or match
   * does not have to stop and build its sound.
   */
  warmUpSfx() {
    if (!ArcadeAudioConfig.enabled) {
      return;
    }

    this.warmQueue = synthesizedNames.filter((name) => !this.sfxCache.has(name));

    if (this.warmTimerID < 0 && this.warmQueue.length > 0) {
      this.warmTimerID = this.timers.every(50, () => {
        // Wait while a song is being built so the two never compete
        if (this.job) {
          return;
        }

        const next = this.warmQueue.shift();

        if (next) {
          this.getSfxSamples(next);
        }

        if (this.warmQueue.length === 0) {
          this.timers.cancel(this.warmTimerID);
          this.warmTimerID = -1;
        }
      });
    }
  }

  /** Stops everything and removes the sound entities */
  dispose() {
    this.stopMusic();
    this.timers.dispose();
    this.musicEntity?.destroy();
    this.voices.forEach((voice) => { voice.entity.destroy(); });
    this.voices = [];
    this.musicEntity = undefined;
  }
}


export const ArcadeAudio = new ArcadeAudioSystem();

/** The sample rate of generated audio, exported so it is easy to find if the engine turns out to expect something else */
export const arcadeSampleRate = outputRate;
