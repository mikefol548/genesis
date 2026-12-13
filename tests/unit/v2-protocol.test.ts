import { describe, expect, it } from 'vitest';
import { executeProtocol, ProtocolError, validateProtocol } from '$lib/v2/protocol';
import type { MechanismContext, Protocol } from '$lib/v2/contracts';

const ctx: MechanismContext = {
	tick: 10,
	seed: 1337,
	environment: { temperatureC: 17, pressureBar: 1.06, humidity: 0.6, illuminationLux: 2000, waterSaturation: 0.6 },
	substrate: { resonanceHz: 7.83, qualityFactor: 6.5, piezoGain: 0.92, biofilmCoverage: 0.28 },
	organism: { vibrationSensitivity: 0.74, photosensitivity: 0.5, metabolicRate: 1, population: 80, carryingCapacity: 240 }
};

function makeProtocol(overrides: Partial<Protocol> = {}): Protocol {
	return {
		id: 'PRO-TEST',
		version: 1,
		title: 'Test protocol',
		subject: { kind: 'FLORA', label: 'Auralis' },
		steps: [
			{ id: 'S1', stimulus: 'vibration', frequencyHz: 7.83, amplitudeMm: 2, durationS: 20, measure: ['voltageV', 'luminescenceLux'] }
		],
		repetitions: 3,
		control: true,
		createdAtTick: 10,
		author: 'player',
		...overrides
	};
}

describe('V2 free protocols', () => {
	it('executes a player-authored composition deterministically', () => {
		const protocol = makeProtocol();
		const a = executeProtocol(protocol, ctx);
		const b = executeProtocol(protocol, ctx);
		expect(a).toEqual(b);
		expect(a.steps[0].outputs.map((o) => o.key)).toEqual(expect.arrayContaining(['voltageV', 'luminescenceLux']));
		expect(a.provenance.grammarVersion).toBe(1);
	});

	it('records a control condition', () => {
		const run = executeProtocol(makeProtocol(), ctx);
		expect(run.steps[0].controlOutputs?.length).toBeGreaterThan(0);
		expect(run.negative).toBe(false);
	});

	it('detects a negative result when the stimulus is null', () => {
		const protocol = makeProtocol({
			steps: [{ id: 'S1', stimulus: 'vibration', frequencyHz: 0, amplitudeMm: 0, durationS: 20, measure: ['voltageV'] }]
		});
		const run = executeProtocol(protocol, ctx);
		expect(run.negative).toBe(true);
	});

	it('supports multi-step protocols mixing stimulus types', () => {
		const protocol = makeProtocol({
			steps: [
				{ id: 'S1', stimulus: 'vibration', frequencyHz: 7.83, amplitudeMm: 2, durationS: 20, measure: ['voltageV'] },
				{ id: 'S2', stimulus: 'light', lightLux: 1200, durationS: 20, measure: ['photicLux', 'luminescenceLux'] },
				{ id: 'S3', stimulus: 'heat', temperatureDeltaC: 4, durationS: 30, measure: ['heatFluxC'] }
			]
		});
		const run = executeProtocol(protocol, ctx);
		expect(run.steps.length).toBe(3);
		expect(run.aggregate.length).toBeGreaterThan(3);
	});

	it('rejects an impossible measurement for the subject explicitly', () => {
		const protocol = makeProtocol({
			subject: { kind: 'MINERAL', label: 'Veyrite' },
			steps: [{ id: 'S1', stimulus: 'vibration', frequencyHz: 7.83, amplitudeMm: 2, durationS: 20, measure: ['luminescenceLux'] }]
		});
		const mineralCtx: MechanismContext = { ...ctx, organism: undefined };
		expect(() => executeProtocol(protocol, mineralCtx)).toThrow(ProtocolError);
		expect(() => executeProtocol(protocol, mineralCtx)).toThrow(/MESURE_IMPOSSIBLE/);
	});

	it('validates protocol bounds', () => {
		expect(validateProtocol(makeProtocol({ repetitions: 0 })).length).toBeGreaterThan(0);
		expect(validateProtocol(makeProtocol({ steps: [] })).length).toBeGreaterThan(0);
		expect(validateProtocol(makeProtocol())).toEqual([]);
	});
});
