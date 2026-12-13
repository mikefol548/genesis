import { describe, expect, it } from 'vitest';
import { deriveCapabilities, integrateInvention, testInvention, validateBlueprint } from '$lib/v2/invention';
import type { Blueprint } from '$lib/v2/contracts';

function blueprint(components: string[], connections: Blueprint['connections'] = []): Blueprint {
	return { id: 'BLU-TEST', version: 1, name: 'Test', components, connections, createdAtTick: 0 };
}

const valid = blueprint(
	['power-cell', 'sensor-lens', 'amplifier', 'sample-port', 'bio-analyzer'],
	[
		{ from: 'power-cell', to: 'sensor-lens', port: 'power' },
		{ from: 'sensor-lens', to: 'amplifier', port: 'signal' },
		{ from: 'sample-port', to: 'bio-analyzer', port: 'sample' },
		{ from: 'bio-analyzer', to: 'amplifier', port: 'signal' }
	]
);

describe('V2 invention workshop', () => {
	it('accepts a connected blueprint with power, sensor and analysis', () => {
		const res = validateBlueprint(valid);
		expect(res.ok).toBe(true);
	});

	it('rejects a disconnected blueprint', () => {
		const bad = blueprint(['power-cell', 'sensor-lens', 'amplifier'], [{ from: 'power-cell', to: 'sensor-lens', port: 'power' }]);
		const res = validateBlueprint(bad);
		expect(res.ok).toBe(false);
		expect(res.errors.join(' ')).toContain('déconnecté');
	});

	it('rejects incompatible ports', () => {
		const bad = blueprint(['power-cell', 'sensor-lens'], [{ from: 'sensor-lens', to: 'power-cell', port: 'signal' }]);
		const res = validateBlueprint(bad);
		expect(res.ok).toBe(false);
		expect(res.errors.join(' ')).toContain('Port signal incompatible');
	});

	it('derives capabilities from the graph', () => {
		const caps = deriveCapabilities(valid);
		expect(caps.scanRange).toBeGreaterThan(100);
		expect(caps.sensitivity).toBeGreaterThan(0.3);
		expect(caps.sampleCapacity).toBe(3);
	});

	it('offers different trade-offs for different valid graphs', () => {
		const optic = blueprint(['power-cell', 'sensor-lens', 'amplifier'], [{ from: 'power-cell', to: 'sensor-lens', port: 'power' }, { from: 'sensor-lens', to: 'amplifier', port: 'signal' }]);
		const resonance = blueprint(['power-cell', 'piezo-array', 'resonance-filter'], [{ from: 'power-cell', to: 'piezo-array', port: 'power' }, { from: 'piezo-array', to: 'resonance-filter', port: 'signal' }]);
		const a = deriveCapabilities(optic);
		const b = deriveCapabilities(resonance);
		expect(a.scanRange).toBeGreaterThan(b.scanRange);
		expect(b.resonanceDetection).toBeGreaterThan(a.resonanceDetection);
	});

	it('produces a deterministic validation score and honest rejection', () => {
		const a = testInvention(valid, 1337);
		const b = testInvention(valid, 1337);
		expect(a).toEqual(b);
		expect(a.validated).toBe(true);
		const bad = testInvention(blueprint(['sample-port']), 1337);
		expect(bad.validated).toBe(false);
		expect(bad.notes.length).toBeGreaterThan(0);
	});

	it('integration modifies the equipped capabilities', () => {
		const invention = testInvention(valid, 1337);
		const equipment = { scanRange: 100, sensitivity: 0.2, energyDraw: 4, sampleCapacity: 0, resonanceDetection: 0 };
		const next = integrateInvention(equipment, invention);
		expect(next.scanRange).toBeGreaterThan(equipment.scanRange);
		expect(next.sampleCapacity).toBeGreaterThan(equipment.sampleCapacity);
	});
});
