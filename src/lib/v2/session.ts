/**
 * V2 session extension.
 *
 * The V1 GameSession stays valid on disk: V2 data lives in an optional,
 * versioned `v2` block. Old saves load unchanged and are upgraded on demand.
 */
import type { GameSession } from '$lib/domain/types';
import type { AutonomousStation, GenerationProposal, Invention, InventionCapabilities, ProtocolRun } from './contracts';
import { createWorldRegions, type WorldRegions } from './regions';

export const V2_SESSION_SCHEMA = 2;

export interface SessionV2 {
	schemaVersion: number;
	worldRegions: WorldRegions;
	generationLog: GenerationProposal[];
	protocolRuns: ProtocolRun[];
	inventions: Invention[];
	equipment: InventionCapabilities;
	stations: AutonomousStation[];
}

export type GameSessionV2 = GameSession & { v2?: SessionV2 };

export const DEFAULT_EQUIPMENT: InventionCapabilities = {
	scanRange: 160,
	sensitivity: 0.5,
	energyDraw: 4,
	sampleCapacity: 6,
	resonanceDetection: 0
};

/** Add the V2 block to a session if missing (idempotent). */
export function ensureV2(session: GameSessionV2): GameSessionV2 {
	if (session.v2) return session;
	return {
		...session,
		v2: {
			schemaVersion: V2_SESSION_SCHEMA,
			worldRegions: createWorldRegions(session.meta.seed, session.meta.startedAt),
			generationLog: [],
			protocolRuns: [],
			inventions: [],
			equipment: { ...DEFAULT_EQUIPMENT },
			stations: []
		}
	};
}
