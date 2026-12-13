<script lang="ts">
	import { onMount } from 'svelte';
	import { game } from '$lib/game/store.svelte';
	import { EXPERIMENT_DEFINITIONS, getExperimentDefinition, getMeasurement, validateParameters } from '$lib/sim/experiments';
	import MeasurementChart, { type ChartPoint } from '$lib/components/MeasurementChart.svelte';
	import type { ExperimentRun } from '$lib/domain/types';

	onMount(() => game.init());

	const session = $derived(game.session);
	let selectedId = $state('EXP-E001');
	const def = $derived(getExperimentDefinition(selectedId)!);
	let params = $state<Record<string, number | string>>({});
	let chartKey = $state('');
	let compareA = $state<string | null>(null);
	let compareB = $state<string | null>(null);
	let selectedRunId = $state<string | null>(null);
	let hypothesisToLink = $state('');

	$effect(() => {
		const d = def;
		params = Object.fromEntries(d.parameters.map((p) => [p.key, p.defaultValue]));
		chartKey = d.code === 'E001' ? 'voltageV' : d.code === 'E002' ? 'luminescenceLux' : 'vibrationEffectLux';
		compareA = null;
		compareB = null;
		selectedRunId = null;
	});

	const validation = $derived(validateParameters(def, params));
	const runs = $derived(session ? session.runs.filter((r) => r.experimentId === def.id) : []);
	const latest = $derived(runs.length ? runs[runs.length - 1] : null);
	const selectedRun = $derived(runs.find((r) => r.id === selectedRunId) ?? latest);
	const compareRunA = $derived(runs.find((r) => r.id === compareA));
	const compareRunB = $derived(runs.find((r) => r.id === compareB));

	const chartPoints = $derived.by<ChartPoint[]>(() => {
		if (def.code === 'E003') {
			if (!selectedRun) return [];
			const keys = [
				['baselineLux', 'baseline'],
				['vibrationOnlyLux', 'vibration'],
				['lightOnlyLux', 'light'],
				['bothLux', 'both'],
				['vibrationEffectLux', 'vib Δ'],
				['lightEffectLux', 'light Δ']
			] as const;
			return keys.map(([key, label], i) => ({ x: i, y: getMeasurement(selectedRun, key) ?? 0, label }));
		}
		return runs
			.map((r) => ({
				x: Number(r.parameters.frequencyHz),
				y: getMeasurement(r, chartKey) ?? 0
			}))
			.sort((a, b) => a.x - b.x);
	});

	const chartLabel = $derived(
		def.code === 'E003'
			? 'Luminescence by condition (lux)'
			: def.code === 'E001'
				? 'Amplitude driven response'
				: 'Biological response'
	);

	function run(): void {
		const result = game.runExperiment(def.id, params);
		if (result.run) selectedRunId = result.run.id;
	}

	function measure(run: ExperimentRun, key: string): number {
		return getMeasurement(run, key) ?? 0;
	}

	const specimenKinds = $derived(session ? [...new Set(session.specimens.map((s) => s.kind))] : []);
	const hasRequired = $derived(specimenKinds.includes(def.requiresSpecimen));
</script>

<svelte:head><title>Laboratory · Genesis</title></svelte:head>

<div class="shell">
	<header class="bar">
		<div>
			<a href="/expedition" class="back mono">← EXPEDITION</a>
			<h1>Laboratory</h1>
		</div>
		<div class="mono right">FIELD STATION MERIDIAN · WORKBENCH 01</div>
	</header>

	{#if !session}
		<p class="muted pad">No active expedition. <a href="/">Start one.</a></p>
	{:else}
		<div class="layout">
			<section class="left">
				<div class="label">EXPERIMENT SET</div>
				<div class="exp-list">
					{#each EXPERIMENT_DEFINITIONS as e}
						<button class="exp-item" class:active={e.id === selectedId} onclick={() => (selectedId = e.id)}>
							<span class="code mono">{e.code}</span>
							<span class="title">{e.title}</span>
						</button>
					{/each}
				</div>

				<div class="panel specimens">
					<div class="label">SPECIMEN LOCKER</div>
					{#if session.specimens.length === 0}
						<p class="small muted">No specimens yet. Collect samples in the Shallows.</p>
					{:else}
						<div class="chips">
							{#each session.specimens as s}
								<span class="chip mono" class:req={s.kind === def.requiresSpecimen}>{s.id} · {s.kind}</span>
							{/each}
						</div>
					{/if}
					{#if !hasRequired}
						<p class="need mono">REQUIRES: {def.requiresSpecimen} SPECIMEN</p>
					{/if}
				</div>
			</section>

			<section class="center">
				<div class="exp-head">
					<div>
						<div class="label">{def.code} · TARGET {def.target.toUpperCase()}</div>
						<h2>{def.title}</h2>
						<p class="sub">{def.description}</p>
					</div>
				</div>

				<div class="panel controls">
					<div class="label">PARAMETERS</div>
					{#each def.parameters as p}
						<label class="param">
							<span class="pname">{p.label}<span class="unit mono">{p.unit}</span></span>
							<input type="range" min={p.min} max={p.max} step={p.step} bind:value={params[p.key]} />
							<span class="pval mono">{Number(params[p.key]).toFixed(p.step < 1 ? 1 : 0)}</span>
						</label>
					{/each}
					{#if !validation.ok}
						<ul class="errors">
							{#each validation.errors as e}<li>{e}</li>{/each}
						</ul>
					{/if}
					<div class="actions">
						<button class="primary" onclick={run} disabled={!validation.ok || !hasRequired || session.inventory.energy < 10}>
							Run experiment <span class="cost mono">−10 E</span>
						</button>
						<span class="mono energy">ENERGY {session.inventory.energy}%</span>
					</div>
				</div>

				<div class="panel results">
					<div class="results-head">
						<div class="label">MEASURED RESPONSE</div>
						{#if def.code !== 'E003'}
							<select bind:value={chartKey} aria-label="Chart measurement">
								{#each def.measures as m}
									<option value={m.toLowerCase().replace(/[^a-z]/g, '').slice(0, 12)}>{m}</option>
								{/each}
								<option value="voltageV">Voltage</option>
								<option value="currentMicroA">Current</option>
								<option value="peakDisplacementMm">Peak displacement</option>
								<option value="resonanceIntensity">Resonance intensity</option>
								<option value="luminescenceLux">Luminescence</option>
								<option value="latencyMs">Response latency</option>
								<option value="saturationPct">Saturation</option>
							</select>
						{/if}
					</div>
					<MeasurementChart points={chartPoints} kind={def.code === 'E003' ? 'bar' : 'line'} xLabel={def.code === 'E003' ? 'CONDITION' : 'DRIVE FREQUENCY (Hz)'} yLabel={chartLabel} />
					{#if selectedRun}
						<div class="run-detail">
							<div class="run-head">
								<span class="mono amber">{selectedRun.id}</span>
								<span class="mono muted small">{new Date(selectedRun.timestamp).toLocaleTimeString()}</span>
							</div>
							<p class="summary">{selectedRun.summary}</p>
							<div class="measures">
								{#each selectedRun.measurements as m}
									<div class="measure">
										<span class="m-label">{m.label}</span>
										<span class="m-value mono">{m.value} <i>{m.unit}</i></span>
										<span class="m-unc mono">±{m.uncertainty}</span>
									</div>
								{/each}
							</div>
							<div class="params mono">
								{#each Object.entries(selectedRun.parameters) as [k, v]}
									<span>{k}: {v}</span>
								{/each}
							</div>
							{#if session.hypotheses.length}
								<div class="link">
									<select bind:value={hypothesisToLink} aria-label="Hypothesis">
										<option value="">Link to hypothesis…</option>
										{#each session.hypotheses as h}<option value={h.id}>{h.id} · {h.statement.slice(0, 60)}</option>{/each}
									</select>
									<button
										disabled={!hypothesisToLink}
										onclick={() => { game.linkEvidence(hypothesisToLink, selectedRun!.id, 'experiment', 'supports'); hypothesisToLink = ''; }}
									>Attach as supporting evidence</button>
								</div>
							{/if}
						</div>
					{/if}
				</div>
			</section>

			<aside class="right">
				<div class="panel side-card">
					<div class="label">RUN HISTORY · {runs.length}</div>
					<div class="runs scroll">
						{#each [...runs].reverse() as r}
							<button class="run-item" class:active={selectedRunId === r.id || (!selectedRunId && latest?.id === r.id)} onclick={() => (selectedRunId = r.id)}>
								<span class="mono">{r.id}</span>
								<span class="mono dim">{r.parameters.frequencyHz ?? ''} Hz</span>
							</button>
						{/each}
						{#if runs.length === 0}<p class="small muted">No runs yet.</p>{/if}
					</div>
				</div>

				<div class="panel side-card">
					<div class="label">COMPARE RUNS</div>
					<select bind:value={compareA} aria-label="Run A">
						<option value={null}>Run A…</option>
						{#each runs as r}<option value={r.id}>{r.id}</option>{/each}
					</select>
					<select bind:value={compareB} aria-label="Run B">
						<option value={null}>Run B…</option>
						{#each runs as r}<option value={r.id}>{r.id}</option>{/each}
					</select>
					{#if compareRunA && compareRunB}
						<div class="compare">
							<div class="compare-row head mono"><span>MEASURE</span><span>A</span><span>B</span></div>
							{#each compareRunA.measurements as m, i}
								{@const other = compareRunB?.measurements[i]}
								<div class="compare-row mono">
									<span>{m.label}</span>
									<span>{m.value}</span>
									<span class:diff={other && other.value !== m.value}>{other?.value}</span>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</aside>
		</div>
	{/if}
</div>

<style>
	.shell {
		min-height: 100svh;
		padding: 26px 34px 60px;
		max-width: 1500px;
		margin: 0 auto;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		margin-bottom: 26px;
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
	.layout {
		display: grid;
		grid-template-columns: 220px minmax(0, 1fr) 260px;
		gap: 22px;
		align-items: start;
	}
	.exp-list {
		display: grid;
		gap: 1px;
		margin-top: 10px;
		border: 1px solid var(--line);
	}
	.exp-item {
		display: grid;
		grid-template-columns: 40px 1fr;
		gap: 8px;
		align-items: center;
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		padding: 12px 10px;
		border: 0;
		border-bottom: 1px solid var(--line);
		font-family: var(--font-body);
	}
	.exp-item:last-child {
		border-bottom: 0;
	}
	.exp-item.active {
		background: rgba(119, 169, 154, 0.09);
	}
	.exp-item .code {
		font-size: 10px;
		color: var(--amber);
	}
	.exp-item .title {
		font-size: 12.5px;
		line-height: 1.35;
		color: rgba(213, 201, 169, 0.8);
	}
	.exp-item.active .title {
		color: var(--parchment);
	}
	.specimens {
		margin-top: 18px;
		padding: 14px;
		display: grid;
		gap: 9px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.chip {
		font-size: 9px;
		padding: 3px 6px;
		border: 1px solid var(--line);
		color: rgba(213, 201, 169, 0.6);
	}
	.chip.req {
		border-color: rgba(214, 139, 83, 0.5);
		color: var(--amber);
	}
	.need {
		font-size: 9px;
		letter-spacing: 0.12em;
		color: var(--amber);
		margin: 0;
	}
	.exp-head h2 {
		font-size: 34px;
		margin: 6px 0 8px;
	}
	.sub {
		color: rgba(213, 201, 169, 0.6);
		font-size: 13px;
		max-width: 640px;
		margin: 0 0 18px;
		line-height: 1.6;
	}
	.controls {
		padding: 16px;
		display: grid;
		gap: 14px;
	}
	.param {
		display: grid;
		grid-template-columns: 170px 1fr 54px;
		align-items: center;
		gap: 12px;
	}
	.pname {
		font-size: 12px;
		color: rgba(213, 201, 169, 0.75);
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.unit {
		font-size: 9px;
		color: rgba(213, 201, 169, 0.4);
	}
	input[type='range'] {
		accent-color: #77a99a;
		background: transparent;
		border: 0;
		padding: 0;
	}
	.pval {
		font-size: 11px;
		text-align: right;
		color: var(--parchment);
	}
	.errors {
		margin: 0;
		padding-left: 18px;
		color: var(--amber);
		font-size: 11px;
	}
	.actions {
		display: flex;
		justify-content: space-between;
		align-items: center;
		border-top: 1px solid var(--line);
		padding-top: 12px;
	}
	.cost,
	.energy {
		font-size: 9px;
		color: rgba(213, 201, 169, 0.4);
		margin-left: 8px;
	}
	.results {
		margin-top: 20px;
		padding: 16px;
		display: grid;
		gap: 14px;
	}
	.results-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}
	.results-head select {
		width: auto;
		min-width: 180px;
		font-size: 10px;
		padding: 5px 8px;
	}
	.run-detail {
		display: grid;
		gap: 10px;
		border-top: 1px solid var(--line);
		padding-top: 12px;
	}
	.run-head {
		display: flex;
		justify-content: space-between;
	}
	.summary {
		margin: 0;
		font-family: var(--font-display);
		font-size: 18px;
		line-height: 1.45;
		color: rgba(213, 201, 169, 0.9);
	}
	.measures {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 1px;
		background: var(--line);
		border: 1px solid var(--line);
	}
	.measure {
		background: rgba(12, 22, 28, 0.95);
		padding: 8px 10px;
		display: grid;
		gap: 2px;
	}
	.m-label {
		font-size: 9px;
		letter-spacing: 0.08em;
		color: rgba(213, 201, 169, 0.45);
		text-transform: uppercase;
	}
	.m-value {
		font-size: 13px;
		color: var(--parchment);
	}
	.m-value i {
		font-style: normal;
		font-size: 9px;
		color: var(--mineral);
	}
	.m-unc {
		font-size: 8px;
		color: rgba(119, 169, 154, 0.5);
	}
	.params {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		font-size: 9px;
		color: rgba(213, 201, 169, 0.4);
	}
	.link {
		display: flex;
		gap: 8px;
	}
	.link select {
		flex: 1;
		font-size: 10px;
	}
	.link button {
		font-size: 9px;
		letter-spacing: 0.06em;
		text-transform: none;
	}
	.side-card {
		padding: 14px;
		display: grid;
		gap: 9px;
		margin-bottom: 16px;
	}
	.runs {
		max-height: 240px;
		display: grid;
		gap: 2px;
	}
	.run-item {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		padding: 6px 8px;
		font-size: 9px;
		letter-spacing: 0.02em;
		text-transform: none;
		border-color: transparent;
	}
	.run-item.active {
		border-color: var(--line-strong);
		background: rgba(213, 201, 169, 0.05);
	}
	.dim {
		color: rgba(213, 201, 169, 0.4);
	}
	.compare {
		display: grid;
		gap: 3px;
		font-size: 9px;
	}
	.compare-row {
		display: grid;
		grid-template-columns: 1.3fr 0.7fr 0.7fr;
		gap: 6px;
		padding: 3px 0;
		border-bottom: 1px solid rgba(213, 201, 169, 0.06);
	}
	.compare-row.head {
		color: rgba(213, 201, 169, 0.4);
		letter-spacing: 0.12em;
	}
	.compare-row span:first-child {
		color: rgba(213, 201, 169, 0.55);
	}
	.compare-row .diff {
		color: var(--amber);
	}
	.pad {
		padding: 40px 0;
	}
	@media (max-width: 1150px) {
		.layout {
			grid-template-columns: 200px minmax(0, 1fr);
		}
		.right {
			grid-column: 1 / -1;
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 16px;
		}
	}
	@media (max-width: 820px) {
		.shell {
			padding: 18px 16px 40px;
		}
		.layout {
			grid-template-columns: 1fr;
		}
		.right {
			grid-template-columns: 1fr;
		}
		.param {
			grid-template-columns: 1fr;
			gap: 4px;
		}
	}
	@media (max-width: 720px) {
		.right {
			display: none;
		}
	}
</style>
