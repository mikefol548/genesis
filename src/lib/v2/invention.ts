/**
 * Invention workshop.
 *
 * A blueprint is a graph of real components with typed ports. Capabilities are
 * derived from the graph, tested deterministically, and only then integrated
 * into the field equipment. There is no fixed recipe: different valid graphs
 * produce different trade-offs.
 */
import type { Blueprint, ComponentDef, Invention, InventionCapabilities } from './contracts';

export const COMPONENT_CATALOG: ComponentDef[] = [
	{
		id: 'power-cell',
		label: 'Pile à résonance',
		category: 'energy',
		ports: [{ port: 'power', direction: 'out' }],
		cost: 2,
		massKg: 0.4,
		effects: { energyDraw: -3 },
		description: 'Fournit l’énergie au dispositif. Deux piles augmentent la marge mais alourdissent le prototype.'
	},
	{
		id: 'sensor-lens',
		label: 'Lentille de sonde',
		category: 'sensor',
		ports: [
			{ port: 'power', direction: 'in' },
			{ port: 'signal', direction: 'out' }
		],
		cost: 3,
		massKg: 0.3,
		effects: { scanRange: 120, sensitivity: 0.2 },
		description: 'Élargit la portée du scanner et améliore la collecte du signal optique.'
	},
	{
		id: 'piezo-array',
		label: 'Réseau piézo',
		category: 'sensor',
		ports: [
			{ port: 'power', direction: 'in' },
			{ port: 'signal', direction: 'out' }
		],
		cost: 3,
		massKg: 0.5,
		effects: { resonanceDetection: 0.4, sensitivity: 0.1 },
		description: 'Capte les vibrations du substrat : détection de résonance accrue.'
	},
	{
		id: 'amplifier',
		label: 'Amplificateur',
		category: 'analysis',
		ports: [
			{ port: 'signal', direction: 'in' },
			{ port: 'signal', direction: 'out' }
		],
		cost: 2,
		massKg: 0.2,
		effects: { sensitivity: 0.15, energyDraw: 2 },
		description: 'Amplifie le signal analysé au prix d’une consommation supplémentaire.'
	},
	{
		id: 'resonance-filter',
		label: 'Filtre de résonance',
		category: 'analysis',
		ports: [
			{ port: 'signal', direction: 'in' },
			{ port: 'signal', direction: 'out' }
		],
		cost: 3,
		massKg: 0.3,
		effects: { resonanceDetection: 0.35, energyDraw: 1 },
		description: 'Isole la bande de 7,83 Hz, au prix d’un léger bruit de fond.'
	},
	{
		id: 'bio-analyzer',
		label: 'Analyseur biologique',
		category: 'analysis',
		ports: [
			{ port: 'sample', direction: 'in' },
			{ port: 'signal', direction: 'out' }
		],
		cost: 3,
		massKg: 0.6,
		effects: { sensitivity: 0.1, sampleCapacity: 1 },
		description: 'Caractérise les échantillons biologiques prélevés.'
	},
	{
		id: 'sample-port',
		label: 'Porte-échantillon',
		category: 'structure',
		ports: [
			{ port: 'sample', direction: 'in' },
			{ port: 'sample', direction: 'out' }
		],
		cost: 1,
		massKg: 0.4,
		effects: { sampleCapacity: 2 },
		description: 'Ajoute deux emplacements de prélèvement au dispositif.'
	},
	{
		id: 'stabilizer',
		label: 'Stabilisateur',
		category: 'structure',
		ports: [{ port: 'power', direction: 'in' }],
		cost: 1,
		massKg: 0.2,
		effects: { sensitivity: 0.05, energyDraw: 1 },
		description: 'Réduit la dérive optique et améliore légèrement la précision.'
	},
	{
		id: 'deep-probe',
		label: 'Sonde profonde',
		category: 'sensor',
		ports: [
			{ port: 'power', direction: 'in' },
			{ port: 'signal', direction: 'out' }
		],
		cost: 4,
		massKg: 0.8,
		effects: { scanRange: 200, energyDraw: 3 },
		description: 'Portée étendue vers les strates profondes, mais gourmande en énergie.'
	}
];

export function getComponent(id: string): ComponentDef | undefined {
	return COMPONENT_CATALOG.find((c) => c.id === id);
}

export interface BlueprintValidation {
	ok: boolean;
	errors: string[];
	warnings: string[];
}

export function validateBlueprint(blueprint: Blueprint): BlueprintValidation {
	const errors: string[] = [];
	const warnings: string[] = [];
	const components = blueprint.components.map((id) => getComponent(id));
	if (components.some((c) => !c)) errors.push('Composant inconnu dans le plan.');
	if (new Set(blueprint.components).size !== blueprint.components.length) errors.push('Composant présent plusieurs fois.');
	const valid = components.filter((c): c is ComponentDef => !!c);
	if (!valid.some((c) => c.category === 'energy')) errors.push('Le dispositif requiert au moins une source d’énergie.');
	if (!valid.some((c) => c.category === 'sensor')) errors.push('Le dispositif requiert au moins un capteur.');
	if (!valid.some((c) => c.category === 'analysis')) warnings.push('Aucun module d’analyse : la précision restera limitée.');

	for (const connection of blueprint.connections) {
		const from = valid.find((c) => c.id === connection.from);
		const to = valid.find((c) => c.id === connection.to);
		if (!from || !to) {
			errors.push(`Connexion invalide : ${connection.from} → ${connection.to}.`);
			continue;
		}
		const outPort = from.ports.find((p) => p.port === connection.port && p.direction === 'out');
		const inPort = to.ports.find((p) => p.port === connection.port && p.direction === 'in');
		if (!outPort || !inPort) errors.push(`Port ${connection.port} incompatible entre ${from.id} et ${to.id}.`);
	}

	// Connectivity: every component must belong to one connected graph.
	if (valid.length > 1) {
		const adjacency = new Map<string, Set<string>>(valid.map((c) => [c.id, new Set()]));
		for (const connection of blueprint.connections) {
			adjacency.get(connection.from)?.add(connection.to);
			adjacency.get(connection.to)?.add(connection.from);
		}
		const start = valid[0].id;
		const seen = new Set([start]);
		const stack = [start];
		while (stack.length) {
			const current = stack.pop()!;
			for (const next of adjacency.get(current) ?? []) {
				if (!seen.has(next)) {
					seen.add(next);
					stack.push(next);
				}
			}
		}
		if (seen.size !== valid.length) errors.push('Le plan est déconnecté : tous les composants doivent être reliés.');
	}

	return { ok: errors.length === 0, errors, warnings };
}

export function deriveCapabilities(blueprint: Blueprint): InventionCapabilities {
	const caps: InventionCapabilities = { scanRange: 0, sensitivity: 0, energyDraw: 0, sampleCapacity: 0, resonanceDetection: 0 };
	for (const id of blueprint.components) {
		const component = getComponent(id);
		if (!component) continue;
		caps.scanRange += component.effects.scanRange ?? 0;
		caps.sensitivity += component.effects.sensitivity ?? 0;
		caps.energyDraw += component.effects.energyDraw ?? 0;
		caps.sampleCapacity += component.effects.sampleCapacity ?? 0;
		caps.resonanceDetection += component.effects.resonanceDetection ?? 0;
	}
	const connectionBonus = 1 + blueprint.connections.length * 0.04;
	caps.sensitivity *= connectionBonus;
	caps.resonanceDetection *= connectionBonus;
	caps.energyDraw = Math.max(0, caps.energyDraw);
	return {
		scanRange: Math.round(caps.scanRange),
		sensitivity: Math.round(caps.sensitivity * 100) / 100,
		energyDraw: Math.round(caps.energyDraw * 100) / 100,
		sampleCapacity: Math.round(caps.sampleCapacity),
		resonanceDetection: Math.round(caps.resonanceDetection * 100) / 100
	};
}

/**
 * Deterministic bench test: signal quality against a reference noise floor.
 * No random success: the score is a function of the graph.
 */
export function testInvention(blueprint: Blueprint, seed: number): Invention {
	const validation = validateBlueprint(blueprint);
	const caps = deriveCapabilities(blueprint);
	const noiseFloor = 0.4 + (seed % 17) / 40;
	const signal = caps.sensitivity * 2 + caps.resonanceDetection * 1.5 + caps.scanRange / 300;
	const penalty = caps.energyDraw * 0.08;
	const validationScore = validation.ok ? Math.max(0, Math.min(1, signal / (signal + noiseFloor + penalty))) : 0;
	const notes = [...validation.errors, ...validation.warnings];
	if (caps.energyDraw > 3) notes.push('Consommation élevée : l’énergie de terrain se videra vite.');
	return {
		id: `INV-${blueprint.id.slice(-4)}-${Math.abs(seed % 1000)}`,
		blueprintId: blueprint.id,
		name: blueprint.name,
		capabilities: caps,
		validated: validation.ok && validationScore > 0.45,
		validationScore: Math.round(validationScore * 1000) / 1000,
		notes
	};
}

/** Merge an invention into the equipped capabilities (beneficial fields only). */
export function integrateInvention(equipment: InventionCapabilities, invention: Invention): InventionCapabilities {
	return {
		scanRange: Math.max(equipment.scanRange, invention.capabilities.scanRange),
		sensitivity: Math.max(equipment.sensitivity, invention.capabilities.sensitivity),
		energyDraw: Math.min(equipment.energyDraw, Math.max(0, invention.capabilities.energyDraw)),
		sampleCapacity: Math.max(equipment.sampleCapacity, invention.capabilities.sampleCapacity),
		resonanceDetection: Math.max(equipment.resonanceDetection, invention.capabilities.resonanceDetection)
	};
}
