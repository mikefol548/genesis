import { describe, expect, it } from 'vitest';
import { createSession, actionCollect, actionCreateHypothesis, actionLinkEvidence, actionRunExperiment, actionScan, actionValidateHypothesis } from '$lib/game/session';
import { checkValidationEligibility } from '$lib/knowledge/hypotheses';

const T0 = 1_800_000_000_000;

function prepareSession() {
	let session = createSession(1337, T0);
	// scan the Auralis site then collect a flora specimen
	session = actionScan(session, 'POI-AURALIS', 'SCANNER', T0 + 1).session;
	session = actionCollect(session, 'POI-AURALIS', T0 + 2).session;
	return session;
}

describe('Knowledge progression and technology unlock', () => {
	it('creates a player-authored hypothesis in the open state', () => {
		const session = prepareSession();
		const { session: next, hypothesis } = actionCreateHypothesis(session, 'What drives Auralis light?', 'Vibration drives luminescence.', T0 + 3);
		expect(hypothesis.state).toBe('open');
		expect(next.dossier.some((e) => e.kind === 'hypothesis')).toBe(true);
	});

	it('moves to supported only when supporting evidence is linked', () => {
		let session = prepareSession();
		const created = actionCreateHypothesis(session, 'Q', 'Vibration drives luminescence.', T0 + 3);
		session = created.session;
		const run = actionRunExperiment(session, 'EXP-E003', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 50 }, T0 + 4);
		session = run.session;
		const linked = actionLinkEvidence(session, created.hypothesis.id, run.run!.id, 'experiment', 'supports', T0 + 5);
		session = linked.session;
		const h = session.hypotheses[0];
		expect(h.state).toBe('supported');
	});

	it('cannot validate without the required controlled evidence', () => {
		let session = prepareSession();
		const created = actionCreateHypothesis(session, 'Q', 'Vibration drives luminescence.', T0 + 3);
		session = created.session;
		const result = actionValidateHypothesis(session, created.hypothesis.id, T0 + 4);
		expect(result.ok).toBe(false);
		expect(session.discoveries.length).toBe(0);
		expect(session.inventory.resonanceScanner).toBe(false);
	});

	it('completes the discovery → Resonance Scanner unlock loop with real evidence', () => {
		let session = prepareSession();
		const created = actionCreateHypothesis(session, 'What drives Auralis light?', 'Veyrite resonance drives Auralis luminescence, not light.', T0 + 3);
		session = created.session;

		const e002 = actionRunExperiment(session, 'EXP-E002', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 20 }, T0 + 4);
		session = e002.session;
		const e003 = actionRunExperiment(session, 'EXP-E003', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 50 }, T0 + 5);
		session = e003.session;

		session = actionLinkEvidence(session, created.hypothesis.id, e002.run!.id, 'experiment', 'supports', T0 + 6).session;
		session = actionLinkEvidence(session, created.hypothesis.id, e003.run!.id, 'experiment', 'supports', T0 + 7).session;

		const h = session.hypotheses[0];
		expect(checkValidationEligibility(h, session).eligible).toBe(true);

		const validated = actionValidateHypothesis(session, h.id, T0 + 8);
		session = validated.session;
		expect(validated.ok).toBe(true);
		expect(session.discoveries.length).toBe(1);
		expect(session.unlocks.length).toBe(1);
		expect(session.inventory.resonanceScanner).toBe(true);
		expect(session.hypotheses[0].state).toBe('validated');
		expect(session.poiStates['POI-FAULT']).toBe('observed');
	});

	it('cannot validate the same discovery twice', () => {
		let session = prepareSession();
		const created = actionCreateHypothesis(session, 'Q', 'S', T0 + 3);
		session = created.session;
		const e002 = actionRunExperiment(session, 'EXP-E002', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 20 }, T0 + 4);
		session = e002.session;
		const e003 = actionRunExperiment(session, 'EXP-E003', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 50 }, T0 + 5);
		session = e003.session;
		session = actionLinkEvidence(session, created.hypothesis.id, e002.run!.id, 'experiment', 'supports', T0 + 6).session;
		session = actionLinkEvidence(session, created.hypothesis.id, e003.run!.id, 'experiment', 'supports', T0 + 7).session;
		session = actionValidateHypothesis(session, created.hypothesis.id, T0 + 8).session;
		const second = actionValidateHypothesis(session, created.hypothesis.id, T0 + 9);
		expect(second.ok).toBe(false);
	});
});
