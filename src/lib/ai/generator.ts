/**
 * Savant world-generator contract (separate responsibility from NOVA).
 *
 * The generator may see world-building constraints (region climate, niches,
 * existing species) but never NOVA sessions, player hypotheses or hidden
 * truth. It only *proposes* structured content: the deterministic engine
 * validates, simulates and either accepts or rejects it.
 */
import { z } from 'zod';

export const GENERATOR_INSTRUCTIONS_VERSION = 'gen-1.0.0';

export const appendageSchema = z.object({
	type: z.enum(['tendril', 'fin', 'spore', 'leg', 'frond']),
	count: z.number().int().min(0).max(8),
	lengthCm: z.number().min(0).max(80)
});

export const morphologySchema = z.object({
	bodyPlan: z.enum(['radial', 'stalk', 'crawler', 'filament', 'drift']),
	sizeCm: z.number().min(5).max(250),
	segments: z.number().int().min(1).max(14),
	symmetry: z.number().int().min(1).max(9),
	hue: z.number().min(0).max(1),
	glow: z.number().min(0).max(1),
	appendages: z.array(appendageSchema).max(6)
});

export const traitsSchema = z.object({
	metabolicRate: z.number().min(0.2).max(2.5),
	growthRate: z.number().min(0.2).max(2.5),
	mobility: z.number().min(0).max(1),
	photosensitivity: z.number().min(0).max(1),
	vibrationSensitivity: z.number().min(0).max(1),
	resilience: z.number().min(0).max(1)
});

export const relationshipSchema = z.object({
	targetSpeciesId: z.string().min(1),
	type: z.enum(['predation', 'mutualism', 'competition', 'substrate']),
	strength: z.number().min(0).max(1)
});

export const speciesProposalSchema = z.object({
	name: z.string().min(3).max(40),
	genus: z.string().min(2).max(24),
	niche: z.string().min(1),
	diet: z.enum(['mineral', 'phototroph', 'herbivore', 'detritivore', 'parasite']),
	morphology: morphologySchema,
	traits: traitsSchema,
	relationships: z.array(relationshipSchema).max(4),
	rationale: z.string().min(10).max(700),
	confidence: z.number().min(0).max(1)
});

export type SpeciesProposal = z.infer<typeof speciesProposalSchema>;

export const GENERATOR_INSTRUCTIONS = `You are the Genesis world generator for the planet Veyra, a separate responsibility from NOVA (the in-game research assistant).

Task: propose ONE plausible new species for a given region and niche.

Rules:
- Stay compatible with the region's climate, biome and available niches.
- Respect the biological constraints: morphology ranges, trait ranges, appendage counts.
- Relationships may only target species ids provided in the context.
- Be original but coherent: this is an alien natural history, not fantasy magic.
- You do not decide whether the species survives. The deterministic ecology engine will simulate it and may reject your proposal.
- Return only the structured JSON object requested.`;

export interface GeneratorContext {
	region: { id: string; name: string; biome: string; climate: Record<string, number>; niches: string[] };
	species: { id: string; name: string; diet: string; niche: string; population: number }[];
	nicheHint?: string;
}

export function buildGeneratorInput(context: GeneratorContext): string {
	return [
		'## Region',
		JSON.stringify(context.region, null, 1),
		'',
		'## Existing species (relationships may target these ids only)',
		...context.species.map((s) => `- ${s.id} · ${s.name} · ${s.diet} · niche ${s.niche} · population ${Math.round(s.population)}`),
		'',
		context.nicheHint ? `## Requested niche\n${context.nicheHint}` : '',
		'',
		'Propose one new species that fills an unoccupied or under-used niche. Give it a distinct morphology.'
	].join('\n');
}
