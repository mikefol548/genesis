import type { Environment, PointOfInterest, WorldTruth } from '$lib/domain/types';
import { SIM_VERSION } from '$lib/domain/types';

/** Genesis' canonical world seed. */
export const GENESIS_SEED = 1337;

/** Natural resonance of the Resonant Basin, Hz (hidden ground truth). */
export const BASIN_RESONANCE_HZ = 7.83;

export const STATION_ID = 'LOC-STATION';

export const SHALLOWS_POIS: PointOfInterest[] = [
	{
		id: 'POI-STATION',
		name: 'Field Station Meridian',
		kind: 'STATION',
		position: { x: 300, y: 470 },
		radius: 46,
		description:
			'A prefabricated research shelter anchored to a basalt shelf. Its instrument rack still holds charge, and a sealed sample locker waits for the first expedition.',
		observedHint: 'Equipment rack, specimen locker, laboratory uplink.',
	},
	{
		id: 'POI-VEYRITE',
		name: 'The Glass Vein',
		kind: 'VEYRITE',
		position: { x: 1000, y: 390 },
		radius: 50,
		description:
			'A translucent mineral outcrop threading through the basalt like frozen lightning. The surface hums faintly when the tide turns.',
		observedHint: 'Crystalline vein, faint mechanical hum, unknown piezoelectric response.',
	},
	{
		id: 'POI-LITHARA',
		name: 'Amber Crust',
		kind: 'LITHARA',
		position: { x: 1650, y: 445 },
		radius: 42,
		description:
			'A rust-gold biofilm spreads across a fracture in the Veyrite, its edges glittering with trapped mineral grains.',
		observedHint: 'Mineral-associated biofilm, metallic sheen, grows along fracture lines.',
	},
	{
		id: 'POI-AURALIS',
		name: 'Lumen Roots',
		kind: 'AURALIS',
		position: { x: 2400, y: 350 },
		radius: 46,
		description:
			'A translucent organism rises from the shallows on deep root filaments. Its mantle glows softly, pulsing out of phase with the water.',
		observedHint: 'Translucent flora, bioluminescent mantle, deep root system.',
	},
	{
		id: 'POI-KORU',
		name: 'Grazing Hollow',
		kind: 'KORU',
		position: { x: 2700, y: 560 },
		radius: 44,
		description:
			'A mobile herbivore browses the Auralis fringe, its plated back catching the amber light. It freezes when the ground vibrates.',
		observedHint: 'Mobile fauna, plated carapace, feeds on Auralis, reacts to vibration.',
	},
	{
		id: 'POI-FAULT',
		name: 'Resonance Fault',
		kind: 'SEALED_FAULT',
		position: { x: 3900, y: 520 },
		radius: 52,
		description:
			'A collapsed cavern mouth sealed by a curtain of dark mineral. Something behind it emits a low, regular pulse that ordinary instruments barely register.',
		observedHint: 'Sealed cavern, periodic low-frequency signal, requires resonance-sensitive equipment.',
		requiresResonanceScanner: true,
	},
];

/** Secondary destination revealed by the Resonance Scanner. */
export const SECONDARY_DESTINATION = {
	id: 'LOC-DEEP_RESONANCE',
	name: 'The Deep Resonance Gallery',
	x: 1550,
	y: 720,
	signalHz: 7.83,
	description:
		'A submerged gallery below the basin, where the planet-wide resonance cycle concentrates. Detected after the Resonance Scanner upgrade.',
} as const;

export function defaultEnvironment(): Environment {
	return {
		tick: 0,
		temperatureC: 17.2,
		pressureBar: 1.06,
		gravityG: 0.91,
		hour: 9.4,
		ambientLux: 2400,
		waterSaturation: 0.62,
		tidePhase: 0.18,
	};
}

/**
 * Create the authoritative world for a seed.
 * All quantities here are hidden ground truth; only derived measurements are
 * ever exposed to the player or to NOVA.
 */
export function createWorld(seed = GENESIS_SEED): WorldTruth {
	return {
		seed,
		simVersion: SIM_VERSION,
		environment: defaultEnvironment(),
		veyrite: [
			{
				id: 'VEY-GLASS_VEIN',
				name: 'The Glass Vein',
				naturalFrequencyHz: BASIN_RESONANCE_HZ,
				qualityFactor: 6.5,
				piezoGain: 0.92,
				biofilmCoverage: 0.28,
				lengthMm: 120,
				resistanceKOhm: 47,
			},
			{
				id: 'VEY-FAULT',
				name: 'Resonance Fault',
				naturalFrequencyHz: BASIN_RESONANCE_HZ,
				qualityFactor: 9.2,
				piezoGain: 1.34,
				biofilmCoverage: 0.05,
				lengthMm: 210,
				resistanceKOhm: 33,
			},
		],
		organisms: [
			{
				id: 'BIO-001',
				code: 'BIO-001',
				name: 'Lithara',
				traits: { growthRate: 0.042, mineralAffinity: 0.81, piezoCoupling: 0.45, luminescence: 0 },
			},
			{
				id: 'BIO-002',
				code: 'BIO-002',
				name: 'Auralis',
				traits: { rootDepthM: 4.2, luminescenceGain: 2.8, spectralPeakNm: 512, vibrationSensitivity: 0.74, baselineLux: 0.12 },
			},
			{
				id: 'BIO-003',
				code: 'BIO-003',
				name: 'Koru',
				traits: { massKg: 38, feedingRate: 0.16, vibrationStartle: 0.68, auralisDependence: 0.72 },
			},
		],
		coupling: 1.0,
		sequence: 0,
	};
}
