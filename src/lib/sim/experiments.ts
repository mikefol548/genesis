/**
 * Experiment definitions and deterministic execution.
 *
 * Every measurement is computed from the World Engine ground truth by pure
 * functions. NOVA/Savant never produces or modifies an experiment number.
 */
import type {
	Environment,
	ExperimentDefinition,
	ExperimentRun,
	Measurement,
	WorldTruth
} from '$lib/domain/types';
import { SIM_VERSION } from '$lib/domain/types';
import { ecologicalResponse } from './organisms';
import { resonanceResponse } from './resonance';
import { clamp, round, signedNoise } from './rng';

export const EXPERIMENT_DEFINITIONS: ExperimentDefinition[] = [
	{
		id: 'EXP-E001',
		code: 'E001',
		title: 'Veyrite mechanical response',
		subtitle: 'Drive a Veyrite specimen and measure its electrical answer.',
		target: 'The Glass Vein',
		requiresSpecimen: 'MINERAL',
		description:
			'Sweep a mechanical excitation across the specimen and record peak displacement, generated voltage, current and heating. Watch for a resonant band.',
		parameters: [
			{ key: 'frequencyHz', label: 'Drive frequency', min: 2, max: 20, step: 0.1, defaultValue: 5, unit: 'Hz' },
			{ key: 'amplitudeMm', label: 'Drive amplitude', min: 0.5, max: 5, step: 0.1, defaultValue: 2, unit: 'mm' },
			{ key: 'durationS', label: 'Duration', min: 5, max: 60, step: 5, defaultValue: 20, unit: 's' }
		],
		measures: ['Peak displacement', 'Voltage', 'Current', 'Resonance intensity', 'Heating']
	},
	{
		id: 'EXP-E002',
		code: 'E002',
		title: 'Auralis biological response',
		subtitle: 'Expose an Auralis specimen to vibration and measure its light.',
		target: 'Lumen Roots',
		requiresSpecimen: 'FLORA',
		description:
			'Apply a controlled vibration to an Auralis specimen at a chosen frequency and ambient light level. Record luminescence, latency and saturation.',
		parameters: [
			{ key: 'frequencyHz', label: 'Stimulus frequency', min: 2, max: 20, step: 0.1, defaultValue: 5, unit: 'Hz' },
			{ key: 'amplitudeMm', label: 'Stimulus amplitude', min: 0.5, max: 5, step: 0.1, defaultValue: 2, unit: 'mm' },
			{ key: 'lightPct', label: 'Ambient light', min: 0, max: 100, step: 5, defaultValue: 30, unit: '%' }
		],
		measures: ['Luminescence', 'Resonance intensity', 'Response latency', 'Saturation']
	},
	{
		id: 'EXP-E003',
		code: 'E003',
		title: 'Controlled stimulus comparison',
		subtitle: 'Separate light-driven from vibration-driven luminescence.',
		target: 'Lumen Roots',
		requiresSpecimen: 'FLORA',
		description:
			'Run four crossed conditions (no stimulus, vibration only, light only, both) and compare the luminescent response. Isolates which variable actually drives the organism.',
		parameters: [
			{ key: 'frequencyHz', label: 'Vibration frequency', min: 2, max: 20, step: 0.1, defaultValue: 7.8, unit: 'Hz' },
			{ key: 'amplitudeMm', label: 'Vibration amplitude', min: 0.5, max: 5, step: 0.1, defaultValue: 2, unit: 'mm' },
			{ key: 'lightPct', label: 'Light condition', min: 0, max: 100, step: 5, defaultValue: 50, unit: '%' }
		],
		measures: ['Baseline', 'Vibration only', 'Light only', 'Both', 'Vibration effect', 'Light effect', 'Interaction']
	}
];

export function getExperimentDefinition(id: string): ExperimentDefinition | undefined {
	return EXPERIMENT_DEFINITIONS.find((d) => d.id === id || d.code === id);
}

function measurement(
	key: string,
	label: string,
	value: number,
	unit: string,
	uncertainty: number,
	decimals = 2
): Measurement {
	return { key, label, value: round(value, decimals), unit, uncertainty: round(uncertainty, decimals + 1) };
}

function withNoise(seed: number, key: string, base: number, relative = 0.004): { value: number; uncertainty: number } {
	const uncertainty = Math.abs(base) * relative + 0.001;
	return { value: base + signedNoise(seed, key) * uncertainty, uncertainty };
}

export interface ExperimentValidation {
	ok: boolean;
	errors: string[];
}

export function validateParameters(def: ExperimentDefinition, params: Record<string, number | string>): ExperimentValidation {
	const errors: string[] = [];
	for (const spec of def.parameters) {
		const raw = params[spec.key];
		if (raw === undefined || raw === null || raw === '') {
			errors.push(`${spec.label} is required.`);
			continue;
		}
		const value = Number(raw);
		if (!Number.isFinite(value)) {
			errors.push(`${spec.label} must be a number.`);
		} else if (value < spec.min || value > spec.max) {
			errors.push(`${spec.label} must be between ${spec.min} and ${spec.max} ${spec.unit}.`);
		}
	}
	return { ok: errors.length === 0, errors };
}

function environmentFor(world: WorldTruth, lightPct?: number): Environment {
	const env = { ...world.environment };
	if (lightPct !== undefined) env.ambientLux = clamp(lightPct, 0, 100) * 80;
	return env;
}

/**
 * Execute an experiment. Pure: same world + params + sequence ⇒ same run.
 */
export function runExperiment(
	world: WorldTruth,
	def: ExperimentDefinition,
	params: Record<string, number | string>,
	sequence: number,
	timestamp: number
): ExperimentRun {
	const node = world.veyrite[0];
	const measurements: Measurement[] = [];
	let summary = '';

	if (def.code === 'E001') {
		const frequencyHz = Number(params.frequencyHz);
		const amplitudeMm = Number(params.amplitudeMm);
		const durationS = Number(params.durationS);
		const out = resonanceResponse(node, world.environment, { frequencyHz, amplitudeMm, durationS });
		const v = withNoise(world.seed, `E001:V:${sequence}`, out.voltageV);
		const i = withNoise(world.seed, `E001:I:${sequence}`, out.currentMicroA);
		const x = withNoise(world.seed, `E001:X:${sequence}`, out.peakDisplacementMm);
		measurements.push(
			measurement('peakDisplacementMm', 'Peak displacement', x.value, 'mm', x.uncertainty),
			measurement('voltageV', 'Voltage', v.value, 'V', v.uncertainty),
			measurement('currentMicroA', 'Current', i.value, 'µA', i.uncertainty),
			measurement('resonanceIntensity', 'Resonance intensity', out.intensity, 'n.u.', 0.01, 3),
			measurement('heatingC', 'Heating', out.heatingC, '°C', 0.01, 3)
		);
		summary = out.nearResonance
			? `The specimen answers strongly at ${frequencyHz.toFixed(1)} Hz: ${v.value.toFixed(2)} V across the circuit. The response is sharply peaked, consistent with a resonant mechanism.`
			: `At ${frequencyHz.toFixed(1)} Hz the response is modest (${v.value.toFixed(2)} V). The specimen does not appear to be near its resonant band.`;
	} else if (def.code === 'E002') {
		const frequencyHz = Number(params.frequencyHz);
		const amplitudeMm = Number(params.amplitudeMm);
		const lightPct = Number(params.lightPct);
		const env = environmentFor(world, lightPct);
		const eco = ecologicalResponse(env, node, world.organisms, { frequencyHz, amplitudeMm, durationS: 20 });
		const lum = withNoise(world.seed, `E002:L:${sequence}`, eco.luminescenceLux);
		const latency = 900 - 640 * eco.resonanceIntensity;
		measurements.push(
			measurement('luminescenceLux', 'Luminescence', lum.value, 'lux', lum.uncertainty),
			measurement('resonanceIntensity', 'Resonance intensity', eco.resonanceIntensity, 'n.u.', 0.01, 3),
			measurement('latencyMs', 'Response latency', latency, 'ms', 12, 0),
			measurement('saturationPct', 'Saturation', eco.resonanceIntensity * 100, '%', 1, 1)
		);
		summary =
			eco.resonanceIntensity > 0.5
				? `Luminescence rose to ${lum.value.toFixed(2)} lux with a short latency. The organism is responding strongly to this stimulus.`
				: `Luminescence stayed near ${lum.value.toFixed(2)} lux. This frequency does not appear to excite the organism strongly.`;
	} else {
		const frequencyHz = Number(params.frequencyHz);
		const amplitudeMm = Number(params.amplitudeMm);
		const lightPct = Number(params.lightPct);
		const dark = environmentFor(world, 0);
		const lit = environmentFor(world, lightPct);
		const baseDark = ecologicalResponse(dark, node, world.organisms, { frequencyHz: 0.1, amplitudeMm: 0.01, durationS: 0.1 }).luminescenceLux;
		const vibOnly = ecologicalResponse(dark, node, world.organisms, { frequencyHz, amplitudeMm, durationS: 20 }).luminescenceLux;
		const lightOnly = ecologicalResponse(lit, node, world.organisms, { frequencyHz: 0.1, amplitudeMm: 0.01, durationS: 0.1 }).luminescenceLux;
		const both = ecologicalResponse(lit, node, world.organisms, { frequencyHz, amplitudeMm, durationS: 20 }).luminescenceLux;
		const vibEffect = vibOnly - baseDark;
		const lightEffect = lightOnly - baseDark;
		const interaction = both - baseDark - vibEffect - lightEffect;
		const b = withNoise(world.seed, `E003:B:${sequence}`, baseDark);
		const vo = withNoise(world.seed, `E003:V:${sequence}`, vibOnly);
		const lo = withNoise(world.seed, `E003:L:${sequence}`, lightOnly);
		const bo = withNoise(world.seed, `E003:X:${sequence}`, both);
		measurements.push(
			measurement('baselineLux', 'Baseline (no stimulus)', b.value, 'lux', b.uncertainty),
			measurement('vibrationOnlyLux', 'Vibration only', vo.value, 'lux', vo.uncertainty),
			measurement('lightOnlyLux', 'Light only', lo.value, 'lux', lo.uncertainty),
			measurement('bothLux', 'Vibration + light', bo.value, 'lux', bo.uncertainty),
			measurement('vibrationEffectLux', 'Vibration effect', vibEffect, 'lux', vo.uncertainty + b.uncertainty),
			measurement('lightEffectLux', 'Light effect', lightEffect, 'lux', lo.uncertainty + b.uncertainty),
			measurement('interactionLux', 'Interaction', interaction, 'lux', 0.02, 3)
		);
		summary =
			vibEffect > 0.4 && Math.abs(lightEffect) < vibEffect * 0.6
				? `Vibration alone raised luminescence by ${vibEffect.toFixed(2)} lux, while light alone changed it by ${lightEffect.toFixed(2)} lux. The response is primarily mechano-sensitive, not photic.`
				: `Vibration changed luminescence by ${vibEffect.toFixed(2)} lux and light by ${lightEffect.toFixed(2)} lux. The two stimuli are not clearly separated at this configuration.`;
	}

	return {
		id: `RUN-${def.code}-${String(sequence).padStart(4, '0')}`,
		experimentId: def.id,
		sequence,
		timestamp,
		parameters: { ...params },
		measurements,
		summary,
		provenance: { simVersion: SIM_VERSION, worldSeed: world.seed, worldTick: world.environment.tick }
	};
}

export function getMeasurement(run: ExperimentRun, key: string): number | undefined {
	return run.measurements.find((m) => m.key === key)?.value;
}
