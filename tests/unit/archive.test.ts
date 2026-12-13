import { describe, expect, it } from 'vitest';
import { createWorld } from '$lib/sim/world';
import { generateArchive, SURVEY_CYCLES, STATIONS, archiveTokenEstimate } from '$lib/dossier/archive';

const world = createWorld();
const archive = generateArchive(world);

describe('Kestrel archive', () => {
	it('is deterministic for a given world', () => {
		const again = generateArchive(createWorld());
		expect(again.map((r) => r.id)).toEqual(archive.map((r) => r.id));
		expect(again[12].body).toBe(archive[12].body);
	});

	it('contains five records per station per cycle plus a mission report', () => {
		expect(archive.length).toBe(SURVEY_CYCLES * STATIONS.length * 5 + SURVEY_CYCLES);
	});

	it('gives every record provenance, purpose, relation and a body', () => {
		for (const r of archive) {
			expect(r.id).toMatch(/^ARC-/);
			expect(r.purpose.length).toBeGreaterThan(10);
			expect(r.relation.length).toBeGreaterThan(10);
			expect(r.provenance.length).toBeGreaterThan(10);
			expect(r.body.length).toBeGreaterThan(100);
			expect(r.tokens).toBeGreaterThan(20);
		}
	});

	it('has unique ids', () => {
		expect(new Set(archive.map((r) => r.id)).size).toBe(archive.length);
	});

	it('documents the instrument faults used to create negative results', () => {
		const maint = archive.filter((r) => r.kind === 'MAINTENANCE' && r.relation.includes('Explains'));
		expect(maint.length).toBeGreaterThanOrEqual(2);
		const gain = archive.find((r) => r.id === 'ARC-M07K2F');
		expect(gain?.body).toContain('gain');
		const leak = archive.find((r) => r.id === 'ARC-M11K4F');
		expect(leak?.body.toLowerCase()).toContain('light leak');
	});

	it('is a substantial long-context corpus', () => {
		const tokens = archiveTokenEstimate(archive);
		expect(tokens).toBeGreaterThan(50_000);
	});
});
