/**
 * Generative audio engine (Web Audio API).
 *
 * All sound is synthesized at runtime: no copyrighted audio assets. The
 * ambient bed follows the region (wind, water, low drone), and gameplay emits
 * short instrument and discovery signatures. Audio only starts after a user
 * gesture, and all volumes are persisted.
 */
import type { Biome } from '$lib/v2/contracts';

const STORAGE_KEY = 'genesis.audio.v1';

export interface AudioSettings {
	master: number;
	ambient: number;
	effects: number;
	muted: boolean;
}

function loadSettings(): AudioSettings {
	if (typeof localStorage === 'undefined') return { master: 0.7, ambient: 0.5, effects: 0.6, muted: false };
	try {
		const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
		return { master: 0.7, ambient: 0.5, effects: 0.6, muted: false, ...raw };
	} catch {
		return { master: 0.7, ambient: 0.5, effects: 0.6, muted: false };
	}
}

class AudioEngine {
	private ctx: AudioContext | null = null;
	private master: GainNode | null = null;
	private ambientGain: GainNode | null = null;
	private effectsGain: GainNode | null = null;
	private windFilter: BiquadFilterNode | null = null;
	private waterGain: GainNode | null = null;
	private droneOsc: OscillatorNode[] = [];
	private started = false;
	settings: AudioSettings = loadSettings();

	/** Must be called from a user gesture. */
	start(): void {
		if (this.started || typeof window === 'undefined') return;
		const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!Ctor) return;
		this.ctx = new Ctor();
		this.master = this.ctx.createGain();
		this.master.gain.value = this.settings.muted ? 0 : this.settings.master;
		this.master.connect(this.ctx.destination);
		this.ambientGain = this.ctx.createGain();
		this.ambientGain.gain.value = this.settings.ambient;
		this.ambientGain.connect(this.master);
		this.effectsGain = this.ctx.createGain();
		this.effectsGain.gain.value = this.settings.effects;
		this.effectsGain.connect(this.master);
		this.buildAmbient();
		this.started = true;
	}

	private noiseBuffer(): AudioBuffer {
		const ctx = this.ctx!;
		const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		return buffer;
	}

	private buildAmbient(): void {
		const ctx = this.ctx!;
		const noise = ctx.createBufferSource();
		noise.buffer = this.noiseBuffer();
		noise.loop = true;

		const wind = ctx.createBiquadFilter();
		wind.type = 'lowpass';
		wind.frequency.value = 420;
		wind.Q.value = 0.6;
		this.windFilter = wind;
		const windGain = ctx.createGain();
		windGain.gain.value = 0.16;
		noise.connect(wind).connect(windGain).connect(this.ambientGain!);
		noise.start();

		// slow LFO on the wind filter to suggest gusts
		const lfo = ctx.createOscillator();
		lfo.frequency.value = 0.06;
		const lfoGain = ctx.createGain();
		lfoGain.gain.value = 160;
		lfo.connect(lfoGain).connect(wind.frequency);
		lfo.start();

		// water layer: band-passed noise
		const water = ctx.createBufferSource();
		water.buffer = this.noiseBuffer();
		water.loop = true;
		const waterFilter = ctx.createBiquadFilter();
		waterFilter.type = 'bandpass';
		waterFilter.frequency.value = 900;
		waterFilter.Q.value = 1.4;
		const waterGain = ctx.createGain();
		waterGain.gain.value = 0.05;
		this.waterGain = waterGain;
		water.connect(waterFilter).connect(waterGain).connect(this.ambientGain!);
		water.start();

		// low drone
		for (const [freq, gainValue] of [
			[55, 0.05],
			[82.5, 0.028],
			[110, 0.018]
		] as const) {
			const osc = ctx.createOscillator();
			osc.type = 'sine';
			osc.frequency.value = freq;
			const gain = ctx.createGain();
			gain.gain.value = gainValue;
			osc.connect(gain).connect(this.ambientGain!);
			osc.start();
			this.droneOsc.push(osc);
		}
	}

	/** Adjust the ambient bed to the region biome. */
	setRegion(biome: Biome): void {
		if (!this.ctx || !this.windFilter || !this.waterGain) return;
		const now = this.ctx.currentTime;
		const config: Record<Biome, { wind: number; water: number; drone: number }> = {
			SHALLOWS: { wind: 420, water: 0.06, drone: 55 },
			GLASS_TERRACE: { wind: 900, water: 0.02, drone: 73 },
			DEEP_GALLERY: { wind: 220, water: 0.09, drone: 41 }
		};
		const c = config[biome];
		this.windFilter.frequency.setTargetAtTime(c.wind, now, 1.5);
		this.waterGain.gain.setTargetAtTime(c.water, now, 1.5);
		this.droneOsc.forEach((osc, i) => osc.frequency.setTargetAtTime(c.drone * (i === 0 ? 1 : i === 1 ? 1.5 : 2), now, 2));
	}

	private tone(freq: number, duration: number, gainValue: number, type: OscillatorType = 'sine', delay = 0): void {
		if (!this.ctx || !this.effectsGain) return;
		const ctx = this.ctx;
		const osc = ctx.createOscillator();
		osc.type = type;
		osc.frequency.value = freq;
		const gain = ctx.createGain();
		const start = ctx.currentTime + delay;
		gain.gain.setValueAtTime(0, start);
		gain.gain.linearRampToValueAtTime(gainValue, start + 0.012);
		gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
		osc.connect(gain).connect(this.effectsGain);
		osc.start(start);
		osc.stop(start + duration + 0.05);
	}

	sfx(kind: 'scan' | 'collect' | 'experiment' | 'discovery' | 'ui' | 'error'): void {
		if (!this.started) return;
		switch (kind) {
			case 'scan':
				this.tone(880, 0.18, 0.05, 'sine');
				this.tone(1320, 0.14, 0.03, 'sine', 0.06);
				break;
			case 'collect':
				this.tone(523, 0.22, 0.05);
				this.tone(784, 0.3, 0.04, 'sine', 0.08);
				break;
			case 'experiment':
				this.tone(330, 0.3, 0.045, 'triangle');
				this.tone(495, 0.4, 0.03, 'triangle', 0.1);
				break;
			case 'discovery':
				[523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.6, 0.05, 'sine', i * 0.14));
				break;
			case 'error':
				this.tone(180, 0.25, 0.05, 'square');
				break;
			case 'ui':
				this.tone(660, 0.06, 0.02, 'sine');
				break;
		}
	}

	setSettings(partial: Partial<AudioSettings>): void {
		this.settings = { ...this.settings, ...partial };
		if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
		if (this.master && this.ctx) {
			const now = this.ctx.currentTime;
			this.master.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.master, now, 0.1);
			this.ambientGain?.gain.setTargetAtTime(this.settings.ambient, now, 0.1);
			this.effectsGain?.gain.setTargetAtTime(this.settings.effects, now, 0.1);
		}
	}

	destroy(): void {
		this.droneOsc.forEach((o) => o.stop());
		this.droneOsc = [];
		this.ctx?.close();
		this.ctx = null;
		this.started = false;
	}

	get isStarted(): boolean {
		return this.started;
	}
}

export const audio = new AudioEngine();
