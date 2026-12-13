/**
 * Observation and sampling services.
 *
 * These functions are the only bridge from hidden World Truth to the player.
 * Every returned value is a measured quantity with an uncertainty; raw hidden
 * traits are never copied into an Observation.
 */
import type {
	Instrument,
	Measurement,
	Observation,
	PlayerInventory,
	PointOfInterest,
	Specimen,
	WorldTruth
} from '$lib/domain/types';
import { SIM_VERSION } from '$lib/domain/types';
import { round, signedNoise } from '$lib/sim/rng';

export const INSTRUMENT_LABELS: Record<Instrument, string> = {
	SCANNER: 'Multispectral scanner',
	SEISMOMETER: 'Seismometer',
	SPECTROMETER: 'Spectrometer',
	LUMINOMETER: 'Luminometer',
	BIOASSAY: 'Bioassay kit',
	RESONANCE_SCANNER: 'Resonance scanner'
};

export const DEFAULT_INSTRUMENTS: Record<string, Instrument[]> = {
	VEYRITE: ['SCANNER', 'SEISMOMETER', 'SPECTROMETER'],
	LITHARA: ['SCANNER', 'BIOASSAY'],
	AURALIS: ['SCANNER', 'LUMINOMETER'],
	KORU: ['SCANNER', 'BIOASSAY'],
	SEALED_FAULT: ['SCANNER'],
	STATION: []
};

function measured(
	world: WorldTruth,
	key: string,
	label: string,
	trueValue: number,
	unit: string,
	relativeUncertainty: number,
	sequence: number,
	decimals = 2
): Measurement {
	const uncertainty = Math.abs(trueValue) * relativeUncertainty + 0.001;
	const observed = trueValue + signedNoise(world.seed, `${key}:${sequence}`) * uncertainty;
	return { key, label, value: round(observed, decimals), unit, uncertainty: round(uncertainty, decimals + 1) };
}

export function instrumentsFor(poi: PointOfInterest, hasResonanceScanner: boolean): Instrument[] {
	if (poi.kind === 'SEALED_FAULT') {
		return hasResonanceScanner ? ['RESONANCE_SCANNER'] : ['SCANNER'];
	}
	return DEFAULT_INSTRUMENTS[poi.kind] ?? ['SCANNER'];
}

/**
 * Produce an immutable observation for a point of interest.
 */
export function scanPoi(
	world: WorldTruth,
	poi: PointOfInterest,
	instrument: Instrument,
	sequence: number,
	timestamp: number
): Observation {
	const env = world.environment;
	const measurements: Measurement[] = [];
	let notes = '';

	const node = world.veyrite[0];
	const auralis = world.organisms.find((o) => o.code === 'BIO-002')!;
	const lithara = world.organisms.find((o) => o.code === 'BIO-001')!;
	const koru = world.organisms.find((o) => o.code === 'BIO-003')!;

	if (instrument === 'SCANNER') {
		measurements.push(
			measured(world, 'surfaceTemperature', 'Surface temperature', env.temperatureC + (poi.kind === 'VEYRITE' ? 1.8 : 0), '°C', 0.01, sequence),
			measured(world, 'ambientPressure', 'Atmospheric pressure', env.pressureBar, 'bar', 0.005, sequence, 3),
			measured(world, 'ambientLight', 'Ambient illumination', env.ambientLux, 'lux', 0.02, sequence, 0)
		);
		if (poi.kind === 'VEYRITE') {
			measurements.push(
				measured(world, 'hardness', 'Surface hardness', 6.4, 'Mohs', 0.03, sequence, 1),
				measured(world, 'piezoEstimate', 'Piezoelectric response (estimated)', node.piezoGain * 3.1, 'V·mm⁻¹', 0.12, sequence)
			);
			notes = 'Crystalline vein with a strong, anisotropic response to mechanical contact. The estimate is instrument-limited.';
		} else if (poi.kind === 'LITHARA') {
			measurements.push(
				measured(world, 'coverage', 'Biofilm coverage', node.biofilmCoverage * 100, '%', 0.08, sequence, 1),
				measured(world, 'thickness', 'Biofilm thickness', 1.9, 'mm', 0.15, sequence, 2)
			);
			notes = 'Mineral-associated biofilm. It grows preferentially along fracture lines in the Veyrite substrate.';
		} else if (poi.kind === 'AURALIS') {
			measurements.push(
				measured(world, 'height', 'Mantle height', 1.7, 'm', 0.05, sequence, 2),
				measured(world, 'rootDepth', 'Observed root depth', auralis.traits.rootDepthM, 'm', 0.18, sequence, 1)
			);
			notes = 'Translucent organism with a deep root system. The mantle is luminous even under low light.';
		} else if (poi.kind === 'KORU') {
			measurements.push(
				measured(world, 'mass', 'Estimated mass', koru.traits.massKg, 'kg', 0.09, sequence, 1),
				measured(world, 'carapaceTemp', 'Carapace temperature', env.temperatureC + 2.4, '°C', 0.02, sequence)
			);
			notes = 'Mobile herbivore grazing the Auralis fringe. It freezes when the substrate vibrates.';
		} else if (poi.kind === 'SEALED_FAULT') {
			measurements.push(measured(world, 'sealThickness', 'Seal thickness', 3.2, 'm', 0.12, sequence, 1));
			notes = 'The seal is dense and mineralized. Standard instruments cannot resolve what lies behind it.';
		} else {
			notes = 'Field station structure. Instruments are stored inside.';
		}
	} else if (instrument === 'SEISMOMETER') {
		const ambient = 0.021 + 0.004 * Math.sin(env.tidePhase * Math.PI * 2);
		measurements.push(
			measured(world, 'vibrationAmplitude', 'Ground vibration', ambient, 'mm', 0.08, sequence, 3),
			measured(world, 'dominantFrequency', 'Dominant frequency', node.naturalFrequencyHz, 'Hz', 0.01, sequence, 2),
			measured(world, 'tidePhase', 'Tide phase', env.tidePhase, 'n.u.', 0.02, sequence, 2)
		);
		notes = 'A stable low-frequency component is present in the substrate. It strengthens as the tide turns.';
	} else if (instrument === 'SPECTROMETER') {
		measurements.push(
			measured(world, 'veyrium', 'Veyrium', 61.4, '%', 0.02, sequence, 1),
			measured(world, 'basalt', 'Basaltic glass', 27.2, '%', 0.03, sequence, 1),
			measured(world, 'traceMetals', 'Trace metals', 11.4, '%', 0.05, sequence, 1),
			measured(world, 'refractiveIndex', 'Refractive index', 1.72, 'n.u.', 0.004, sequence, 3)
		);
		notes = 'Crystalline Veyrium dominates. Trace metals vary along the vein.';
	} else if (instrument === 'LUMINOMETER') {
		const lum = auralis.traits.baselineLux + auralis.traits.luminescenceGain * 0.15;
		measurements.push(
			measured(world, 'luminescence', 'Luminescence', lum, 'lux', 0.06, sequence, 3),
			measured(world, 'spectralPeak', 'Spectral peak', auralis.traits.spectralPeakNm, 'nm', 0.01, sequence, 0),
			measured(world, 'pulsePeriod', 'Pulse period', 11.4, 's', 0.06, sequence, 1)
		);
		notes = 'The mantle emits a narrow-band glow. The pulse is not synchronized with the ambient light.';
	} else if (instrument === 'BIOASSAY') {
		if (poi.kind === 'LITHARA') {
			measurements.push(
				measured(world, 'growthRate', 'Growth rate', lithara.traits.growthRate, 'mm·h⁻¹', 0.1, sequence, 3),
				measured(world, 'metabolicIndex', 'Metabolic index', 0.64, 'n.u.', 0.05, sequence, 2)
			);
			notes = 'The biofilm is metabolically active and appears to modify the substrate surface.';
		} else {
			measurements.push(
				measured(world, 'feedingRate', 'Feeding rate', koru.traits.feedingRate, 'kg·day⁻¹', 0.12, sequence, 3),
				measured(world, 'stressIndex', 'Stress index', 0.31, 'n.u.', 0.07, sequence, 2)
			);
			notes = 'Grazing is intermittent. The animal shows a measurable startle response to substrate vibration.';
		}
	} else if (instrument === 'RESONANCE_SCANNER') {
		measurements.push(
			measured(world, 'signalFrequency', 'Signal frequency', node.naturalFrequencyHz, 'Hz', 0.001, sequence, 2),
			measured(world, 'signalAmplitude', 'Signal amplitude', 0.42, 'mm', 0.04, sequence, 3),
			measured(world, 'bearing', 'Bearing to source', 137, '°', 0.02, sequence, 0)
		);
		notes =
			'The sealed fault is not inert: it is a resonance aperture. A coherent signal at the basin frequency points beyond the Shallows.';
	}

	return {
		id: `OBS-${String(sequence).padStart(4, '0')}`,
		sequence,
		timestamp,
		locationId: poi.id,
		locationName: poi.name,
		targetId: poi.id,
		targetName: poi.name,
		instrument,
		measurements,
		notes,
		provenance: {
			simVersion: SIM_VERSION,
			worldSeed: world.seed,
			instrument,
			procedure: `${instrument} survey at ${poi.name}`
		}
	};
}

export interface CollectResult {
	ok: boolean;
	specimen?: Specimen;
	inventory: PlayerInventory;
	error?: string;
}

/**
 * Collect a specimen, respecting sample capacity and equipment energy.
 */
export function collectSpecimen(
	poi: PointOfInterest,
	inventory: PlayerInventory,
	sequence: number,
	timestamp: number,
	worldSeed: number
): CollectResult {
	if (inventory.specimenIds.length >= inventory.capacity) {
		return { ok: false, inventory, error: 'Sample capacity reached. Return to the station or discard a specimen.' };
	}
	if (inventory.energy < 8) {
		return { ok: false, inventory, error: 'Equipment energy too low to collect a sample.' };
	}
	const kind: Specimen['kind'] =
		poi.kind === 'VEYRITE' ? 'MINERAL' : poi.kind === 'LITHARA' ? 'BIOFILM' : poi.kind === 'AURALIS' ? 'FLORA' : 'FAUNA';
	const specimen: Specimen = {
		id: `SPC-${String(sequence).padStart(4, '0')}`,
		targetId: poi.id,
		targetName: poi.name,
		kind,
		locationId: poi.id,
		collectedAt: timestamp,
		massG: kind === 'MINERAL' ? 42.5 : kind === 'BIOFILM' ? 3.2 : kind === 'FLORA' ? 12.8 : 25.1,
		energyCost: 8,
		provenance: { simVersion: SIM_VERSION, worldSeed }
	};
	return {
		ok: true,
		specimen,
		inventory: {
			...inventory,
			specimenIds: [...inventory.specimenIds, specimen.id],
			energy: inventory.energy - specimen.energyCost
		}
	};
}
