<script lang="ts">
	import { game } from '$lib/game/store.svelte';
	import { computeMission } from '$lib/game/mission';
	import { i18n } from '$lib/i18n/locale.svelte';
	import { experimentTitle, experimentDescription, parameterLabel, measurementLabel, poiName } from '$lib/i18n/content';
	import { EXPERIMENT_DEFINITIONS, getExperimentDefinition, getMeasurement, validateParameters } from '$lib/sim/experiments';
	import { checkValidationEligibility } from '$lib/knowledge/hypotheses';
	import MeasurementChart, { type ChartPoint } from './MeasurementChart.svelte';
	import OrganismArt from './OrganismArt.svelte';
	import ProtocolComposer from './ProtocolComposer.svelte';
	import InventionWorkshop from './InventionWorkshop.svelte';
	import type { ArchiveRecord } from '$lib/dossier/archive';

	type Tab = 'mission' | 'journal' | 'codex' | 'archive' | 'lab' | 'workshop';

	let {
		open = $bindable(false),
		tab = $bindable<Tab>('mission')
	}: { open?: boolean; tab?: Tab } = $props();

	const session = $derived(game.session);
	const mission = $derived(computeMission(session));
	const TABS: { id: Tab; labelKey: string }[] = [
		{ id: 'mission', labelKey: 'datapad.mission' },
		{ id: 'journal', labelKey: 'datapad.journal' },
		{ id: 'codex', labelKey: 'datapad.codex' },
		{ id: 'archive', labelKey: 'datapad.archive' },
		{ id: 'lab', labelKey: 'datapad.lab' },
		{ id: 'workshop', labelKey: 'datapad.workshop' }
	];
	let labMode = $state<'guided' | 'free'>('guided');

	/* ------------------------------- journal ------------------------------- */
	let journalTab = $state<'timeline' | 'hypotheses'>('hypotheses');
	let openHypothesis = $state<string | null>(null);
	let question = $state('');
	let statement = $state('');
	let evidenceSource = $state('');
	let evidenceStance = $state<'supports' | 'contradicts'>('supports');
	const hypothesis = $derived(session?.hypotheses.find((h) => h.id === openHypothesis) ?? null);
	const eligibility = $derived(hypothesis && session ? checkValidationEligibility(hypothesis, session) : null);
	const evidenceOptions = $derived(
		session
			? [
					...session.observations.map((o) => ({ id: o.id, label: `${o.id} · ${o.instrument} · ${o.locationName}`, kind: 'observation' as const })),
					...session.runs.map((r) => ({ id: r.id, label: `${r.id} · ${r.experimentId}`, kind: 'experiment' as const }))
				]
			: []
	);

	function createHypothesis(): void {
		if (question.trim().length < 4 || statement.trim().length < 8) {
			game.notify(i18n.current === 'fr' ? 'Une question et une hypothèse sont requises.' : 'A question and a hypothesis are required.', 'error');
			return;
		}
		const id = game.createHypothesis(question.trim(), statement.trim());
		question = '';
		statement = '';
		if (id) openHypothesis = id;
	}

	function linkEvidence(): void {
		const option = evidenceOptions.find((o) => o.id === evidenceSource);
		if (!option || !openHypothesis) return;
		game.linkEvidence(openHypothesis, option.id, option.kind, evidenceStance);
		evidenceSource = '';
	}

	/* -------------------------------- codex -------------------------------- */
	const hasObservation = (target: string, instrument?: string) =>
		(session?.observations ?? []).some((o) => o.targetId === target && (!instrument || o.instrument === instrument));
	const hasRun = (code: string) => (session?.runs ?? []).some((r) => r.experimentId === `EXP-${code}`);
	const discovered = $derived((session?.discoveries.length ?? 0) > 0);
	const codexEntries = $derived([
		{
			kind: 'AURALIS' as const,
			code: 'BIO-002',
			name: 'Auralis',
			facts: [
				{ label: 'Habitat', value: 'Marges des haut-fonds, enracinée dans les sédiments minéraux', revealed: hasObservation('POI-AURALIS') },
				{ label: 'Pic spectral', value: '512 nm, bande étroite', revealed: hasObservation('POI-AURALIS', 'LUMINOMETER') },
				{ label: 'Réponse', value: 'La luminescence suit la vibration du substrat vers 7,83 Hz', revealed: hasRun('E002') },
				{ label: 'Mécanisme', value: 'Transduction mécano-électrique via la résonance du Veyrite', revealed: discovered }
			]
		},
		{
			kind: 'LITHARA' as const,
			code: 'BIO-001',
			name: 'Lithara',
			facts: [
				{ label: 'Habitat', value: 'Faces de fracture du Veyrite, eau peu profonde', revealed: hasObservation('POI-LITHARA') },
				{ label: 'Croissance', value: '≈0,04 mm·h⁻¹ sur substrat conducteur', revealed: hasObservation('POI-LITHARA', 'BIOASSAY') },
				{ label: 'Couplage', value: 'Augmente le couplage électrique du Veyrite', revealed: hasObservation('POI-LITHARA', 'BIOASSAY') && hasObservation('POI-VEYRITE', 'SEISMOMETER') },
				{ label: 'Rôle écologique', value: 'Inconnu', revealed: false }
			]
		},
		{
			kind: 'KORU' as const,
			code: 'BIO-003',
			name: 'Koru',
			facts: [
				{ label: 'Habitat', value: 'Creux de pâture, lisière d’Auralis', revealed: hasObservation('POI-KORU') },
				{ label: 'Régime', value: 'Tissu du manteau d’Auralis', revealed: hasObservation('POI-KORU', 'BIOASSAY') },
				{ label: 'Réponse', value: 'La pâture diminue quand la vibration augmente', revealed: hasObservation('POI-KORU', 'BIOASSAY') },
				{ label: 'Dépendance', value: 'Inconnue', revealed: false }
			]
		},
		{
			kind: 'VEYRITE' as const,
			code: 'MIN-001',
			name: 'Veyrite',
			facts: [
				{ label: 'Composition', value: '61 % Veyrium, verre basaltique, métaux traces', revealed: hasObservation('POI-VEYRITE', 'SPECTROMETER') },
				{ label: 'Piézoélectricité', value: 'Forte, anisotrope, maximale à la fréquence du bassin', revealed: hasObservation('POI-VEYRITE') },
				{ label: 'Résonance naturelle', value: '7,83 Hz ± 0,03 Hz, Q ≈ 6,5', revealed: hasRun('E001') },
				{ label: 'Couplage planétaire', value: 'Cycle modulé par la phase de marée', revealed: hasObservation('POI-VEYRITE', 'SEISMOMETER') }
			]
		}
	]);

	/* ------------------------------- archive ------------------------------- */
	let archiveQuery = $state('');
	let archiveKind = $state('ALL');
	let selectedRecord = $state<ArchiveRecord | null>(null);
	const archiveKinds = $derived(['ALL', ...new Set(game.archive.map((r) => r.kind))]);
	const filteredArchive = $derived(
		game.archive
			.filter((r) => archiveKind === 'ALL' || r.kind === archiveKind)
			.filter((r) => archiveQuery.trim().length < 2 || `${r.id} ${r.body} ${r.station} ${r.relation}`.toLowerCase().includes(archiveQuery.toLowerCase()))
	);
	const visibleArchive = $derived(filteredArchive.slice(0, 80));

	/* --------------------------------- lab --------------------------------- */
	let selectedExperiment = $state('EXP-E001');
	const experimentDefinition = $derived(getExperimentDefinition(selectedExperiment)!);
	let params = $state<Record<string, number | string>>({});
	let chartKey = $state('voltageV');
	$effect(() => {
		const def = experimentDefinition;
		params = Object.fromEntries(def.parameters.map((p) => [p.key, p.defaultValue]));
		chartKey = def.code === 'E001' ? 'voltageV' : def.code === 'E002' ? 'luminescenceLux' : 'vibrationEffectLux';
	});
	const validation = $derived(validateParameters(experimentDefinition, params));
	const experimentRuns = $derived(session ? session.runs.filter((r) => r.experimentId === experimentDefinition.id) : []);
	const latestRun = $derived(experimentRuns.length ? experimentRuns[experimentRuns.length - 1] : null);
	const chartPoints = $derived.by<ChartPoint[]>(() => {
		if (experimentDefinition.code === 'E003') {
			if (!latestRun) return [];
			const keys = [
				['baselineLux', 'base'],
				['vibrationOnlyLux', 'vib'],
				['lightOnlyLux', 'lum'],
				['bothLux', 'les deux'],
				['vibrationEffectLux', 'Δ vib'],
				['lightEffectLux', 'Δ lum']
			] as const;
			return keys.map(([key, label], i) => ({ x: i, y: getMeasurement(latestRun, key) ?? 0, label }));
		}
		return experimentRuns
			.map((r) => ({ x: Number(r.parameters.frequencyHz), y: getMeasurement(r, chartKey) ?? 0 }))
			.sort((a, b) => a.x - b.x);
	});
	const hasRequiredSpecimen = $derived(
		!!session?.specimens.some((s) => s.kind === experimentDefinition.requiresSpecimen)
	);

	function runExperiment(): void {
		game.runExperiment(experimentDefinition.id, params);
	}

	const CHAR_LABELS: Record<string, string> = {
		baselineLux: 'Référence',
		vibrationOnlyLux: 'Vibration seule',
		lightOnlyLux: 'Lumière seule',
		bothLux: 'Vibration + lumière',
		vibrationEffectLux: 'Effet vibration',
		lightEffectLux: 'Effet lumière',
		interactionLux: 'Interaction',
		peakDisplacementMm: 'Déplacement crête',
		voltageV: 'Tension',
		currentMicroA: 'Courant',
		resonanceIntensity: 'Intensité de résonance',
		heatingC: 'Échauffement',
		luminescenceLux: 'Luminescence',
		latencyMs: 'Latence',
		saturationPct: 'Saturation'
	};
</script>

{#if open && session}
	<div class="scrim" role="presentation" onclick={() => (open = false)}></div>
	<section class="datapad" aria-label={i18n.t('datapad.title')}>
		<header>
			<div class="title">
				<span class="label">FIELD DATAPAD · GENESIS</span>
				<h2>{i18n.t('datapad.title')}</h2>
			</div>
			<nav class="tabs">
				{#each TABS as t}
					<button class:active={tab === t.id} onclick={() => (tab = t.id)}>{i18n.t(t.labelKey)}</button>
				{/each}
			</nav>
			<button class="close" onclick={() => (open = false)} aria-label={i18n.t('datapad.close')}>×</button>
		</header>

		<div class="content scroll">
			{#if tab === 'mission'}
				<div class="mission">
					<div class="mission-head">
						<div class="label">{i18n.t('mission.title')}</div>
						<h3>{i18n.t('mission.objective')}</h3>
						<div class="progress mono">{mission.doneCount} / {mission.steps.length}</div>
					</div>
					<ol class="steps">
						{#each mission.steps as step, i}
							<li class:done={step.done} class:current={!step.done && mission.current?.id === step.id}>
								<span class="step-index mono">{String(i + 1).padStart(2, '0')}</span>
								<span class="step-label">{i18n.t(step.labelKey)}</span>
								<span class="step-state mono">{step.done ? '✓' : !step.done && mission.current?.id === step.id ? '▸' : ''}</span>
							</li>
						{/each}
					</ol>
					{#if mission.completed}
						<p class="complete">{i18n.t('mission.done')}</p>
					{/if}
					<div class="mission-actions">
						<button class="primary" onclick={() => { open = false; game.novaOpen = true; }}>{i18n.t('nav.nova')} · {i18n.t('nova.run')}</button>
						<a href="/map"><button>{i18n.t('nav.map')}</button></a>
					</div>
				</div>
			{:else if tab === 'journal'}
				<div class="sub-tabs">
					<button class:active={journalTab === 'hypotheses'} onclick={() => (journalTab = 'hypotheses')}>{i18n.t('journal.hypotheses')}</button>
					<button class:active={journalTab === 'timeline'} onclick={() => (journalTab = 'timeline')}>{i18n.t('journal.timeline')}</button>
					<a class="full-link mono" href="/journal">{i18n.t('nav.journal')} ↗</a>
				</div>
				{#if journalTab === 'timeline'}
					<div class="timeline">
						{#each [...session.dossier].reverse().slice(0, 60) as e}
							<div class="event">
								<span class="mono ev-id">{e.id} · {e.kind}</span>
								<span class="ev-title">{e.title}</span>
								<span class="ev-summary">{e.summary}</span>
							</div>
						{/each}
					</div>
				{:else}
					<div class="journal-grid">
						<div class="hypo-list">
							{#each session.hypotheses as h}
								<button class="hypo-item" class:active={openHypothesis === h.id} onclick={() => (openHypothesis = h.id)}>
									<span class="mono id">{h.id}</span>
									<span class="state {h.state}">{h.state.toUpperCase()}</span>
									<span class="hypo-statement">{h.statement}</span>
									<span class="mono foot">{h.evidence.length} {i18n.t('journal.evidence')}</span>
								</button>
							{/each}
							{#if session.hypotheses.length === 0}
								<p class="small muted">{i18n.t('journal.noHypotheses')}</p>
							{/if}
							<div class="new-hypo">
								<div class="label">{i18n.t('journal.newQuestion')}</div>
								<input placeholder={i18n.t('journal.questionPlaceholder')} bind:value={question} />
								<textarea rows="2" placeholder={i18n.t('journal.statementPlaceholder')} bind:value={statement}></textarea>
								<button class="primary" onclick={createHypothesis}>{i18n.t('journal.record')}</button>
							</div>
						</div>
						<div class="hypo-detail">
							{#if hypothesis}
								<div class="detail-head">
									<span class="mono amber">{hypothesis.id}</span>
									<span class="state {hypothesis.state}">{hypothesis.state.toUpperCase()}</span>
								</div>
								<h4>{hypothesis.question}</h4>
								<p class="statement">{hypothesis.statement}</p>
								<div class="label">{i18n.t('journal.evidence')} · {hypothesis.evidence.length}</div>
								{#each hypothesis.evidence as ev}
									<div class="ev-row mono"><span>{ev.sourceId}</span><span class={ev.stance}>{ev.stance === 'supports' ? '↑' : '↓'}</span></div>
								{:else}
									<span class="small muted">{i18n.t('journal.noEvidence')}</span>
								{/each}
								<div class="link-row">
									<select bind:value={evidenceSource} aria-label={i18n.t('journal.evidence')}>
										<option value="">{i18n.t('journal.evidenceSource')}</option>
										{#each evidenceOptions as o}<option value={o.id}>{o.label}</option>{/each}
									</select>
									<select bind:value={evidenceStance} aria-label="stance">
										<option value="supports">{i18n.t('journal.supports')}</option>
										<option value="contradicts">{i18n.t('journal.contradicts')}</option>
									</select>
									<button onclick={linkEvidence} disabled={!evidenceSource}>{i18n.t('journal.link')}</button>
								</div>
								{#if hypothesis.state === 'validated'}
									<p class="ok mono">✓ {i18n.t('journal.validated')}</p>
								{:else if eligibility}
									{#if eligibility.eligible}
										<button class="primary validate" onclick={() => game.validateHypothesis(hypothesis.id)}>{i18n.t('journal.validate')}</button>
									{:else}
										<ul class="reasons">{#each eligibility.reasons as r}<li>{r}</li>{/each}</ul>
									{/if}
								{/if}
								<button class="nova-link" onclick={() => { open = false; game.novaOpen = true; }}>{i18n.t('journal.askNova')}</button>
							{:else}
								<div class="placeholder">
									<p class="mono muted">{i18n.t('journal.selectHypothesis')}</p>
								</div>
							{/if}
						</div>
					</div>
				{/if}
			{:else if tab === 'codex'}
				<div class="codex">
					{#each codexEntries as entry}
						<article class="codex-card">
							<div class="art"><OrganismArt kind={entry.kind} size={110} /></div>
							<div class="codex-body">
								<span class="mono code">{entry.code}</span>
								<h4>{entry.name}</h4>
								{#each entry.facts as fact}
									<div class="fact" class:locked={!fact.revealed}>
										<span class="f-label mono">{fact.label}</span>
										<span class="f-value">{fact.revealed ? fact.value : i18n.t('codex.unresolved')}</span>
									</div>
								{/each}
							</div>
						</article>
					{/each}
					<a class="full-link mono" href="/encyclopedia">{i18n.t('nav.codex')} ↗</a>
					{#if session.v2?.stations.length}
						<div class="stations">
							<div class="label">STATIONS AUTONOMES · {session.v2.stations.length}</div>
							{#each session.v2.stations as st (st.id)}
								<div class="station">
									<span class="mono st-id">{st.id} · {st.poiName}</span>
									<span class="mono st-meta">{st.readings.length} relevés · dernier cycle {st.lastTick}</span>
									{#if st.readings.length}
										{@const last = st.readings[st.readings.length - 1]}
										<span class="mono st-last">{last.measurements.map((m) => `${m.key} ${m.value}${m.unit}`).join(' · ')}</span>
									{/if}
								</div>
							{/each}
						</div>
					{/if}
				</div>
			{:else if tab === 'archive'}
				<div class="archive">
					<div class="archive-controls">
						<input placeholder={i18n.t('archive.search')} bind:value={archiveQuery} />
						<select bind:value={archiveKind} aria-label="type">
							{#each archiveKinds as k}<option value={k}>{k === 'ALL' ? i18n.t('archive.allTypes') : k}</option>{/each}
						</select>
						<span class="mono count">{filteredArchive.length} {i18n.t('archive.matching')}</span>
					</div>
					<p class="small muted note">{i18n.t('archive.note')}</p>
					<div class="archive-grid">
						<div class="archive-list scroll">
							{#each visibleArchive as r (r.id)}
								<button class="record" class:active={selectedRecord?.id === r.id} onclick={() => (selectedRecord = r)}>
									<span class="mono r-id">{r.id}</span>
									<span class="r-title">{r.station} · cycle {String(r.cycle).padStart(2, '0')} · {r.kind}</span>
									<span class="r-rel">{r.relation}</span>
								</button>
							{/each}
						</div>
						<div class="archive-detail">
							{#if selectedRecord}
								<div class="mono d-top"><span>{selectedRecord.id}</span><span>{selectedRecord.date}</span></div>
								<pre class="d-body scroll">{selectedRecord.body}</pre>
							{:else}
								<div class="placeholder"><p class="mono muted">{i18n.t('archive.select')}</p><p class="small muted">{i18n.t('archive.empty')}</p></div>
							{/if}
						</div>
					</div>
				</div>
			{:else if tab === 'workshop'}
				<InventionWorkshop />
			{:else}
				<div class="lab-switch">
					<button class:active={labMode === 'guided'} onclick={() => (labMode = 'guided')}>{i18n.t('lab.guided')}</button>
					<button class:active={labMode === 'free'} onclick={() => (labMode = 'free')}>{i18n.t('lab.free')}</button>
				</div>
				{#if labMode === 'free'}
					<ProtocolComposer />
				{:else}
				<div class="lab-grid">
					<div class="lab-left">
						<div class="label">{i18n.t('lab.title')}</div>
						{#each EXPERIMENT_DEFINITIONS as e}
							<button class="exp-item" class:active={e.id === selectedExperiment} onclick={() => (selectedExperiment = e.id)}>
								<span class="mono code">{e.code}</span>
								<span>{e.title}</span>
							</button>
						{/each}
						<div class="specimens mono">
							{#if session.specimens.length}
								{#each session.specimens as sp}<span class="chip" class:req={sp.kind === experimentDefinition.requiresSpecimen}>{sp.id} · {sp.kind}</span>{/each}
							{:else}
								<span class="small muted">{i18n.t('lab.noSpecimens')}</span>
							{/if}
						</div>
						{#if !hasRequiredSpecimen}
							<p class="need mono">{i18n.t('lab.requires')} {experimentDefinition.requiresSpecimen}</p>
						{/if}
					</div>
					<div class="lab-center">
						<h4>{experimentTitle(experimentDefinition.id, experimentDefinition.title, i18n.current)}</h4>
						<p class="sub">{experimentDescription(experimentDefinition.id, experimentDefinition.description, i18n.current)}</p>
						<div class="controls">
							<div class="label">{i18n.t('lab.parameters')}</div>
							{#each experimentDefinition.parameters as p}
								<label class="param">
									<span class="pname">{parameterLabel(experimentDefinition.id, p.key, p.label, i18n.current)}<span class="unit mono">{p.unit}</span></span>
									<input type="range" min={p.min} max={p.max} step={p.step} bind:value={params[p.key]} />
									<span class="pval mono">{Number(params[p.key]).toFixed(p.step < 1 ? 1 : 0)}</span>
								</label>
							{/each}
							{#if !validation.ok}<ul class="errors">{#each validation.errors as e}<li>{e}</li>{/each}</ul>{/if}
							<div class="run-row">
								<button class="primary" onclick={runExperiment} disabled={!validation.ok || !hasRequiredSpecimen || session.inventory.energy < 10}>
									{i18n.t('lab.run')} <span class="cost">−10 E</span>
								</button>
								<span class="mono energy">{i18n.t('lab.energy')} {session.inventory.energy}%</span>
							</div>
						</div>
						<div class="chart-block">
							<div class="label">{i18n.t('lab.measured')}</div>
							<MeasurementChart points={chartPoints} kind={experimentDefinition.code === 'E003' ? 'bar' : 'line'} xLabel="Hz" yLabel={chartKey} height={190} />
						</div>
						{#if latestRun}
							<div class="latest">
								<div class="mono amber">{latestRun.id}</div>
								<p>{latestRun.summary}</p>
								<div class="measures">
									{#each latestRun.measurements as m}
										<span class="mono">{measurementLabel(m.key, m.label, i18n.current)}: <b>{m.value}</b> {m.unit} <i>±{m.uncertainty}</i></span>
									{/each}
								</div>
							</div>
						{/if}
					</div>
					<div class="lab-right">
						<div class="label">{i18n.t('lab.history')} · {experimentRuns.length}</div>
						{#each [...experimentRuns].reverse().slice(0, 12) as r}
							<button class="run-item" onclick={() => (chartKey = experimentDefinition.code === 'E001' ? 'voltageV' : 'luminescenceLux')}>
								<span class="mono">{r.id}</span>
								<span class="mono dim">{r.parameters.frequencyHz} Hz</span>
							</button>
						{/each}
						{#if experimentRuns.length === 0}<p class="small muted">{i18n.t('lab.noRuns')}</p>{/if}
					</div>
				</div>
				{/if}
			{/if}
		</div>
	</section>
{/if}

<style>
	.scrim {
		position: fixed;
		inset: 0;
		background: rgba(5, 10, 13, 0.62);
		z-index: 45;
	}
	.datapad {
		position: fixed;
		top: 4vh;
		bottom: 4vh;
		left: 50%;
		transform: translateX(-50%);
		width: min(1180px, calc(100vw - 40px));
		z-index: 46;
		display: flex;
		flex-direction: column;
		background: rgba(9, 17, 22, 0.985);
		border: 1px solid var(--line-strong);
	}
	header {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 20px;
		padding: 16px 20px 0;
		border-bottom: 1px solid var(--line);
	}
	.title h2 {
		font-size: 30px;
		line-height: 1;
		margin: 3px 0 10px;
	}
	.tabs {
		display: flex;
		gap: 2px;
		flex: 1;
		justify-content: flex-end;
	}
	.tabs button,
	.sub-tabs button {
		border: 0;
		border-bottom: 1px solid transparent;
		padding: 9px 12px;
		font-size: 10px;
		color: rgba(213, 201, 169, 0.5);
	}
	.tabs button.active,
	.sub-tabs button.active {
		color: var(--parchment);
		border-bottom-color: var(--amber);
	}
	.close {
		border: 0;
		font-size: 22px;
		padding: 0 4px 8px;
	}
	.content {
		flex: 1;
		overflow-y: auto;
		padding: 20px;
	}
	.small {
		font-size: 12px;
	}
	/* mission */
	.mission {
		max-width: 760px;
		display: grid;
		gap: 18px;
	}
	.mission-head h3 {
		font-size: 30px;
		margin: 6px 0;
	}
	.progress {
		font-size: 10px;
		color: var(--mineral);
	}
	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
		border-top: 1px solid var(--line);
	}
	.steps li {
		display: grid;
		grid-template-columns: 44px 1fr 26px;
		gap: 10px;
		align-items: center;
		padding: 10px 4px;
		border-bottom: 1px solid var(--line);
		color: rgba(213, 201, 169, 0.5);
	}
	.steps li.current {
		color: var(--parchment);
		background: rgba(214, 139, 83, 0.05);
	}
	.steps li.done {
		color: rgba(213, 201, 169, 0.35);
		text-decoration: line-through;
		text-decoration-color: rgba(213, 201, 169, 0.25);
	}
	.step-index {
		font-size: 9px;
		color: rgba(213, 201, 169, 0.35);
	}
	.step-label {
		font-family: var(--font-display);
		font-size: 18px;
	}
	.step-state {
		color: var(--amber);
		text-align: right;
	}
	.complete {
		font-family: var(--font-display);
		font-style: italic;
		font-size: 19px;
		color: var(--amber);
	}
	.mission-actions {
		display: flex;
		gap: 10px;
	}
	/* journal */
	.sub-tabs {
		display: flex;
		gap: 4px;
		align-items: center;
		border-bottom: 1px solid var(--line);
		margin-bottom: 16px;
	}
	.full-link {
		margin-left: auto;
		font-size: 9px;
		letter-spacing: 0.12em;
		color: rgba(213, 201, 169, 0.45);
	}
	.timeline {
		display: grid;
		gap: 0;
		max-width: 860px;
	}
	.event {
		display: grid;
		gap: 3px;
		padding: 9px 6px;
		border-bottom: 1px solid rgba(213, 201, 169, 0.07);
	}
	.ev-id {
		font-size: 8px;
		letter-spacing: 0.14em;
		color: rgba(214, 139, 83, 0.7);
	}
	.ev-title {
		font-family: var(--font-display);
		font-size: 17px;
	}
	.ev-summary {
		font-size: 11.5px;
		color: rgba(213, 201, 169, 0.5);
	}
	.journal-grid {
		display: grid;
		grid-template-columns: 280px 1fr;
		gap: 18px;
		align-items: start;
	}
	.hypo-list {
		display: grid;
		gap: 6px;
	}
	.hypo-item {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 4px;
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		font-family: var(--font-body);
		padding: 9px 10px;
	}
	.hypo-item.active {
		border-color: var(--mineral);
	}
	.id {
		font-size: 8px;
		color: rgba(213, 201, 169, 0.45);
	}
	.state {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.1em;
		padding: 1px 5px;
		border: 1px solid var(--line);
		color: rgba(213, 201, 169, 0.5);
	}
	.state.supported {
		color: var(--mineral);
	}
	.state.invalidated {
		color: var(--amber);
	}
	.state.validated {
		color: var(--amber);
		background: rgba(214, 139, 83, 0.15);
		border-color: var(--amber);
	}
	.hypo-statement {
		grid-column: 1 / -1;
		font-family: var(--font-display);
		font-size: 16px;
		line-height: 1.3;
	}
	.foot {
		grid-column: 1 / -1;
		font-size: 8px;
		color: rgba(213, 201, 169, 0.3);
	}
	.new-hypo {
		display: grid;
		gap: 7px;
		border: 1px solid var(--line);
		padding: 12px;
		margin-top: 8px;
	}
	.hypo-detail {
		border: 1px solid var(--line);
		padding: 16px;
		display: grid;
		gap: 10px;
	}
	.detail-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	h4 {
		font-size: 25px;
		line-height: 1.15;
		margin: 0;
	}
	.statement {
		font-family: var(--font-display);
		font-style: italic;
		font-size: 17px;
		color: rgba(213, 201, 169, 0.75);
		margin: 0;
	}
	.ev-row {
		display: flex;
		justify-content: space-between;
		font-size: 9px;
		padding: 4px 6px;
		border: 1px solid var(--line);
	}
	.ev-row .supports {
		color: var(--mineral);
	}
	.ev-row .contradicts {
		color: var(--amber);
	}
	.link-row {
		display: flex;
		gap: 6px;
	}
	.link-row select {
		flex: 1;
		font-size: 10px;
		padding: 5px 7px;
	}
	.link-row select:nth-child(2) {
		flex: 0 0 110px;
	}
	.link-row button {
		font-size: 9px;
		padding: 5px 9px;
	}
	.ok {
		font-size: 9px;
		letter-spacing: 0.1em;
		color: var(--mineral);
		margin: 0;
	}
	.validate {
		justify-self: start;
		font-size: 10px;
	}
	.reasons {
		margin: 0;
		padding-left: 16px;
		font-size: 11px;
		color: rgba(213, 201, 169, 0.55);
		display: grid;
		gap: 3px;
	}
	.nova-link {
		justify-self: start;
		font-size: 9px;
		padding: 5px 9px;
		color: var(--amber);
		border-color: rgba(214, 139, 83, 0.5);
	}
	.placeholder {
		padding: 30px;
		display: grid;
		gap: 8px;
		justify-items: center;
		text-align: center;
	}
	/* codex */
	.stations {
		grid-column: 1 / -1;
		display: grid;
		gap: 5px;
		border-top: 1px solid var(--line);
		padding-top: 12px;
	}
	.station {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		align-items: baseline;
		border: 1px solid var(--line);
		padding: 7px 10px;
	}
	.st-id {
		font-size: 9px;
		color: var(--amber);
	}
	.st-meta,
	.st-last {
		font-size: 8.5px;
		color: rgba(213, 201, 169, 0.45);
	}
	.st-last {
		color: rgba(119, 169, 154, 0.6);
	}
	.codex {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
		gap: 14px;
	}
	.codex-card {
		display: grid;
		grid-template-columns: 110px 1fr;
		gap: 12px;
		border: 1px solid var(--line);
		padding: 12px;
	}
	.art {
		display: grid;
		place-items: center;
		border-right: 1px solid var(--line);
	}
	.codex-body h4 {
		font-size: 24px;
		margin: 1px 0 8px;
	}
	.code {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.16em;
		color: var(--amber);
	}
	.fact {
		display: grid;
		gap: 1px;
		margin-bottom: 6px;
	}
	.f-label {
		font-size: 8px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: rgba(213, 201, 169, 0.4);
	}
	.f-value {
		font-size: 11.5px;
		color: rgba(213, 201, 169, 0.75);
		line-height: 1.4;
	}
	.fact.locked .f-value {
		color: rgba(213, 201, 169, 0.24);
		font-family: var(--font-mono);
		font-size: 9px;
	}
	.full-link.block {
		grid-column: 1 / -1;
	}
	/* archive */
	.archive {
		display: grid;
		gap: 10px;
	}
	.archive-controls {
		display: grid;
		grid-template-columns: 1fr 200px auto;
		gap: 8px;
		align-items: center;
	}
	.count {
		font-size: 9px;
		color: rgba(213, 201, 169, 0.4);
	}
	.note {
		margin: 0;
	}
	.archive-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
		gap: 14px;
		min-height: 0;
	}
	.archive-list {
		max-height: 46vh;
		display: grid;
		gap: 2px;
	}
	.record {
		display: grid;
		gap: 2px;
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		font-family: var(--font-body);
		padding: 7px 9px;
		border-color: transparent;
		border-bottom: 1px solid var(--line);
	}
	.record.active {
		border-color: var(--line-strong);
		background: rgba(119, 169, 154, 0.06);
	}
	.r-id {
		font-size: 8px;
		color: var(--amber);
	}
	.r-title {
		font-family: var(--font-display);
		font-size: 15px;
	}
	.r-rel {
		font-size: 10px;
		color: rgba(213, 201, 169, 0.4);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.archive-detail {
		border: 1px solid var(--line);
		padding: 12px;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	.d-top {
		display: flex;
		justify-content: space-between;
		font-size: 8px;
		color: var(--mineral);
		border-bottom: 1px solid var(--line);
		padding-bottom: 6px;
		margin-bottom: 8px;
	}
	.d-body {
		font-family: var(--font-mono);
		font-size: 10.5px;
		line-height: 1.55;
		color: rgba(213, 201, 169, 0.7);
		white-space: pre-wrap;
		max-height: 48vh;
		overflow-y: auto;
		margin: 0;
	}
	/* lab */
	.lab-switch {
		display: flex;
		gap: 4px;
		margin-bottom: 14px;
		border-bottom: 1px solid var(--line);
	}
	.lab-switch button {
		border: 0;
		border-bottom: 1px solid transparent;
		font-size: 10px;
		padding: 8px 12px;
		color: rgba(213, 201, 169, 0.5);
	}
	.lab-switch button.active {
		color: var(--parchment);
		border-bottom-color: var(--amber);
	}
	.lab-grid {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr) 200px;
		gap: 18px;
		align-items: start;
	}
	.exp-item {
		display: grid;
		grid-template-columns: 40px 1fr;
		gap: 6px;
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		font-family: var(--font-body);
		font-size: 12px;
		padding: 8px 9px;
		border: 0;
		border-bottom: 1px solid var(--line);
	}
	.exp-item.active {
		background: rgba(119, 169, 154, 0.08);
	}
	.specimens {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin-top: 10px;
	}
	.chip {
		font-size: 8px;
		padding: 2px 5px;
		border: 1px solid var(--line);
		color: rgba(213, 201, 169, 0.55);
	}
	.chip.req {
		color: var(--amber);
		border-color: rgba(214, 139, 83, 0.5);
	}
	.need {
		font-size: 8px;
		color: var(--amber);
		letter-spacing: 0.1em;
		margin: 8px 0 0;
	}
	.lab-center {
		display: grid;
		gap: 12px;
	}
	.sub {
		font-size: 12px;
		color: rgba(213, 201, 169, 0.55);
		margin: 0;
	}
	.controls {
		border: 1px solid var(--line);
		padding: 12px;
		display: grid;
		gap: 10px;
	}
	.param {
		display: grid;
		grid-template-columns: 150px 1fr 44px;
		gap: 10px;
		align-items: center;
	}
	.pname {
		font-size: 11px;
		color: rgba(213, 201, 169, 0.7);
		display: flex;
		justify-content: space-between;
		gap: 6px;
	}
	.unit {
		font-size: 8px;
		color: rgba(213, 201, 169, 0.4);
	}
	input[type='range'] {
		accent-color: #77a99a;
		border: 0;
		background: transparent;
		padding: 0;
	}
	.pval {
		font-size: 10px;
		text-align: right;
	}
	.errors {
		margin: 0;
		padding-left: 16px;
		color: var(--amber);
		font-size: 10px;
	}
	.run-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		border-top: 1px solid var(--line);
		padding-top: 10px;
	}
	.cost,
	.energy {
		font-size: 8px;
		color: rgba(213, 201, 169, 0.4);
		margin-left: 6px;
	}
	.chart-block {
		display: grid;
		gap: 6px;
	}
	.latest {
		display: grid;
		gap: 6px;
		border-top: 1px solid var(--line);
		padding-top: 10px;
	}
	.latest p {
		margin: 0;
		font-family: var(--font-display);
		font-size: 16px;
		line-height: 1.4;
	}
	.measures {
		display: flex;
		flex-wrap: wrap;
		gap: 3px 12px;
		font-size: 8.5px;
		color: rgba(213, 201, 169, 0.45);
	}
	.measures b {
		color: var(--parchment);
		font-weight: 500;
	}
	.measures i {
		font-style: normal;
		color: rgba(119, 169, 154, 0.5);
	}
	.lab-right {
		display: grid;
		gap: 3px;
		align-content: start;
	}
	.run-item {
		display: flex;
		justify-content: space-between;
		font-size: 8px;
		text-transform: none;
		letter-spacing: 0;
		padding: 5px 7px;
		border-color: transparent;
		border-bottom: 1px solid var(--line);
	}
	.dim {
		color: rgba(213, 201, 169, 0.35);
	}
	@media (max-width: 900px) {
		.datapad {
			top: 0;
			bottom: 0;
			width: 100vw;
		}
		header {
			flex-direction: column;
			align-items: flex-start;
			gap: 6px;
		}
		.tabs {
			justify-content: flex-start;
			flex-wrap: wrap;
		}
		.close {
			position: absolute;
			top: 10px;
			right: 12px;
		}
		.journal-grid,
		.archive-grid,
		.lab-grid {
			grid-template-columns: 1fr;
		}
		.archive-controls {
			grid-template-columns: 1fr;
		}
		.param {
			grid-template-columns: 1fr;
			gap: 3px;
		}
		.content {
			padding: 14px;
		}
	}
</style>
