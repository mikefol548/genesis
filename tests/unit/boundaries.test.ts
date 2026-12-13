import { describe, expect, it } from 'vitest';
import { createWorld, SHALLOWS_POIS } from '$lib/sim/world';
import { scanPoi } from '$lib/services/observations';
import { createSession, actionScan, actionCollect, actionRunExperiment } from '$lib/game/session';
import { assembleContext } from '$lib/dossier/context';
import { generateArchive } from '$lib/dossier/archive';

const HIDDEN_KEYS = ['naturalFrequencyHz', 'qualityFactor', 'piezoGain', 'biofilmCoverage', 'traits', 'coupling', 'luminescenceGain', 'vibrationSensitivity'];

describe('Hidden truth / player evidence boundary', () => {
	it('observations contain no hidden world fields', () => {
		const world = createWorld();
		for (const poi of SHALLOWS_POIS) {
			const obs = scanPoi(world, poi, 'SCANNER', 1, 1000);
			const serialized = JSON.stringify(obs);
			for (const key of HIDDEN_KEYS) expect(serialized).not.toContain(key);
		}
	});

	it('every observation has provenance, uncertainty and a stable id', () => {
		const world = createWorld();
		const obs = scanPoi(world, SHALLOWS_POIS[1], 'SPECTROMETER', 3, 2000);
		expect(obs.id).toBe('OBS-0003');
		expect(obs.provenance.simVersion).toBe('1.0.0');
		expect(obs.provenance.worldSeed).toBe(world.seed);
		for (const m of obs.measurements) expect(m.uncertainty).toBeGreaterThan(0);
	});

	it('the assembled dossier never contains hidden truth', () => {
		let session = createSession(1337, 1000);
		session = actionScan(session, 'POI-VEYRITE', 'SEISMOMETER', 1001).session;
		session = actionScan(session, 'POI-AURALIS', 'SCANNER', 1002).session;
		session = actionCollect(session, 'POI-AURALIS', 1003).session;
		session = actionRunExperiment(session, 'EXP-E003', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 50 }, 1004).session;
		const archive = generateArchive(session.world);
		const context = assembleContext(session, archive, { mode: 'full', question: 'What drives Auralis luminescence?' });
		for (const key of HIDDEN_KEYS) {
			expect(context.text.includes(`"${key}"`)).toBe(false);
		}
		// The dossier is substantial: archive records dominate.
		expect(context.archiveRecords).toBe(archive.length);
		expect(context.includedIds.length).toBeGreaterThan(500);
	});

});
