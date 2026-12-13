/**
 * Reactive game store (Svelte 5 runes).
 *
 * Single source of truth for the UI. All mutations go through the session
 * actions, which are deterministic and append to the scientific dossier.
 */
import type { GameSession, Instrument, PointOfInterest, NovaBlueprintProposal, NovaProtocolProposal } from '$lib/domain/types';
import {
	actionCollect,
	actionCreateHypothesis,
	actionLinkEvidence,
	actionRecharge,
	actionRecordNova,
	actionRunExperiment,
	actionScan,
	actionValidateHypothesis,
	clearSession,
	createSession,
	getPoi,
	loadSession,
	saveSession
} from '$lib/game/session';
import { GENESIS_SEED, SHALLOWS_POIS } from '$lib/sim/world';
import { generateArchive, type ArchiveRecord } from '$lib/dossier/archive';
	import { ensureV2, type GameSessionV2 } from '$lib/v2/session';
	import { actionAdvanceEcology, actionCommitSpecies, actionDeployStation, actionDiscoverRegion, actionIntegrateInvention, actionRunProtocol, actionTravel } from '$lib/v2/actions';
	import type { Invention, Protocol, Species } from '$lib/v2/contracts';
	import type { SpeciesProposal } from '$lib/ai/generator';
	import { audio } from '$lib/audio/engine';
	import { i18n } from '$lib/i18n/locale.svelte';
	import { localizeNotification } from '$lib/i18n/notifications';

class GameStore {
	session = $state<GameSessionV2 | null>(null);
	archive = $state<ArchiveRecord[]>([]);
	message = $state<{ text: string; kind: 'info' | 'error' | 'success' } | null>(null);
	/** Currently selected POI in the exploration scene. */
	selectedPoi = $state<string | null>(null);
	pois = $state<PointOfInterest[]>(SHALLOWS_POIS);
	/** Cross-panel requests: NOVA can hand an editable proposal to the datapad. */
	panelRequest = $state<{ tab: 'lab' | 'workshop'; at: number } | null>(null);
	pendingProtocol = $state<NovaProtocolProposal | null>(null);
	pendingBlueprint = $state<NovaBlueprintProposal | null>(null);

	requestPanel(tab: 'lab' | 'workshop'): void {
		this.panelRequest = { tab, at: Date.now() };
	}
	novaOpen = $state(false);
	novaBusy = $state(false);

	init(): void {
		if (this.session) return;
		const restored = loadSession();
		if (restored) this.setSession(restored);
	}

	setSession(session: GameSessionV2): void {
		const upgraded = ensureV2(session);
		this.session = upgraded;
		this.archive = generateArchive(upgraded.world);
		saveSession(upgraded);
	}

	newExpedition(seed = GENESIS_SEED): void {
		clearSession();
		this.setSession(createSession(seed, Date.now()));
		this.selectedPoi = null;
		this.notify('Expedition initialized. Welcome to Veyra.', 'info');
	}

	continueExpedition(): boolean {
		const restored = loadSession();
		if (!restored) return false;
		this.setSession(restored);
		return true;
	}

	notify(text: string, kind: 'info' | 'error' | 'success' = 'info'): void {
		this.message = { text: localizeNotification(text, i18n.current), kind };
		if (kind === 'error') audio.sfx('error');
	}

	get poi(): PointOfInterest | undefined {
		return this.selectedPoi ? this.pois.find((p) => p.id === this.selectedPoi) : undefined;
	}

	select(poiId: string | null): void {
		this.selectedPoi = poiId;
	}

	scan(poiId: string, instrument: Instrument): void {
		if (!this.session) return;
		const result = actionScan(this.session, poiId, instrument, Date.now(), this.pois);
		this.session = result.session as GameSessionV2;
		saveSession(result.session);
		if (result.ok) audio.sfx('scan');
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	collect(poiId: string): void {
		if (!this.session) return;
		const result = actionCollect(this.session, poiId, Date.now(), this.pois);
		this.session = result.session as GameSessionV2;
		saveSession(result.session);
		if (result.ok) audio.sfx('collect');
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	recharge(): void {
		if (!this.session) return;
		const result = actionRecharge(this.session, Date.now());
		this.session = result.session as GameSessionV2;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	runExperiment(experimentId: string, params: Record<string, number | string>): ReturnType<typeof actionRunExperiment> {
		if (!this.session) throw new Error('No active expedition');
		const result = actionRunExperiment(this.session, experimentId, params, Date.now());
		this.session = result.session as GameSessionV2;
		saveSession(result.session);
		if (result.ok) audio.sfx('experiment');
		this.notify(result.message, result.ok ? 'success' : 'error');
		return result;
	}

	createHypothesis(question: string, statement: string): string | null {
		if (!this.session) return null;
		const result = actionCreateHypothesis(this.session, question, statement, Date.now());
		this.session = result.session as GameSessionV2;
		saveSession(result.session);
		this.notify(`Hypothesis ${result.hypothesis.id} created.`, 'success');
		return result.hypothesis.id;
	}

	linkEvidence(hypothesisId: string, sourceId: string, sourceKind: 'observation' | 'experiment', stance: 'supports' | 'contradicts'): void {
		if (!this.session) return;
		const result = actionLinkEvidence(this.session, hypothesisId, sourceId, sourceKind, stance, Date.now());
		this.session = result.session as GameSessionV2;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	validateHypothesis(hypothesisId: string): void {
		if (!this.session) return;
		const result = actionValidateHypothesis(this.session, hypothesisId, Date.now());
		this.session = result.session as GameSessionV2;
		saveSession(result.session);
		if (result.ok) audio.sfx('discovery');
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	recordNova(question: string, investigation: GameSession['novaInsights'][number]['investigation'], contextTokens: number): void {
		if (!this.session) return;
		this.session = actionRecordNova(this.session, question, investigation, contextTokens, Date.now()) as GameSessionV2;
		saveSession(this.session);
	}

	/* ------------------------------- V2 actions ------------------------------ */

	advanceEcology(days: number): void {
		if (!this.session) return;
		const result = actionAdvanceEcology(this.session, days, Date.now());
		this.session = result.session;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	deployStation(poiId: string): void {
		if (!this.session) return;
		const poi = this.pois.find((p) => p.id === poiId);
		const result = actionDeployStation(this.session, poiId, poi?.name ?? poiId, Date.now());
		this.session = result.session;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	discoverRegion(regionId: string): void {
		if (!this.session) return;
		const result = actionDiscoverRegion(this.session, regionId, Date.now());
		this.session = result.session;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	travel(regionId: string): void {
		if (!this.session) return;
		const result = actionTravel(this.session, regionId, Date.now());
		if (result.ok) this.selectedPoi = null;
		this.session = result.session;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	commitSpecies(species: Species, proposal: SpeciesProposal, responseId: string, model: string): void {
		if (!this.session) return;
		const result = actionCommitSpecies(this.session, species, proposal, responseId, model, Date.now());
		this.session = result.session;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	runProtocol(protocol: Protocol): void {
		if (!this.session) return;
		const result = actionRunProtocol(this.session, protocol, Date.now());
		this.session = result.session;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	integrateInvention(invention: Invention): void {
		if (!this.session) return;
		const result = actionIntegrateInvention(this.session, invention, Date.now());
		this.session = result.session;
		saveSession(result.session);
		this.notify(result.message, result.ok ? 'success' : 'error');
	}

	get archiveRecordsAvailable(): number {
		return this.archive.length;
	}
}

export const game = new GameStore();
export { SHALLOWS_POIS };
