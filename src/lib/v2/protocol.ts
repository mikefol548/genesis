/**
 * Composable experimentation.
 *
 * A protocol is a player-authored sequence of stimulus steps with optional
 * control and repetitions. The deterministic mechanism grammar executes it;
 * any valid composition runs, including ones that produce a negative result.
 */
import type { MechanismContext, MechanismInput, MechanismValue, Protocol, ProtocolRun, StimulusType } from './contracts';
import { MECHANISM_GRAMMAR_VERSION } from './contracts';
import { resolveMechanisms } from './mechanisms';

export class ProtocolError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ProtocolError';
	}
}

export function mechanismsForStimulus(stimulus: StimulusType, hasOrganism: boolean): string[] {
	const bio = hasOrganism ? ['bio-response'] : [];
	switch (stimulus) {
		case 'vibration':
			return ['vibration-strain', 'piezo-voltage', 'thermal-dissipation', ...bio];
		case 'light':
			return ['photic-response', ...bio];
		case 'heat':
			return ['thermal-source', ...bio];
		case 'chemical':
			return ['chemical-diffusion', ...bio];
	}
}

function stimulusInput(step: Protocol['steps'][number], zero = false): MechanismInput {
	return {
		frequencyHz: zero ? 0 : step.frequencyHz,
		amplitudeMm: zero ? 0 : step.amplitudeMm,
		lightLux: zero ? 0 : step.lightLux,
		chemicalGradient: zero ? 0 : step.chemicalGradient,
		temperatureDeltaC: zero ? 0 : step.temperatureDeltaC,
		durationS: step.durationS
	};
}

function averageOutputs(runs: MechanismValue[][]): MechanismValue[] {
	const byKey = new Map<string, MechanismValue[]>();
	for (const outputs of runs) for (const o of outputs) {
		const list = byKey.get(o.key) ?? [];
		list.push(o);
		byKey.set(o.key, list);
	}
	const result: MechanismValue[] = [];
	for (const [key, list] of [...byKey.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
		const mean = list.reduce((a, o) => a + o.value, 0) / list.length;
		const uncertainty = Math.sqrt(list.reduce((a, o) => a + o.uncertainty ** 2, 0)) / list.length;
		result.push({ key, value: mean, unit: list[0].unit, uncertainty });
	}
	return result;
}

export function validateProtocol(protocol: Protocol): string[] {
	const errors: string[] = [];
	if (!protocol.steps.length) errors.push('Un protocole requiert au moins une étape.');
	if (protocol.repetitions < 1 || protocol.repetitions > 8) errors.push('Le nombre de répétitions doit être compris entre 1 et 8.');
	for (const step of protocol.steps) {
		if (step.durationS <= 0 || step.durationS > 600) errors.push(`Étape ${step.id} : durée invalide (0–600 s).`);
		if (step.stimulus === 'vibration' && ((step.amplitudeMm ?? 0) < 0 || (step.frequencyHz ?? 0) < 0)) errors.push(`Étape ${step.id} : paramètres de vibration invalides.`);
		if (step.stimulus === 'light' && ((step.lightLux ?? 0) < 0 || (step.lightLux ?? 0) > 8000)) errors.push(`Étape ${step.id} : lumière invalide (0–8000 lux).`);
	}
	return errors;
}

/**
 * Execute a protocol deterministically.
 * Throws ProtocolError with explicit mechanism errors when a composition is
 * unsupported for the chosen subject.
 */
export function executeProtocol(protocol: Protocol, ctx: MechanismContext): ProtocolRun {
	const errors = validateProtocol(protocol);
	if (errors.length) throw new ProtocolError(errors.join(' '));

	const hasOrganism = !!ctx.organism;
	const steps: ProtocolRun['steps'] = [];
	const allOutputs: MechanismValue[][] = [];

	for (const step of protocol.steps) {
		const ids = mechanismsForStimulus(step.stimulus, hasOrganism);
		const repetitions: MechanismValue[][] = [];
		for (let rep = 0; rep < protocol.repetitions; rep++) {
			const repCtx: MechanismContext = { ...ctx, seed: ctx.seed + rep * 101 };
			const input = stimulusInput(step);
			if (ctx.organism) input.population = ctx.organism.population;
			const res = resolveMechanisms(ids, repCtx, input);
			if (!res.ok) throw new ProtocolError(`Étape ${step.id} : ${res.errors.join(', ')}`);
			const filtered = res.outputs.filter((o) => step.measure.length === 0 || step.measure.includes(o.key));
			repetitions.push(filtered);
		}
		const averaged = averageOutputs(repetitions);
		for (const key of step.measure) {
			if (!averaged.some((o) => o.key === key)) {
				throw new ProtocolError(`MESURE_IMPOSSIBLE:${key} pour ce sujet (${step.stimulus}).`);
			}
		}
		let controlOutputs: MechanismValue[] | undefined;
		if (protocol.control) {
			const controlResolve = resolveMechanisms(ids, { ...ctx, seed: ctx.seed + 999 }, stimulusInput(step, true));
			if (!controlResolve.ok) throw new ProtocolError(`Témoin de l’étape ${step.id} : ${controlResolve.errors.join(', ')}`);
			controlOutputs = controlResolve.outputs.filter((o) => step.measure.length === 0 || step.measure.includes(o.key));
		}
		steps.push({ stepId: step.id, outputs: averaged, controlOutputs });
		allOutputs.push(averaged);
	}

	const aggregate = averageOutputs(allOutputs);
	let negative = false;
	const withControl = steps.filter((s) => s.controlOutputs);
	if (withControl.length) {
		negative = withControl.every((s) =>
			s.outputs.every((o) => {
				const c = s.controlOutputs!.find((x) => x.key === o.key);
				if (!c) return true;
				const effect = Math.abs(o.value - c.value);
				return effect <= Math.max(o.uncertainty + c.uncertainty, Math.abs(c.value) * 0.05);
			})
		);
	}

	return {
		id: `PRT-${String(protocol.steps.length).padStart(2, '0')}-${Math.abs(ctx.seed % 10000)}`,
		protocolId: protocol.id,
		protocolVersion: protocol.version,
		tick: ctx.tick,
		steps,
		aggregate,
		negative,
		provenance: { engine: 'genesis-mechanisms', seed: ctx.seed, grammarVersion: MECHANISM_GRAMMAR_VERSION }
	};
}
