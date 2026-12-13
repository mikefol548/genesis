/**
 * Organism response rules (deterministic, hidden mechanisms).
 *
 * Auralis luminescence [lux]:
 *   L = baseline + gain * I^1.5 * (1 - 0.55 * ambientLux/8000)
 *   where I is normalized Veyrite resonance intensity and gain is a hidden
 *   trait.
 *
 * Koru activity index [0–1]:
 *   A = 0.15 + 0.85 * (1 - exp(-L / 1.2)) * auralisDependence
 *   Startle reduces grazing when resonance is high.
 */
import type { Environment, HiddenOrganism, VeyriteNode } from '$lib/domain/types';
import { clamp } from './rng';
import { resonanceResponse, type ResonanceInput } from './resonance';

function trait(organism: HiddenOrganism, key: string, fallback = 0): number {
	return organism.traits[key] ?? fallback;
}

export function auralisLuminescence(
	auralis: HiddenOrganism,
	env: Environment,
	intensity: number
): number {
	const gain = trait(auralis, 'luminescenceGain', 2.8);
	const baseline = trait(auralis, 'baselineLux', 0.12);
	const lightSuppression = 1 - 0.55 * (env.ambientLux / 8000);
	return baseline + gain * Math.pow(clamp(intensity, 0, 1), 1.5) * clamp(lightSuppression, 0.25, 1);
}

export function koruActivity(koru: HiddenOrganism, luminescenceLux: number, intensity: number): number {
	const dependence = trait(koru, 'auralisDependence', 0.72);
	const startle = trait(koru, 'vibrationStartle', 0.68);
	const feeding = (1 - Math.exp(-luminescenceLux / 1.2)) * dependence;
	const disturbance = startle * clamp(intensity, 0, 1) * 0.6;
	return clamp(0.15 + 0.85 * feeding - disturbance, 0, 1);
}

export interface EcologicalReading {
	luminescenceLux: number;
	koruActivity: number;
	resonanceIntensity: number;
}

/** Full ecological response for a resonance stimulus. */
export function ecologicalResponse(
	env: Environment,
	veyrite: VeyriteNode,
	organisms: HiddenOrganism[],
	input: ResonanceInput
): EcologicalReading {
	const auralis = organisms.find((o) => o.code === 'BIO-002')!;
	const koru = organisms.find((o) => o.code === 'BIO-003')!;
	const resonance = resonanceResponse(veyrite, env, input);
	const luminescenceLux = auralisLuminescence(auralis, env, resonance.intensity);
	return {
		luminescenceLux,
		koruActivity: koruActivity(koru, luminescenceLux, resonance.intensity),
		resonanceIntensity: resonance.intensity,
	};
}
