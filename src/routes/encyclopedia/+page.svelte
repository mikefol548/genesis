<script lang="ts">
	import { onMount } from 'svelte';
	import { game } from '$lib/game/store.svelte';
	import OrganismArt from '$lib/components/OrganismArt.svelte';
	import SpeciesArt from '$lib/components/SpeciesArt.svelte';
	import { currentRegion, currentRegionState } from '$lib/v2/regions';
	import { fallbackSpecies } from '$lib/v2/species';
	import type { Species } from '$lib/v2/contracts';
	import type { SpeciesProposal } from '$lib/ai/generator';

	onMount(() => game.init());

	const worldRegions = $derived(game.session?.v2?.worldRegions);
	const activeRegion = $derived(worldRegions ? currentRegion(worldRegions) : null);
	const activeState = $derived(worldRegions ? currentRegionState(worldRegions) : null);
	const livingSpecies = $derived(activeState?.species.filter((s) => s.discovered) ?? []);

	let generating = $state(false);
	let generationError = $state<string | null>(null);
	let fallbackNotice = $state<string | null>(null);
	let proposal = $state<{
		accepted: boolean;
		proposal: SpeciesProposal;
		species?: Species | null;
		validation: { accepted: boolean; errors: string[]; warnings: string[]; species?: Species; controlSimulation: { finalPopulation: number } | null };
		attempts: { responseId: string; accepted: boolean; errors: string[] }[];
		model: string;
		usage?: { inputTokens: number; outputTokens: number };
	} | null>(null);

	async function generate(): Promise<void> {
		if (!game.session || !activeRegion || !activeState) return;
		generating = true;
		generationError = null;
		proposal = null;
		fallbackNotice = null;
		try {
			const res = await fetch('/api/generate/species', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					region: {
						id: activeRegion.id,
						name: activeRegion.name,
						biome: activeRegion.biome,
						climate: activeRegion.climate,
						niches: activeRegion.niches
					},
					state: { regionId: activeState.regionId, tick: activeState.tick, species: activeState.species },
					seed: game.session.meta.seed,
					index: activeState.species.length
				})
			});
			const data = await res.json();
			if (!res.ok) {
				generationError = data.error ?? 'Génération impossible.';
				return;
			}
			proposal = data;
		} catch (err) {
			generationError = err instanceof Error ? err.message : 'Erreur réseau.';
		} finally {
			generating = false;
		}
	}

	function accept(): void {
		if (!proposal?.validation.species || !game.session) return;
		const attempt = proposal.attempts[proposal.attempts.length - 1];
		game.commitSpecies(proposal.validation.species, proposal.proposal, attempt?.responseId ?? '', proposal.model);
		proposal = null;
	}

	function useFallback(): void {
		if (!game.session || !activeRegion || !activeState) return;
		const species = fallbackSpecies(game.session.meta.seed, activeRegion, activeState);
		game.commitSpecies(
			species,
			{
				name: species.name,
				genus: species.genus,
				niche: species.niche,
				diet: species.diet,
				morphology: species.morphology,
				traits: species.traits,
				relationships: species.relationships,
				rationale: 'Repli déterministe local : le générateur Savant est indisponible. Cette espèce est dérivée de la graine de l’expédition, pas d’un appel modèle.',
				confidence: 0.2
			},
			'local-fallback',
			'deterministic-fallback'
		);
		fallbackNotice = 'Espèce créée par repli déterministe (Savant indisponible).';
		generationError = null;
	}


	const session = $derived(game.session);
	const hasObservation = (target: string, instrument?: string) =>
		(session?.observations ?? []).some((o) => o.targetId === target && (!instrument || o.instrument === instrument));
	const hasRun = (code: string) => (session?.runs ?? []).some((r) => r.experimentId === `EXP-${code}`);
	const discovered = $derived((session?.discoveries.length ?? 0) > 0);

	interface Field {
		key: string;
		label: string;
		value: string;
		revealed: boolean;
	}
	interface Entry {
		id: string;
		kind: 'LITHARA' | 'AURALIS' | 'KORU' | 'VEYRITE';
		code: string;
		name: string;
		epithet: string;
		fields: Field[];
	}
	const entries = $derived<Entry[]>([
		{
			id: 'lithara',
			kind: 'LITHARA',
			code: 'BIO-001',
			name: 'Lithara',
			epithet: 'mineral-associated microbial biofilm',
			fields: [
				{ key: 'habitat', label: 'Habitat', value: 'Fracture faces of Veyrite, shallow water', revealed: hasObservation('POI-LITHARA') },
				{ key: 'growth', label: 'Growth rate', value: '≈0.04 mm·h⁻¹, doubles on conductive substrate', revealed: hasObservation('POI-LITHARA', 'BIOASSAY') },
				{ key: 'coupling', label: 'Substrate interaction', value: 'Raises Veyrite electrical coupling by up to 45%', revealed: hasObservation('POI-LITHARA', 'BIOASSAY') && hasObservation('POI-VEYRITE', 'SEISMOMETER') },
				{ key: 'role', label: 'Ecological role', value: 'Unknown', revealed: false }
			]
		},
		{
			id: 'auralis',
			kind: 'AURALIS',
			code: 'BIO-002',
			name: 'Auralis',
			epithet: 'translucent luminous organism, deep-rooted',
			fields: [
				{ key: 'habitat', label: 'Habitat', value: 'Shallows margins, rooted in mineral sediment', revealed: hasObservation('POI-AURALIS') },
				{ key: 'spectrum', label: 'Spectral peak', value: '512 nm, narrow-band', revealed: hasObservation('POI-AURALIS', 'LUMINOMETER') },
				{ key: 'response', label: 'Stimulus response', value: 'Luminescence follows substrate vibration near 7.83 Hz', revealed: hasRun('E002') },
				{ key: 'mechanism', label: 'Mechanism', value: 'Mechano-electric transduction via Veyrite resonance', revealed: discovered }
			]
		},
		{
			id: 'koru',
			kind: 'KORU',
			code: 'BIO-003',
			name: 'Koru',
			epithet: 'mobile plated herbivore',
			fields: [
				{ key: 'habitat', label: 'Habitat', value: 'Grazing hollow, Auralis fringe', revealed: hasObservation('POI-KORU') },
				{ key: 'diet', label: 'Diet', value: 'Auralis mantle tissue', revealed: hasObservation('POI-KORU', 'BIOASSAY') },
				{ key: 'behavior', label: 'Behavioral response', value: 'Grazing falls as substrate vibration rises (startle)', revealed: hasObservation('POI-KORU', 'BIOASSAY') },
				{ key: 'dependence', label: 'Auralis dependence', value: 'Unknown', revealed: false }
			]
		},
		{
			id: 'veyrite',
			kind: 'VEYRITE',
			code: 'MIN-001',
			name: 'Veyrite',
			epithet: 'crystalline mineral network',
			fields: [
				{ key: 'composition', label: 'Composition', value: '61% Veyrium, basaltic glass, trace metals', revealed: hasObservation('POI-VEYRITE', 'SPECTROMETER') },
				{ key: 'piezo', label: 'Piezoelectric response', value: 'Strong, anisotropic, peaks at the basin frequency', revealed: hasObservation('POI-VEYRITE') },
				{ key: 'resonance', label: 'Natural resonance', value: '7.83 Hz ± 0.03 Hz, Q ≈ 6.5', revealed: hasRun('E001') },
				{ key: 'cycle', label: 'Planetary coupling', value: 'Resonance cycle modulated by tidal phase', revealed: hasObservation('POI-VEYRITE', 'SEISMOMETER') }
			]
		}
	]);

	const graphNodes = [
		{ id: 'veyrite', label: 'VEYRITE', x: 300, y: 150 },
		{ id: 'lithara', label: 'LITHARA', x: 120, y: 250 },
		{ id: 'auralis', label: 'AURALIS', x: 300, y: 330 },
		{ id: 'koru', label: 'KORU', x: 520, y: 330 },
		{ id: 'resonance', label: 'RESONANCE', x: 520, y: 150 },
		{ id: 'light', label: 'LIGHT', x: 120, y: 100 }
	];
	const edges = $derived([
		{ from: 'resonance', to: 'veyrite', label: 'drives', state: hasObservation('POI-VEYRITE', 'SEISMOMETER') ? 'observed' : 'hidden' },
		{ from: 'veyrite', to: 'lithara', label: 'substrate', state: hasObservation('POI-LITHARA', 'BIOASSAY') ? 'observed' : 'hidden' },
		{ from: 'veyrite', to: 'auralis', label: 'transduces', state: discovered ? 'validated' : hasRun('E003') ? 'hypothesized' : hasObservation('POI-AURALIS') ? 'suspected' : 'hidden' },
		{ from: 'light', to: 'auralis', label: 'illuminates', state: hasRun('E003') ? 'weakened' : hasObservation('POI-AURALIS') ? 'suspected' : 'hidden' },
		{ from: 'auralis', to: 'koru', label: 'feeds', state: hasObservation('POI-KORU', 'BIOASSAY') ? 'observed' : 'hidden' }
	] as const);
	const nodeById = (id: string) => graphNodes.find((n) => n.id === id)!;
	const stateStyle: Record<string, { stroke: string; dash: string; opacity: number }> = {
		hidden: { stroke: '#d5c9a9', dash: '2 6', opacity: 0.1 },
		suspected: { stroke: '#d5c9a9', dash: '4 5', opacity: 0.4 },
		hypothesized: { stroke: '#d68b53', dash: '5 4', opacity: 0.7 },
		observed: { stroke: '#77a99a', dash: '', opacity: 0.8 },
		validated: { stroke: '#d68b53', dash: '', opacity: 1 },
		weakened: { stroke: '#a35f3d', dash: '2 5', opacity: 0.4 }
	};
</script>

<svelte:head><title>Codex · Genesis</title></svelte:head>

<div class="shell">
	<header class="bar">
		<div>
			<a href="/expedition" class="back mono">← EXPEDITION</a>
			<h1>Codex</h1>
		</div>
		<div class="mono right">PROGRESSIVE ENCYCLOPEDIA · EVIDENCE-BACKED</div>
	</header>

	{#if !session}
		<p class="muted pad">No active expedition. <a href="/">Start one.</a></p>
	{:else}
		<p class="intro">
			Fields appear only once the expedition holds evidence for them. Locked entries are not hidden knowledge the game is
			withholding for effect: they are questions the player has not yet measured.
		</p>

		{#if activeRegion && activeState}
			<section class="living">
				<div class="living-head">
					<div>
						<div class="label">MONDE VIVANT · {activeRegion.name.toUpperCase()} · CYCLE {activeState.tick}</div>
						<h2>Espèces observées</h2>
					</div>
					<button class="primary" onclick={generate} disabled={generating}>
						{generating ? 'Génération en cours…' : 'Générer une espèce avec Savant'}
					</button>
				</div>

				<div class="species-grid">
					{#each livingSpecies as sp (sp.id)}
						<div class="species-card panel">
							<SpeciesArt morphology={sp.morphology} size={86} />
							<div class="sp-body">
								<span class="mono sp-id">{sp.id}</span>
								<h3>{sp.name}</h3>
								<div class="mono sp-meta">{sp.niche} · {sp.diet} · {Math.round(sp.population)} ind.</div>
								<div class="mono sp-lineage">{sp.lineage.parentId ? `lignée ${sp.lineage.parentId} · gén. ${sp.lineage.generation}` : 'population fondatrice'}</div>
							</div>
						</div>
					{/each}
				</div>

				{#if generationError}
					<div class="gen-error panel">
						<p>{generationError}</p>
						<div class="gen-actions">
							<button onclick={generate}>Réessayer</button>
							<button onclick={useFallback}>Repli déterministe local</button>
						</div>
						<p class="small muted">Le repli est clairement identifié : aucune génération Savant n’est simulée.</p>
					</div>
				{/if}
				{#if fallbackNotice}
					<p class="gen-note mono">{fallbackNotice}</p>
				{/if}

				{#if proposal}
					<div class="proposal panel" class:rejected={!proposal.accepted}>
						<div class="proposal-head">
							<div>
								<div class="label">{proposal.accepted ? 'PROPOSITION VALIDÉE PAR LE MOTEUR' : 'PROPOSITION REJETÉE PAR LE MOTEUR'}</div>
								<h3>{proposal.proposal.name}</h3>
								<span class="mono genus">genre {proposal.proposal.genus} · niche {proposal.proposal.niche} · {proposal.proposal.diet}</span>
							</div>
							<SpeciesArt morphology={proposal.proposal.morphology} size={110} />
						</div>
						<p class="rationale">{proposal.proposal.rationale}</p>
						<div class="proposal-stats mono">
							<span>confiance modèle {(proposal.proposal.confidence * 100).toFixed(0)}%</span>
							<span>réponse {proposal.attempts[proposal.attempts.length - 1]?.responseId.slice(0, 18)}…</span>
							{#if proposal.validation.controlSimulation}
								<span>population après contrôle : {proposal.validation.controlSimulation.finalPopulation.toFixed(1)}</span>
							{/if}
							{#if proposal.usage}
								<span>tokens {proposal.usage.inputTokens} → {proposal.usage.outputTokens}</span>
							{/if}
						</div>
						{#if proposal.validation.errors.length}
							<ul class="proposal-errors">
								{#each proposal.validation.errors as e}<li>{e}</li>{/each}
							</ul>
						{/if}
						{#if proposal.validation.warnings.length}
							<ul class="proposal-warnings">
								{#each proposal.validation.warnings as w}<li>{w}</li>{/each}
							</ul>
						{/if}
						<div class="gen-actions">
							{#if proposal.accepted}
								<button class="primary" onclick={accept}>Accepter et intégrer au monde</button>
							{/if}
							<button onclick={generate}>Proposer une autre espèce</button>
							<button onclick={() => (proposal = null)}>Rejeter</button>
						</div>
					</div>
				{/if}
			</section>
		{/if}

		<div class="entries">
			{#each entries as entry}
				<article class="panel entry">
					<div class="art"><OrganismArt kind={entry.kind} size={150} /></div>
					<div class="entry-body">
						<div class="entry-head">
							<div>
								<span class="mono code">{entry.code}</span>
								<h2>{entry.name}</h2>
								<span class="epithet">{entry.epithet}</span>
							</div>
							<span class="mono known">{entry.fields.filter((f) => f.revealed).length}/{entry.fields.length}</span>
						</div>
						<div class="fields">
							{#each entry.fields as field}
								<div class="field" class:locked={!field.revealed}>
									<span class="f-label mono">{field.label}</span>
									<span class="f-value">{field.revealed ? field.value : 'UNRESOLVED · requires further observation'}</span>
								</div>
							{/each}
						</div>
					</div>
				</article>
			{/each}
		</div>

		<section class="graph-section">
			<div class="label">RELATIONSHIP GRAPH · DISCOVERED LINKS ONLY</div>
			<div class="panel graph">
				<svg viewBox="0 0 640 420" role="img" aria-label="Knowledge graph of Veyra relationships">
					{#each edges as edge (edge.from + edge.to)}
						{@const a = nodeById(edge.from)}
						{@const b = nodeById(edge.to)}
						{@const st = stateStyle[edge.state]}
						<line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={st.stroke} stroke-opacity={st.opacity} stroke-dasharray={st.dash} stroke-width={edge.state === 'validated' ? 2 : 1.2} />
						<text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6} text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7.5" fill={st.stroke} fill-opacity={Math.max(st.opacity, 0.35)} letter-spacing="1">
							{edge.label.toUpperCase()}
						</text>
					{/each}
					{#each graphNodes as node}
						{@const known = edges.some((e) => (e.from === node.id || e.to === node.id) && e.state !== 'hidden')}
						<g transform={`translate(${node.x} ${node.y})`} opacity={known ? 1 : 0.25}>
							<circle r="30" fill="#0d1b20" stroke={known ? '#77a99a' : '#d5c9a9'} stroke-opacity={known ? 0.6 : 0.15} />
							<circle r="3" fill={known ? '#d68b53' : '#d5c9a9'} fill-opacity={known ? 0.9 : 0.2} />
							<text y="46" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#d5c9a9" fill-opacity={known ? 0.8 : 0.25} letter-spacing="1.5">
								{node.label}
							</text>
						</g>
					{/each}
				</svg>
				<div class="graph-legend mono">
					<span><i style="background:#77a99a"></i> observed</span>
					<span><i style="background:#d68b53"></i> validated / hypothesized</span>
					<span><i style="background:#a35f3d"></i> weakened</span>
					<span><i class="dash"></i> suspected</span>
				</div>
			</div>
		</section>
	{/if}
</div>

<style>
	.shell {
		min-height: 100svh;
		padding: 26px 34px 60px;
		max-width: 1200px;
		margin: 0 auto;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		margin-bottom: 18px;
	}
	.back {
		font-size: 10px;
		letter-spacing: 0.18em;
		display: inline-block;
		margin-bottom: 8px;
	}
	h1 {
		font-size: 44px;
		line-height: 1;
	}
	.right {
		font-size: 9px;
		letter-spacing: 0.22em;
		color: rgba(213, 201, 169, 0.45);
	}
	.intro {
		max-width: 640px;
		color: rgba(213, 201, 169, 0.55);
		font-size: 13px;
		line-height: 1.65;
		margin: 0 0 26px;
	}
	.entries {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
		gap: 16px;
	}
	.entry {
		display: grid;
		grid-template-columns: 150px 1fr;
		gap: 16px;
		padding: 16px;
		align-items: start;
	}
	.art {
		border-right: 1px solid var(--line);
		display: grid;
		place-items: center;
	}
	.entry-head {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 12px;
	}
	.code {
		font-size: 8px;
		letter-spacing: 0.18em;
		color: var(--amber);
	}
	h2 {
		font-size: 28px;
		line-height: 1.1;
		margin: 2px 0;
	}
	.epithet {
		font-family: var(--font-display);
		font-style: italic;
		font-size: 13px;
		color: rgba(213, 201, 169, 0.5);
	}
	.known {
		font-size: 9px;
		color: var(--mineral);
	}
	.fields {
		display: grid;
		gap: 8px;
	}
	.field {
		display: grid;
		gap: 1px;
	}
	.f-label {
		font-size: 8px;
		letter-spacing: 0.14em;
		color: rgba(213, 201, 169, 0.4);
		text-transform: uppercase;
	}
	.f-value {
		font-size: 12px;
		color: rgba(213, 201, 169, 0.78);
		line-height: 1.4;
	}
	.field.locked .f-value {
		color: rgba(213, 201, 169, 0.22);
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.08em;
	}
	.graph-section {
		margin-top: 34px;
	}
	.graph {
		margin-top: 10px;
		padding: 10px;
	}
	.graph svg {
		width: 100%;
		height: auto;
		display: block;
	}
	.graph-legend {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 18px;
		padding: 8px 10px;
		border-top: 1px solid var(--line);
		font-size: 8px;
		letter-spacing: 0.1em;
		color: rgba(213, 201, 169, 0.45);
	}
	.graph-legend span {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.graph-legend i {
		width: 14px;
		height: 2px;
		display: inline-block;
	}
	.graph-legend i.dash {
		background: repeating-linear-gradient(90deg, #d5c9a9 0 3px, transparent 3px 6px);
		opacity: 0.5;
	}
	.pad {
		padding: 40px 0;
	}
	.living {
		margin: 0 0 34px;
		display: grid;
		gap: 14px;
	}
	.living-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 16px;
		flex-wrap: wrap;
	}
	.living-head h2 {
		font-size: 34px;
		margin-top: 4px;
	}
	.species-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		gap: 12px;
	}
	.species-card {
		display: grid;
		grid-template-columns: 86px 1fr;
		gap: 12px;
		padding: 12px;
		align-items: center;
	}
	.sp-body {
		display: grid;
		gap: 3px;
	}
	.sp-id {
		font-size: 8px;
		letter-spacing: 0.12em;
		color: var(--amber);
	}
	.species-card h3 {
		font-size: 24px;
		line-height: 1.1;
	}
	.sp-meta,
	.sp-lineage {
		font-size: 8.5px;
		letter-spacing: 0.06em;
		color: rgba(213, 201, 169, 0.45);
	}
	.gen-error {
		padding: 14px;
		border-color: rgba(214, 139, 83, 0.5);
		display: grid;
		gap: 10px;
	}
	.gen-error p {
		margin: 0;
		font-size: 12px;
		color: var(--amber);
	}
	.gen-actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	.gen-actions button {
		font-size: 9px;
		padding: 6px 10px;
	}
	.gen-note {
		font-size: 9px;
		color: var(--mineral);
		margin: 0;
	}
	.proposal {
		padding: 18px;
		display: grid;
		gap: 12px;
		border-color: rgba(119, 169, 154, 0.5);
	}
	.proposal.rejected {
		border-color: rgba(214, 139, 83, 0.55);
	}
	.proposal-head {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		align-items: flex-start;
	}
	.proposal-head h3 {
		font-size: 30px;
		line-height: 1;
		margin: 5px 0;
	}
	.genus {
		font-size: 9px;
		color: rgba(213, 201, 169, 0.45);
	}
	.rationale {
		font-family: var(--font-display);
		font-size: 17px;
		line-height: 1.5;
		color: rgba(213, 201, 169, 0.8);
		margin: 0;
	}
	.proposal-stats {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		font-size: 8px;
		color: rgba(213, 201, 169, 0.4);
	}
	.proposal-errors,
	.proposal-warnings {
		margin: 0;
		padding-left: 16px;
		font-size: 11px;
		display: grid;
		gap: 3px;
	}
	.proposal-errors {
		color: var(--amber);
	}
	.proposal-warnings {
		color: rgba(213, 201, 169, 0.5);
	}
	@media (max-width: 760px) {
		.shell {
			padding: 18px 16px 40px;
		}
		.entry {
			grid-template-columns: 1fr;
		}
		.art {
			border-right: 0;
			border-bottom: 1px solid var(--line);
			padding-bottom: 12px;
		}
	}
	@media (max-width: 720px) {
		.right {
			display: none;
		}
	}
</style>
