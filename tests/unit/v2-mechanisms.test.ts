import { describe, expect, it } from 'vitest';
import { resolveMechanisms } from '$lib/v2/mechanisms';
import type { MechanismContext, MechanismInput } from '$lib/v2/contracts';

const ctx: MechanismContext = {
	tick: 1,
	seed: 1337,
	environment: { temperatureC: 17.2, pressureBar: 1.06, humidity: 0.6, illuminationLux: 2400, waterSaturation: 0.62 },
	substrate: { resonanceHz: 7.83, qualityFactor: 6.5, piezoGain: 0.92, biofilmCoverage: 0.28 },
	organism: { vibrationSensitivity: 0.74, photosensitivity: 0.5, metabolicRate: 1, population: 60, carryingCapacity: 200 }
};

const input: MechanismInput = { frequencyHz: 7.83, amplitudeMm: 2, durationS: 20, lightLux: 300, chemicalGradient: 2, population: 60 };

describe('V2 mechanism grammar', () => {
	it('orders mechanisms by data dependency regardless of input order', () => {
		const a = resolveMechanisms(['piezo-voltage', 'vibration-strain'], ctx, { ...input });
		const b = resolveMechanisms(['vibration-strain', 'piezo-voltage'], ctx, { ...input });
		expect(a.ok).toBe(true);
		expect(a.order).toEqual(['vibration-strain', 'piezo-voltage']);
		expect(a.order).toEqual(b.order);
		expect(a.outputs.map((o) => o.key)).toEqual(b.outputs.map((o) => o.key));
		expect(a.outputs).toEqual(b.outputs);
	});

	it('rejects an unsupported mechanism explicitly', () => {
		const res = resolveMechanisms(['vibration-strain', 'quantum-teleport'], ctx, { ...input });
		expect(res.ok).toBe(false);
		expect(res.errors).toContain('MECHANISM_NOT_SUPPORTED:quantum-teleport');
		expect(res.outputs).toEqual([]);
	});

	it('reports missing required inputs', () => {
		const res = resolveMechanisms(['vibration-strain'], ctx, { amplitudeMm: 2 });
		expect(res.ok).toBe(false);
		expect(res.errors.some((e) => e.startsWith('MISSING_INPUT:frequencyHz'))).toBe(true);
	});

	it('requires organism context for biological mechanisms', () => {
		const res = resolveMechanisms(['vibration-strain', 'photic-response', 'bio-response'], { ...ctx, organism: undefined }, { ...input });
		expect(res.ok).toBe(false);
		expect(res.errors.join(' ')).toContain('organism context required');
	});

	it('supports novel compositions across domains', () => {
		const res = resolveMechanisms(
			['vibration-strain', 'piezo-voltage', 'thermal-dissipation', 'chemical-diffusion', 'photic-response', 'bio-response', 'population-growth'],
			ctx,
			{ ...input }
		);
		expect(res.ok).toBe(true);
		const keys = res.outputs.map((o) => o.key);
		expect(keys).toContain('voltageV');
		expect(keys).toContain('heatingC');
		expect(keys).toContain('concentration');
		expect(keys).toContain('luminescenceLux');
		expect(keys).toContain('populationDelta');
		expect(res.state.populationDelta).toBeGreaterThan(0);
	});

	it('is deterministic for identical inputs', () => {
		const ids = ['vibration-strain', 'piezo-voltage', 'bio-response'];
		const a = resolveMechanisms(ids, ctx, { ...input });
		const b = resolveMechanisms(ids, ctx, { ...input });
		expect(a).toEqual(b);
	});

	it('produces units and uncertainties on every output', () => {
		const res = resolveMechanisms(['vibration-strain', 'piezo-voltage'], ctx, { ...input });
		for (const o of res.outputs) {
			expect(o.unit.length).toBeGreaterThan(0);
			expect(o.uncertainty).toBeGreaterThan(0);
			expect(Number.isFinite(o.value)).toBe(true);
		}
	});
});
