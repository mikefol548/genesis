/**
 * Veyrite mechano-electric response.
 *
 * Fictional physics, explicit and deterministic:
 *   - Veyrite behaves as a damped driven oscillator around its natural
 *     frequency f0 with quality factor Q.
 *   - Magnification M(f) = 1 / sqrt((1 - r^2)^2 + (r/Q)^2), r = f / f0.
 *   - Peak displacement X = A * M   [mm]
 *   - Piezoelectric voltage V = g * X * L * E   [V]
 *       g = piezoelectric gain [V/mm], L = Lithara coupling factor,
 *       E = environmental factor (temperature, pressure, water).
 *   - Current I = V / R   [µA] with R in kΩ  (V / kΩ = mA, ×1000 = µA).
 *   - Resonance intensity is M / Q, normalized to 1 at resonance.
 *
 * Units are documented in docs/science/world-engine.md.
 */
import type { Environment, VeyriteNode } from '$lib/domain/types';
import { clamp } from './rng';

export interface ResonanceInput {
	frequencyHz: number;
	amplitudeMm: number;
	durationS: number;
}

export interface ResonanceOutput {
	/** Peak displacement of the vein surface, mm. */
	peakDisplacementMm: number;
	/** Magnification relative to static drive. */
	magnification: number;
	/** Normalized resonance intensity, 0–1. */
	intensity: number;
	voltageV: number;
	currentMicroA: number;
	/** Joule heating of the vein, °C. */
	heatingC: number;
	/** Whether the drive is within the half-power band. */
	nearResonance: boolean;
}

export function environmentalFactor(env: Environment): number {
	const temperature = 1 + 0.0035 * (env.temperatureC - 17.2);
	const pressure = 1 - 0.05 * (env.pressureBar - 1.06);
	const water = 1 + 0.1 * env.waterSaturation;
	return temperature * pressure * water;
}

export function magnification(frequencyHz: number, naturalHz: number, q: number): number {
	const r = frequencyHz / naturalHz;
	const denominator = Math.sqrt((1 - r * r) ** 2 + (r / q) ** 2);
	return 1 / Math.max(denominator, 1e-9);
}

export function resonanceResponse(node: VeyriteNode, env: Environment, input: ResonanceInput): ResonanceOutput {
	const f = clamp(input.frequencyHz, 0.1, 1000);
	const amplitude = clamp(input.amplitudeMm, 0, 50);
	const duration = clamp(input.durationS, 0, 3600);

	const m = magnification(f, node.naturalFrequencyHz, node.qualityFactor);
	const peakDisplacementMm = amplitude * m;
	const intensity = clamp(m / node.qualityFactor, 0, 1);

	const litharaFactor = 1 + 0.45 * node.biofilmCoverage;
	const voltageV = node.piezoGain * peakDisplacementMm * litharaFactor * environmentalFactor(env);
	const currentMicroA = (voltageV / node.resistanceKOhm) * 1000;
	const heatingC = 0.0018 * voltageV * voltageV * (duration / 60);

	const halfPowerBand = node.naturalFrequencyHz / (2 * node.qualityFactor);
	return {
		peakDisplacementMm,
		magnification: m,
		intensity,
		voltageV,
		currentMicroA,
		heatingC,
		nearResonance: Math.abs(f - node.naturalFrequencyHz) <= halfPowerBand,
	};
}
