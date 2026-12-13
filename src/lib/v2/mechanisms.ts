/**
 * Genesis 2.0 mechanism grammar.
 *
 * Mechanisms are declarative, composable rules with explicit units,
 * preconditions and effects. A resolver orders them by data dependencies and
 * executes them deterministically. Unsupported mechanisms or unsatisfied
 * inputs produce explicit errors instead of silently guessing.
 */
import type {
	Mechanism,
	MechanismContext,
	MechanismInput,
	MechanismResolution,
	MechanismValue
} from './contracts';
import { MECHANISM_GRAMMAR_VERSION } from './contracts';
import { magnification } from '$lib/sim/resonance';
import { clamp, round, signedNoise } from '$lib/sim/rng';

function value(ctx: MechanismContext, key: string, v: number, unit: string, relative = 0.01, decimals = 3): MechanismValue {
	const uncertainty = Math.abs(v) * relative + 1e-4;
	const observed = v + signedNoise(ctx.seed, `${key}:${ctx.tick}`) * uncertainty;
	return { key, value: round(observed, decimals), unit, uncertainty: round(uncertainty, decimals + 1) };
}

const vibrationStrain: Mechanism = {
	id: 'vibration-strain',
	version: 1,
	label: 'Vibration → strain',
	consumes: ['frequencyHz', 'amplitudeMm'],
	produces: ['displacementMm', 'strain', 'resonanceIntensity'],
	preconditions: (ctx, input) => {
		const errors: string[] = [];
		if ((input.amplitudeMm ?? 0) < 0) errors.push('amplitudeMm must be ≥ 0');
		if ((input.frequencyHz ?? 0) < 0) errors.push('frequencyHz must be ≥ 0');
		return errors;
	},
	apply: (ctx, input) => {
		const m = magnification(input.frequencyHz ?? 0, ctx.substrate.resonanceHz, ctx.substrate.qualityFactor);
		const displacementMm = (input.amplitudeMm ?? 0) * m;
		const strain = displacementMm / 120;
		const intensity = clamp(m / ctx.substrate.qualityFactor, 0, 1);
		return {
			outputs: [
				value(ctx, 'displacementMm', displacementMm, 'mm', 0.004),
				value(ctx, 'strain', strain, 'n.u.', 0.004, 6),
				value(ctx, 'resonanceIntensity', intensity, 'n.u.', 0.01)
			],
			state: { displacementMm, strain, resonanceIntensity: intensity }
		};
	}
};

const piezoVoltage: Mechanism = {
	id: 'piezo-voltage',
	version: 1,
	label: 'Strain → piezoelectric voltage',
	consumes: ['displacementMm'],
	produces: ['voltageV', 'currentMicroA'],
	preconditions: () => [],
	apply: (ctx, input) => {
		const lithara = 1 + 0.45 * ctx.substrate.biofilmCoverage;
		const environmental =
			(1 + 0.0035 * (ctx.environment.temperatureC - 17.2)) *
			(1 - 0.05 * (ctx.environment.pressureBar - 1.06)) *
			(1 + 0.1 * ctx.environment.waterSaturation);
		const voltageV = ctx.substrate.piezoGain * (input.displacementMm ?? 0) * lithara * environmental;
		const currentMicroA = voltageV * 21.28; // 1 kΩ equivalent in the V1 circuit model
		return {
			outputs: [value(ctx, 'voltageV', voltageV, 'V', 0.01), value(ctx, 'currentMicroA', currentMicroA, 'µA', 0.01)],
			state: { voltageV, currentMicroA }
		};
	}
};

const photicResponse: Mechanism = {
	id: 'photic-response',
	version: 1,
	label: 'Illumination → photic excitation',
	consumes: ['lightLux'],
	produces: ['photicLux'],
	preconditions: () => [],
	apply: (ctx, input) => {
		const light = clamp(input.lightLux ?? ctx.environment.illuminationLux, 0, 8000);
		const photicLux = light * (1 - Math.exp(-light / 900));
		return { outputs: [value(ctx, 'photicLux', photicLux, 'lux', 0.01, 1)], state: { photicLux } };
	}
};

const biologicalResponse: Mechanism = {
	id: 'bio-response',
	version: 1,
	label: 'Stimuli → biological response',
	consumes: [],
	produces: ['luminescenceLux', 'activityIndex'],
	preconditions: (ctx) => (ctx.organism ? [] : ['organism context required for bio-response']),
	apply: (ctx, input) => {
		const org = ctx.organism!;
		const intensity = clamp(input.resonanceIntensity ?? 0, 0, 1);
		const photic = clamp((input.photicLux ?? 0) / 8000, 0, 1);
		const mechano = intensity * org.vibrationSensitivity;
		const heat = clamp(input.heatFluxC ?? 0, 0, 8);
		const luminescenceLux =
			0.1 + 2.6 * Math.pow(clamp(mechano, 0, 1), 1.4) + 0.35 * photic * org.photosensitivity + 0.12 * heat;
		const activityIndex = clamp(0.12 + 0.88 * (1 - Math.exp(-luminescenceLux / 1.3)), 0, 1);
		return {
			outputs: [value(ctx, 'luminescenceLux', luminescenceLux, 'lux', 0.03), value(ctx, 'activityIndex', activityIndex, 'n.u.', 0.02)],
			state: { luminescenceLux, activityIndex }
		};
	}
};

const thermalDissipation: Mechanism = {
	id: 'thermal-dissipation',
	version: 1,
	label: 'Electrical work → heat',
	consumes: ['voltageV', 'durationS'],
	produces: ['heatingC', 'metabolicBoost'],
	preconditions: () => [],
	apply: (ctx, input) => {
		const heatingC = 0.0018 * (input.voltageV ?? 0) ** 2 * (input.durationS ?? 0) / 60;
		const metabolicBoost = 1 + heatingC * 0.4;
		return {
			outputs: [value(ctx, 'heatingC', heatingC, '°C', 0.02, 4), value(ctx, 'metabolicBoost', metabolicBoost, 'n.u.', 0.005)],
			state: { heatingC, metabolicBoost }
		};
	}
};

const chemicalDiffusion: Mechanism = {
	id: 'chemical-diffusion',
	version: 1,
	label: 'Chemical gradient → diffused concentration',
	consumes: ['chemicalGradient'],
	produces: ['concentration'],
	preconditions: () => [],
	apply: (ctx, input) => {
		const gradient = input.chemicalGradient ?? 0;
		const diffusivity = 0.35 + 0.4 * ctx.environment.humidity;
		const concentration = gradient * diffusivity;
		return {
			outputs: [value(ctx, 'concentration', concentration, 'mmol·L⁻¹', 0.02)],
			state: { concentration }
		};
	}
};

const thermalSource: Mechanism = {
	id: 'thermal-source',
	version: 1,
	label: 'Thermal input → heat flux',
	consumes: ['temperatureDeltaC', 'durationS'],
	produces: ['heatFluxC'],
	preconditions: () => [],
	apply: (ctx, input) => {
		const heatFluxC = (input.temperatureDeltaC ?? 0) * ((input.durationS ?? 0) / 60) * 0.8;
		return {
			outputs: [value(ctx, 'heatFluxC', heatFluxC, '°C', 0.03, 4)],
			state: { heatFluxC }
		};
	}
};

const populationGrowth: Mechanism = {
	id: 'population-growth',
	version: 1,
	label: 'Resources → population change',
	consumes: ['metabolicBoost', 'activityIndex', 'population'],
	produces: ['populationDelta'],
	preconditions: (ctx) => (ctx.organism ? [] : ['organism context required for population-growth']),
	apply: (ctx, input) => {
		const org = ctx.organism!;
		const p = clamp(input.population ?? org.population, 0, org.carryingCapacity);
		const k = Math.max(1, org.carryingCapacity);
		const activity = clamp(input.activityIndex ?? 0, 0, 1);
		const boost = clamp(input.metabolicBoost ?? 1, 0.5, 3);
		const r = 0.08 * org.metabolicRate * boost * (0.4 + 0.6 * activity);
		const delta = r * p * (1 - p / k);
		return {
			outputs: [value(ctx, 'populationDelta', delta, 'ind.', 0.02, 3)],
			state: { populationDelta: delta }
		};
	}
};

export const MECHANISM_REGISTRY: Mechanism[] = [
	vibrationStrain,
	piezoVoltage,
	photicResponse,
	biologicalResponse,
	thermalDissipation,
	thermalSource,
	chemicalDiffusion,
	populationGrowth
];

export function getMechanism(id: string): Mechanism | undefined {
	return MECHANISM_REGISTRY.find((m) => m.id === id);
}

/**
 * Resolve a composition of mechanisms in dependency order.
 * Deterministic: the same context, input and mechanism set always produce the
 * same ordered outputs.
 */
export function resolveMechanisms(
	mechanismIds: string[],
	ctx: MechanismContext,
	input: MechanismInput
): MechanismResolution {
	const errors: string[] = [];
	const mechanisms: Mechanism[] = [];
	for (const id of mechanismIds) {
		const m = getMechanism(id);
		if (!m) {
			errors.push(`MECHANISM_NOT_SUPPORTED:${id}`);
			continue;
		}
		if (!mechanisms.includes(m)) mechanisms.push(m);
	}
	if (errors.length) {
		return { ok: false, order: [], outputs: [], state: {}, errors, trace: [] };
	}

	// producers per key (first mechanism in declaration order wins)
	const producer = new Map<string, Mechanism>();
	for (const m of mechanisms) {
		for (const key of m.produces) {
			if (!producer.has(key)) producer.set(key, m);
		}
	}

	// Kahn topological sort with stable ordering by registry index
	const registryIndex = (m: Mechanism) => MECHANISM_REGISTRY.findIndex((r) => r.id === m.id);
	const deps = new Map<Mechanism, Set<Mechanism>>();
	const dependents = new Map<Mechanism, Set<Mechanism>>();
	for (const m of mechanisms) {
		deps.set(m, new Set());
		dependents.set(m, new Set());
	}
	for (const m of mechanisms) {
		for (const key of m.consumes) {
			const p = producer.get(key);
			if (p && p !== m) {
				deps.get(m)!.add(p);
				dependents.get(p)!.add(m);
			}
		}
	}
	const ready = mechanisms.filter((m) => deps.get(m)!.size === 0).sort((a, b) => registryIndex(a) - registryIndex(b));
	const order: Mechanism[] = [];
	while (ready.length) {
		const m = ready.shift()!;
		order.push(m);
		for (const dep of dependents.get(m)!) {
			const set = deps.get(dep)!;
			set.delete(m);
			if (set.size === 0) {
				ready.push(dep);
				ready.sort((a, b) => registryIndex(a) - registryIndex(b));
			}
		}
	}
	if (order.length !== mechanisms.length) {
		return { ok: false, order: order.map((m) => m.id), outputs: [], state: {}, errors: ['MECHANISM_CYCLE'], trace: [] };
	}

	const state: Record<string, number> = {};
	const available = new Set(Object.keys(input).filter((k) => input[k] !== undefined));
	const seen = new Set<string>();
	const outputs: MechanismValue[] = [];
	const trace: { mechanismId: string; outputs: string[] }[] = [];
	for (const m of order) {
		for (const key of m.consumes) {
			if (!available.has(key)) errors.push(`MISSING_INPUT:${key}`);
		}
		if (errors.length) continue;
		const pre = m.preconditions(ctx, input);
		if (pre.length) {
			errors.push(...pre.map((e) => `${m.id}:${e}`));
			continue;
		}
		const result = m.apply(ctx, input);
		for (const [k, v] of Object.entries(result.state)) {
			state[k] = v;
			(input as Record<string, number | undefined>)[k] = v;
			available.add(k);
		}
		const keys: string[] = [];
		for (const o of result.outputs) {
			if (seen.has(o.key)) continue;
			seen.add(o.key);
			outputs.push(o);
			keys.push(o.key);
		}
		trace.push({ mechanismId: m.id, outputs: keys });
	}
	if (errors.length) {
		return { ok: false, order: order.map((m) => m.id), outputs: [], state, errors, trace };
	}
	return { ok: true, order: order.map((m) => m.id), outputs, state, errors: [], trace };
}

export const MECHANISM_COUNT = MECHANISM_REGISTRY.length;
export { MECHANISM_GRAMMAR_VERSION };
