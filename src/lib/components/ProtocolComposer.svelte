<script lang="ts">
	import { game } from '$lib/game/store.svelte';
	import { i18n } from '$lib/i18n/locale.svelte';
	import { currentRegion, currentRegionState } from '$lib/v2/regions';
	import type { Protocol, ProtocolStep, StimulusType } from '$lib/v2/contracts';

	const session = $derived(game.session);
	const world = $derived(session?.v2?.worldRegions);
	const region = $derived(world ? currentRegion(world) : null);
	const regionState = $derived(world ? currentRegionState(world) : null);
	const subjects = $derived(regionState?.species.filter((s) => s.discovered) ?? []);
	const runs = $derived(session?.v2?.protocolRuns ?? []);
	const latest = $derived(runs.length ? runs[runs.length - 1] : null);

	let subjectId = $state('');
	let repetitions = $state(2);
	let control = $state(true);
	let stepCounter = $state(1);
	let steps = $state<ProtocolStep[]>([
		{ id: 'S1', stimulus: 'vibration', frequencyHz: 7.83, amplitudeMm: 2, durationS: 20, measure: ['voltageV'] }
	]);
	let openRun = $state<string | null>(null);

	const STIMULI: { id: StimulusType; label: string; measures: { key: string; label: string }[] }[] = [
		{
			id: 'vibration',
			label: 'Vibration',
			measures: [
				{ key: 'voltageV', label: 'Tension' },
				{ key: 'currentMicroA', label: 'Courant' },
				{ key: 'resonanceIntensity', label: 'Intensité de résonance' },
				{ key: 'luminescenceLux', label: 'Luminescence' },
				{ key: 'heatingC', label: 'Échauffement' }
			]
		},
		{
			id: 'light',
			label: 'Lumière',
			measures: [
				{ key: 'photicLux', label: 'Excitation photonique' },
				{ key: 'luminescenceLux', label: 'Luminescence' }
			]
		},
		{
			id: 'heat',
			label: 'Chaleur',
			measures: [
				{ key: 'heatFluxC', label: 'Flux thermique' },
				{ key: 'luminescenceLux', label: 'Luminescence' }
			]
		},
		{
			id: 'chemical',
			label: 'Chimique',
			measures: [
				{ key: 'concentration', label: 'Concentration' },
				{ key: 'luminescenceLux', label: 'Luminescence' }
			]
		}
	];

	function measuresFor(stimulus: StimulusType): { key: string; label: string }[] {
		return STIMULI.find((s) => s.id === stimulus)?.measures ?? [];
	}

	function addStep(): void {
		stepCounter += 1;
		steps = [...steps, { id: `S${stepCounter}`, stimulus: 'light', lightLux: 800, durationS: 20, measure: ['photicLux'] }];
	}

	function removeStep(id: string): void {
		steps = steps.filter((s) => s.id !== id);
	}

	function changeStimulus(step: ProtocolStep, stimulus: StimulusType): void {
		step.stimulus = stimulus;
		step.measure = measuresFor(stimulus).slice(0, 1).map((m) => m.key);
		steps = [...steps];
	}

	function toggleMeasure(step: ProtocolStep, key: string): void {
		step.measure = step.measure.includes(key) ? step.measure.filter((k) => k !== key) : [...step.measure, key];
		steps = [...steps];
	}

	const VALID_MEASURES = new Set([
		'voltageV', 'currentMicroA', 'resonanceIntensity', 'luminescenceLux', 'heatingC',
		'photicLux', 'heatFluxC', 'concentration', 'populationDelta'
	]);
	const defaultMeasures = (stimulus: string) =>
		stimulus === 'light' ? ['photicLux', 'luminescenceLux'] : stimulus === 'vibration' ? ['voltageV', 'luminescenceLux'] : stimulus === 'heat' ? ['heatFluxC'] : ['concentration'];

	$effect(() => {
		const proposal = game.pendingProtocol;
		if (!proposal) return;
		steps = proposal.steps.map((step, i) => {
			const valid = step.measure.filter((m) => VALID_MEASURES.has(m));
			return {
				id: `S${i + 1}`,
				stimulus: step.stimulus,
				frequencyHz: step.frequencyHz,
				amplitudeMm: step.amplitudeMm,
				lightLux: step.lightLux,
				temperatureDeltaC: step.temperatureDeltaC,
				chemicalGradient: step.chemicalGradient,
				durationS: step.durationS,
				measure: valid.length ? valid : defaultMeasures(step.stimulus)
			};
		});
		stepCounter = proposal.steps.length;
		game.pendingProtocol = null;
	});

	function run(): void {
		if (!session || !subjectId) {
			game.notify('Sélectionnez un sujet biologique avant de lancer le protocole.', 'error');
			return;
		}
		const subject = subjects.find((s) => s.id === subjectId);
		const protocol: Protocol = {
			id: `PRO-${Date.now().toString(36)}`,
			version: 1,
			title: `Protocole libre · ${subject?.name ?? subjectId}`,
			subject: { kind: 'SPECIES', id: subjectId, label: subject?.name ?? subjectId },
			steps,
			repetitions,
			control,
			createdAtTick: regionState?.tick ?? 0,
			author: 'player'
		};
		game.runProtocol(protocol);
	}
</script>

<div class="composer">
	<div class="composer-head">
		<div>
			<div class="label">EXPÉRIMENTATION LIBRE</div>
			<h4>Protocole composable</h4>
		</div>
		<button class="primary" onclick={run} disabled={!subjectId || steps.length === 0}>
			Exécuter le protocole
		</button>
	</div>

	<div class="row">
		<label class="field">
			<span class="label">SUJET</span>
			<select bind:value={subjectId}>
				<option value="">Choisir une espèce…</option>
				{#each subjects as s}<option value={s.id}>{s.name} · {s.id}</option>{/each}
			</select>
		</label>
		<label class="field small-field">
			<span class="label">RÉPÉTITIONS</span>
			<input type="number" min="1" max="8" bind:value={repetitions} />
		</label>
		<label class="field check">
			<input type="checkbox" bind:checked={control} />
			<span>Témoin sans stimulus</span>
		</label>
	</div>

	<div class="steps">
		{#each steps as step (step.id)}
			<div class="step">
				<div class="step-head">
					<span class="mono step-id">{step.id}</span>
					<select value={step.stimulus} onchange={(e) => changeStimulus(step, e.currentTarget.value as StimulusType)} aria-label="Stimulus">
						{#each STIMULI as st}<option value={st.id}>{st.label}</option>{/each}
					</select>
					<button class="icon" onclick={() => removeStep(step.id)} aria-label="Supprimer l’étape">×</button>
				</div>
				<div class="step-params">
					{#if step.stimulus === 'vibration'}
						<label><span>Fréquence</span><input type="number" step="0.1" bind:value={step.frequencyHz} /> Hz</label>
						<label><span>Amplitude</span><input type="number" step="0.1" bind:value={step.amplitudeMm} /> mm</label>
					{:else if step.stimulus === 'light'}
						<label><span>Lumière</span><input type="number" step="50" bind:value={step.lightLux} /> lux</label>
					{:else if step.stimulus === 'heat'}
						<label><span>ΔTempérature</span><input type="number" step="0.5" bind:value={step.temperatureDeltaC} /> °C</label>
					{:else}
						<label><span>Gradient</span><input type="number" step="0.1" bind:value={step.chemicalGradient} /> mmol·L⁻¹</label>
					{/if}
					<label><span>Durée</span><input type="number" step="5" bind:value={step.durationS} /> s</label>
				</div>
				<div class="measures">
					<span class="label">MESURER</span>
					{#each measuresFor(step.stimulus) as m}
						<label class="measure-toggle">
							<input type="checkbox" checked={step.measure.includes(m.key)} onchange={() => toggleMeasure(step, m.key)} />
							<span>{m.label}</span>
						</label>
					{/each}
				</div>
			</div>
		{/each}
		<button class="add-step" onclick={addStep}>+ Ajouter une étape</button>
	</div>

	{#if latest}
		<div class="result">
			<div class="result-head">
				<span class="mono amber">{latest.id}</span>
				{#if latest.negative}<span class="badge">RÉSULTAT NÉGATIF · aucun effet significatif</span>{/if}
				<span class="mono muted small">graine {latest.provenance.seed} · grammaire v{latest.provenance.grammarVersion}</span>
			</div>
			<table>
				<thead><tr><th>Mesure</th><th>Valeur</th><th>Unité</th><th>Incertitude</th></tr></thead>
				<tbody>
					{#each latest.aggregate as m}
						<tr><td>{m.key}</td><td class="mono">{m.value.toFixed(3)}</td><td>{m.unit}</td><td class="mono dim">±{m.uncertainty.toFixed(3)}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}

	{#if runs.length > 1}
		<div class="history">
			<div class="label">ESSAIS PRÉCÉDENTS</div>
			{#each [...runs].reverse().slice(0, 6) as r}
				<button class="history-row" onclick={() => (openRun = openRun === r.id ? null : r.id)}>
					<span class="mono">{r.id}</span>
					<span class="mono dim">{r.aggregate.length} mesures{r.negative ? ' · négatif' : ''}</span>
				</button>
				{#if openRun === r.id}
					<div class="history-detail mono">
						{#each r.aggregate as m}<span>{m.key} = {m.value.toFixed(3)} {m.unit}</span>{/each}
					</div>
				{/if}
			{/each}
		</div>
	{/if}
</div>

<style>
	.composer {
		display: grid;
		gap: 14px;
	}
	.composer-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 12px;
	}
	h4 {
		font-size: 26px;
		margin: 3px 0 0;
	}
	.row {
		display: flex;
		gap: 12px;
		align-items: flex-end;
		flex-wrap: wrap;
	}
	.field {
		display: grid;
		gap: 4px;
		flex: 1;
	}
	.small-field {
		flex: 0 0 110px;
	}
	.field.check {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 0 0 auto;
		font-size: 12px;
		color: rgba(213, 201, 169, 0.7);
	}
	.check input {
		width: auto;
	}
	.steps {
		display: grid;
		gap: 8px;
	}
	.step {
		border: 1px solid var(--line);
		padding: 10px 12px;
		display: grid;
		gap: 8px;
		background: rgba(10, 18, 24, 0.5);
	}
	.step-head {
		display: flex;
		gap: 10px;
		align-items: center;
	}
	.step-id {
		font-size: 9px;
		color: var(--amber);
		letter-spacing: 0.14em;
	}
	.step-head select {
		flex: 1;
		font-size: 11px;
		padding: 5px 8px;
	}
	.icon {
		border: 0;
		font-size: 15px;
		padding: 0 6px;
		color: rgba(213, 201, 169, 0.5);
	}
	.step-params {
		display: flex;
		gap: 14px;
		flex-wrap: wrap;
	}
	.step-params label {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 10px;
		color: rgba(213, 201, 169, 0.55);
	}
	.step-params input {
		width: 72px;
		padding: 4px 6px;
		font-size: 11px;
	}
	.measures {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 12px;
		align-items: center;
	}
	.measure-toggle {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 10px;
		color: rgba(213, 201, 169, 0.6);
	}
	.measure-toggle input {
		width: auto;
	}
	.add-step {
		justify-self: start;
		font-size: 9px;
		padding: 6px 10px;
	}
	.result {
		border-top: 1px solid var(--line);
		padding-top: 12px;
		display: grid;
		gap: 8px;
	}
	.result-head {
		display: flex;
		gap: 12px;
		align-items: center;
		flex-wrap: wrap;
	}
	.badge {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.1em;
		padding: 2px 6px;
		border: 1px solid rgba(214, 139, 83, 0.5);
		color: var(--amber);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 11px;
	}
	th,
	td {
		text-align: left;
		padding: 5px 8px;
		border-bottom: 1px solid rgba(213, 201, 169, 0.07);
	}
	th {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: rgba(213, 201, 169, 0.4);
		font-weight: 400;
	}
	.dim {
		color: rgba(213, 201, 169, 0.35);
	}
	.history {
		display: grid;
		gap: 3px;
		border-top: 1px solid var(--line);
		padding-top: 10px;
	}
	.history-row {
		display: flex;
		justify-content: space-between;
		font-size: 9px;
		text-transform: none;
		letter-spacing: 0;
		padding: 5px 8px;
		border-color: transparent;
		border-bottom: 1px solid var(--line);
	}
	.history-detail {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		font-size: 8.5px;
		color: rgba(213, 201, 169, 0.45);
		padding: 6px 8px;
		background: rgba(10, 18, 24, 0.6);
	}
</style>
