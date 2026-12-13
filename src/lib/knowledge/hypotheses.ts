/**
 * Player knowledge progression.
 *
 * Hypothesis states are derived ONLY from player-linked evidence and
 * deterministic rules. NOVA/Savant output can never grant a state.
 */
import type {
	Discovery,
	EvidenceReference,
	ExperimentRun,
	GameSession,
	Hypothesis,
	HypothesisState,
	TechnologyUnlock
} from '$lib/domain/types';
import { SIM_VERSION } from '$lib/domain/types';
import { getMeasurement } from '$lib/sim/experiments';

export const DISCOVERY_AURALIS_RESONANCE = 'DISC-001';
export const TECH_RESONANCE_SCANNER = 'TECH-001';

let hypothesisCounter = 0;

export function createHypothesis(question: string, statement: string, at: number): Hypothesis {
	hypothesisCounter += 1;
	return {
		id: `HYP-${String(hypothesisCounter).padStart(3, '0')}`,
		question,
		statement,
		createdAt: at,
		evidence: [],
		state: 'open',
		stateHistory: [{ state: 'open', at, reason: 'Hypothesis created by the player.' }]
	};
}

/** Ensure unique ids across a session even after reload. */
export function nextHypothesisId(existing: Hypothesis[]): string {
	const max = existing.reduce((acc, h) => Math.max(acc, Number(h.id.split('-')[1]) || 0), 0);
	return `HYP-${String(max + 1).padStart(3, '0')}`;
}

export function addEvidence(hypothesis: Hypothesis, reference: EvidenceReference, at: number): Hypothesis {
	if (hypothesis.evidence.some((e) => e.sourceId === reference.sourceId && e.stance === reference.stance)) {
		return hypothesis;
	}
	const updated: Hypothesis = { ...hypothesis, evidence: [...hypothesis.evidence, reference] };
	return evaluateHypothesis(updated, at);
}

export function removeEvidence(hypothesis: Hypothesis, sourceId: string, at: number): Hypothesis {
	return evaluateHypothesis(
		{ ...hypothesis, evidence: hypothesis.evidence.filter((e) => e.sourceId !== sourceId) },
		at
	);
}

function transition(h: Hypothesis, state: HypothesisState, at: number, reason: string): Hypothesis {
	if (h.state === state) return h;
	if (h.state === 'validated') return h;
	return { ...h, state, stateHistory: [...h.stateHistory, { state, at, reason }] };
}

/** Deterministic state evaluation from linked evidence. */
export function evaluateHypothesis(h: Hypothesis, at: number): Hypothesis {
	const supports = h.evidence.filter((e) => e.stance === 'supports').length;
	const contradicts = h.evidence.filter((e) => e.stance === 'contradicts').length;
	if (supports === 0 && contradicts === 0) {
		return transition(h, 'open', at, 'No evidence linked yet.');
	}
	if (contradicts > supports) {
		return transition(h, 'invalidated', at, `${contradicts} contradicting vs ${supports} supporting evidence.`);
	}
	if (supports > 0) {
		return transition(h, 'supported', at, `${supports} supporting evidence item(s), ${contradicts} contradicting.`);
	}
	return h;
}

export interface ValidationCheck {
	eligible: boolean;
	reasons: string[];
}

/**
 * Validation predicate for the MVP discovery: Auralis luminescence is driven
 * by Veyrite resonance, not by ambient light.
 */
export function checkValidationEligibility(h: Hypothesis, session: GameSession): ValidationCheck {
	const reasons: string[] = [];
	if (h.state !== 'supported') reasons.push('Hypothesis must be in the supported state with linked evidence.');

	const runs = session.runs;
	const hasResonantAuralis = h.evidence.some((e) => {
		if (e.sourceKind !== 'experiment' || e.stance !== 'supports') return false;
		const run = runs.find((r) => r.id === e.sourceId);
		if (!run || run.experimentId !== 'EXP-E002') return false;
		const intensity = getMeasurement(run, 'resonanceIntensity') ?? 0;
		return intensity >= 0.45;
	});
	if (!hasResonantAuralis) reasons.push('Link an E002 run showing a strong Auralis response near resonance.');

	const hasControlledComparison = h.evidence.some((e) => {
		if (e.sourceKind !== 'experiment' || e.stance !== 'supports') return false;
		const run = runs.find((r) => r.id === e.sourceId);
		if (!run || run.experimentId !== 'EXP-E003') return false;
		const vib = getMeasurement(run, 'vibrationEffectLux') ?? 0;
		const light = getMeasurement(run, 'lightEffectLux') ?? 0;
		return vib > 0.35 && Math.abs(light) < vib * 0.65;
	});
	if (!hasControlledComparison) reasons.push('Link an E003 run isolating vibration from light (vibration effect dominant).');

	return { eligible: reasons.length === 0, reasons };
}

export interface ValidationResult {
	ok: boolean;
	hypothesis: Hypothesis;
	discovery?: Discovery;
	unlock?: TechnologyUnlock;
	error?: string;
}

/**
 * Validate a hypothesis and grant the Resonance Scanner.
 * This is the only path to the MVP technology unlock.
 */
export function validateHypothesis(h: Hypothesis, session: GameSession, at: number): ValidationResult {
	const check = checkValidationEligibility(h, session);
	if (!check.eligible) {
		return { ok: false, hypothesis: h, error: check.reasons.join(' ') };
	}
	if (session.discoveries.some((d) => d.id === DISCOVERY_AURALIS_RESONANCE)) {
		return { ok: false, hypothesis: h, error: 'Discovery already validated.' };
	}
	const evidenceIds = h.evidence.filter((e) => e.stance === 'supports').map((e) => e.sourceId);
	const discovery: Discovery = {
		id: DISCOVERY_AURALIS_RESONANCE,
		title: 'Resonance-driven bioluminescence',
		mechanism:
			'Auralis light production is driven by Veyrite mechano-electric resonance, not by ambient illumination. The organism transduces substrate vibration into luminescence.',
		evidenceIds,
		validatedAt: at,
		simVersion: SIM_VERSION
	};
	const validated = transition(h, 'validated', at, 'Validated by controlled experimental evidence.');
	validated.discoveryId = discovery.id;
	const unlock: TechnologyUnlock = {
		id: TECH_RESONANCE_SCANNER,
		technology: 'RESONANCE_SCANNER',
		discoveryId: discovery.id,
		unlockedAt: at
	};
	return { ok: true, hypothesis: validated, discovery, unlock };
}

export function experimentsForHypothesis(session: GameSession, h: Hypothesis): ExperimentRun[] {
	return session.runs.filter((r) => h.evidence.some((e) => e.sourceId === r.id));
}
