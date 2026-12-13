<script lang="ts">
	import { game } from '$lib/game/store.svelte';
	import { i18n } from '$lib/i18n/locale.svelte';
	import { COMPONENT_CATALOG, deriveCapabilities, getComponent, testInvention, validateBlueprint } from '$lib/v2/invention';
	import type { Blueprint, BlueprintConnection, ComponentPort, Invention } from '$lib/v2/contracts';

	const session = $derived(game.session);
	const equipment = $derived(session?.v2?.equipment ?? null);

	let name = $state('Dispositif de terrain');
	let components = $state<string[]>(['power-cell', 'sensor-lens', 'amplifier']);
	let connections = $state<BlueprintConnection[]>([
		{ from: 'power-cell', to: 'sensor-lens', port: 'power' },
		{ from: 'sensor-lens', to: 'amplifier', port: 'signal' }
	]);
	let draftFrom = $state('');
	let draftPort = $state<ComponentPort>('signal');
	let draftTo = $state('');
	let tested = $state<Invention | null>(null);

	const blueprint = $derived<Blueprint>({
		id: 'BLU-FIELD',
		version: 1,
		name,
		components,
		connections,
		createdAtTick: 0
	});
	const validation = $derived(validateBlueprint(blueprint));
	const capabilities = $derived(deriveCapabilities(blueprint));

	const fromOptions = $derived(components.filter((id) => (getComponent(id)?.ports ?? []).some((p) => p.direction === 'out')));
	const portOptions = $derived(
		[...new Set((getComponent(draftFrom)?.ports ?? []).filter((p) => p.direction === 'out').map((p) => p.port))]
	);
	const toOptions = $derived(
		components.filter((id) => id !== draftFrom && (getComponent(id)?.ports ?? []).some((p) => p.direction === 'in' && p.port === draftPort))
	);

	function addComponent(id: string): void {
		components = [...components, id];
		tested = null;
	}

	function removeComponent(id: string): void {
		components = components.filter((c) => c !== id);
		connections = connections.filter((c) => c.from !== id && c.to !== id);
		tested = null;
	}

	function addConnection(): void {
		if (!draftFrom || !draftTo) return;
		connections = [...connections, { from: draftFrom, to: draftTo, port: draftPort }];
		draftTo = '';
		tested = null;
	}

	function removeConnection(index: number): void {
		connections = connections.filter((_, i) => i !== index);
		tested = null;
	}

	$effect(() => {
		const proposal = game.pendingBlueprint;
		if (!proposal) return;
		name = proposal.name;
		components = proposal.components.filter((id) => getComponent(id));
		connections = proposal.connections
			.filter((c) => components.includes(c.from) && components.includes(c.to))
			.map((c) => ({ ...c, port: c.port as ComponentPort }));
		tested = null;
		game.pendingBlueprint = null;
	});

	function test(): void {
		if (!session) return;
		tested = testInvention(blueprint, session.meta.seed);
	}

	function integrate(): void {
		if (!tested) return;
		game.integrateInvention(tested);
		tested = null;
	}
</script>

<div class="workshop">
	<div class="ws-head">
		<div>
			<div class="label">ATELIER D’INVENTION</div>
			<h4>Concevoir un dispositif</h4>
		</div>
		<label class="name-field">
			<span class="label">NOM</span>
			<input bind:value={name} />
		</label>
	</div>

	<div class="grid">
		<div class="palette">
			<div class="label">COMPOSANTS</div>
			{#each COMPONENT_CATALOG as c}
				<button class="comp" onclick={() => addComponent(c.id)} title={c.description}>
					<span class="comp-label">{c.label}</span>
					<span class="mono comp-meta">{c.category} · {c.massKg} kg</span>
				</button>
			{/each}
		</div>

		<div class="board">
			<div class="label">PLAN · {components.length} COMPOSANTS · {connections.length} LIAISONS</div>
			<div class="nodes">
				{#each components as id (id)}
					<div class="node">
						<span>{getComponent(id)?.label ?? id}</span>
						<button class="icon" onclick={() => removeComponent(id)} aria-label="Retirer">×</button>
					</div>
				{/each}
				{#if components.length === 0}<p class="small muted">Ajoutez des composants depuis la palette.</p>{/if}
			</div>

			<div class="connections">
				{#each connections as connection, i}
					<div class="conn mono">
						<span>{connection.from} → {connection.to}</span>
						<span class="port">{connection.port}</span>
						<button class="icon" onclick={() => removeConnection(i)} aria-label="Retirer la liaison">×</button>
					</div>
				{/each}
			</div>

			<div class="conn-form">
				<select bind:value={draftFrom} aria-label="Depuis">
					<option value="">Depuis…</option>
					{#each fromOptions as id}<option value={id}>{id}</option>{/each}
				</select>
				<select bind:value={draftPort} aria-label="Port">
					{#each portOptions as p}<option value={p}>{p}</option>{/each}
				</select>
				<select bind:value={draftTo} aria-label="Vers">
					<option value="">Vers…</option>
					{#each toOptions as id}<option value={id}>{id}</option>{/each}
				</select>
				<button onclick={addConnection} disabled={!draftFrom || !draftTo}>Lier</button>
			</div>

			{#if validation.errors.length}
				<ul class="errors">{#each validation.errors as e}<li>{e}</li>{/each}</ul>
			{/if}
			{#if validation.warnings.length}
				<ul class="warnings">{#each validation.warnings as w}<li>{w}</li>{/each}</ul>
			{/if}
		</div>

		<div class="readout">
			<div class="label">CAPACITÉS DÉRIVÉES</div>
			<div class="stat"><span>Portée</span><b class="mono">{capabilities.scanRange}</b></div>
			<div class="stat"><span>Sensibilité</span><b class="mono">{capabilities.sensitivity}</b></div>
			<div class="stat"><span>Résonance</span><b class="mono">{capabilities.resonanceDetection}</b></div>
			<div class="stat"><span>Échantillons</span><b class="mono">{capabilities.sampleCapacity}</b></div>
			<div class="stat"><span>Consommation</span><b class="mono">{capabilities.energyDraw}</b></div>
			{#if equipment}
				<div class="equipped mono">
					ÉQUIPÉ : portée {equipment.scanRange} · sens. {equipment.sensitivity} · rés. {equipment.resonanceDetection} · éch. {equipment.sampleCapacity}
				</div>
			{/if}

			<div class="actions">
				<button onclick={test} disabled={!validation.ok}>Tester le prototype</button>
				{#if tested?.validated}
					<button class="primary" onclick={integrate}>Intégrer à l’équipement</button>
				{/if}
			</div>

			{#if tested}
				<div class="tested" class:failed={!tested.validated}>
					<div class="mono tested-score">SCORE {tested.validationScore} · {tested.validated ? 'VALIDÉ' : 'REJETÉ'}</div>
					{#each tested.notes as note}<p>{note}</p>{/each}
					{#if tested.validated}<p>Le dispositif améliore réellement le kit de terrain une fois intégré.</p>{/if}
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.workshop {
		display: grid;
		gap: 14px;
	}
	.ws-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 16px;
		flex-wrap: wrap;
	}
	h4 {
		font-size: 26px;
		margin: 3px 0 0;
	}
	.name-field {
		display: grid;
		gap: 3px;
		min-width: 220px;
	}
	.grid {
		display: grid;
		grid-template-columns: 190px minmax(0, 1fr) 230px;
		gap: 14px;
		align-items: start;
	}
	.palette {
		display: grid;
		gap: 4px;
	}
	.comp {
		display: grid;
		gap: 1px;
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		font-family: var(--font-body);
		padding: 7px 9px;
		font-size: 12px;
	}
	.comp-label {
		color: var(--parchment);
	}
	.comp-meta {
		font-size: 8px;
		color: rgba(213, 201, 169, 0.35);
	}
	.board {
		display: grid;
		gap: 10px;
		border: 1px solid var(--line);
		padding: 12px;
		background: rgba(10, 18, 24, 0.5);
	}
	.nodes {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.node {
		display: flex;
		align-items: center;
		gap: 6px;
		border: 1px solid var(--line-strong);
		padding: 4px 6px 4px 9px;
		font-size: 11px;
		background: rgba(20, 36, 40, 0.6);
	}
	.icon {
		border: 0;
		padding: 0 3px;
		font-size: 13px;
		color: rgba(213, 201, 169, 0.5);
	}
	.connections {
		display: grid;
		gap: 3px;
	}
	.conn {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 9px;
		padding: 4px 6px;
		border: 1px solid var(--line);
		color: rgba(213, 201, 169, 0.55);
	}
	.port {
		color: var(--mineral);
	}
	.conn-form {
		display: flex;
		gap: 6px;
	}
	.conn-form select {
		flex: 1;
		font-size: 10px;
		padding: 5px 6px;
	}
	.conn-form button {
		font-size: 9px;
		padding: 5px 9px;
	}
	.errors,
	.warnings {
		margin: 0;
		padding-left: 16px;
		font-size: 10px;
		display: grid;
		gap: 3px;
	}
	.errors {
		color: var(--amber);
	}
	.warnings {
		color: rgba(213, 201, 169, 0.45);
	}
	.readout {
		display: grid;
		gap: 6px;
	}
	.stat {
		display: flex;
		justify-content: space-between;
		font-size: 11px;
		color: rgba(213, 201, 169, 0.55);
		border-bottom: 1px solid var(--line);
		padding: 4px 0;
	}
	.stat b {
		color: var(--parchment);
		font-weight: 500;
	}
	.equipped {
		font-size: 8px;
		line-height: 1.5;
		color: rgba(119, 169, 154, 0.55);
		margin-top: 4px;
	}
	.actions {
		display: grid;
		gap: 6px;
		margin-top: 6px;
	}
	.actions button {
		font-size: 9px;
	}
	.tested {
		border: 1px solid rgba(119, 169, 154, 0.45);
		padding: 10px;
		display: grid;
		gap: 6px;
		font-size: 11px;
		color: rgba(213, 201, 169, 0.7);
	}
	.tested.failed {
		border-color: rgba(214, 139, 83, 0.5);
	}
	.tested-score {
		font-size: 9px;
		letter-spacing: 0.1em;
		color: var(--mineral);
	}
	.tested.failed .tested-score {
		color: var(--amber);
	}
	.tested p {
		margin: 0;
		line-height: 1.45;
	}
	@media (max-width: 900px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
