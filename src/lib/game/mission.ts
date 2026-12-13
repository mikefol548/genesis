/**
 * Guided first-expedition mission.
 *
 * Steps are derived from the authoritative expedition record, so the mission
 * tracker can never claim progress the player has not actually made.
 */
import type { GameSession } from '$lib/domain/types';
import { getMeasurement } from '$lib/sim/experiments';

export interface MissionStep {
	id: string;
	labelKey: string;
	done: boolean;
}

export interface MissionState {
	steps: MissionStep[];
	current: MissionStep | null;
	completed: boolean;
	doneCount: number;
}

export function computeMission(session: GameSession | null): MissionState {
	const hasVeyriteSeismic = !!session?.observations.some(
		(o) => o.targetId === 'POI-VEYRITE' && o.instrument === 'SEISMOMETER'
	);
	const hasAuralisSample = !!session?.specimens.some((s) => s.kind === 'FLORA');
	const hasResonantE002 = !!session?.runs.some((r) => {
		if (r.experimentId !== 'EXP-E002') return false;
		return (getMeasurement(r, 'resonanceIntensity') ?? 0) >= 0.45;
	});
	const hasE003 = !!session?.runs.some((r) => r.experimentId === 'EXP-E003');
	const hasHypothesisWithEvidence = !!session?.hypotheses.some((h) => h.evidence.length > 0);
	const hasNovaInsight = (session?.novaInsights.length ?? 0) > 0;
	const hasDiscovery = (session?.discoveries.length ?? 0) > 0;
	const usedScanner = !!session?.observations.some(
		(o) => o.targetId === 'POI-FAULT' && o.instrument === 'RESONANCE_SCANNER'
	);

	const steps: MissionStep[] = [
		{ id: 'scanVeyrite', labelKey: 'mission.step.scanVeyrite', done: hasVeyriteSeismic },
		{ id: 'sampleAuralis', labelKey: 'mission.step.sampleAuralis', done: hasAuralisSample },
		{ id: 'e002', labelKey: 'mission.step.e002', done: hasResonantE002 },
		{ id: 'e003', labelKey: 'mission.step.e003', done: hasE003 },
		{ id: 'hypothesis', labelKey: 'mission.step.hypothesis', done: hasHypothesisWithEvidence },
		{ id: 'nova', labelKey: 'mission.step.nova', done: hasNovaInsight },
		{ id: 'validate', labelKey: 'mission.step.validate', done: hasDiscovery },
		{ id: 'scanner', labelKey: 'mission.step.scanner', done: usedScanner }
	];
	const current = steps.find((s) => !s.done) ?? null;
	return {
		steps,
		current,
		completed: current === null,
		doneCount: steps.filter((s) => s.done).length
	};
}
