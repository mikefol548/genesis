<script lang="ts">
	import { onMount } from 'svelte';
	import { game } from '$lib/game/store.svelte';
	import { checkValidationEligibility } from '$lib/knowledge/hypotheses';
	import NovaPanel from '$lib/components/NovaPanel.svelte';
	import type { Hypothesis } from '$lib/domain/types';

	onMount(() => game.init());

	const session = $derived(game.session);
	let tab = $state<'timeline' | 'hypotheses' | 'experiments' | 'discoveries'>('timeline');
	let question = $state('');
	let statement = $state('');
	let openHypothesis = $state<string | null>(null);
	let evidenceSource = $state('');
	let evidenceStance = $state<'supports' | 'contradicts'>('supports');
	let novaHypothesis = $state<Hypothesis | null>(null);

	const events = $derived(session ? [...session.dossier].reverse() : []);
	const hypothesis = $derived(session?.hypotheses.find((h) => h.id === openHypothesis) ?? null);
	const eligibility = $derived(hypothesis && session ? checkValidationEligibility(hypothesis, session) : null);

	const evidenceOptions = $derived(
		session
			? [
					...session.observations.map((o) => ({ id: o.id, label: `${o.id} · observation · ${o.instrument} at ${o.locationName}`, kind: 'observation' as const })),
					...session.runs.map((r) => ({ id: r.id, label: `${r.id} · experiment · ${r.summary.slice(0, 70)}…`, kind: 'experiment' as const }))
				]
			: []
	);

	function create(): void {
		if (question.trim().length < 4 || statement.trim().length < 8) {
			game.notify('A question and a hypothesis statement are required.', 'error');
			return;
		}
		const id = game.createHypothesis(question.trim(), statement.trim());
		question = '';
		statement = '';
		tab = 'hypotheses';
		if (id) openHypothesis = id;
	}

	function link(): void {
		const option = evidenceOptions.find((o) => o.id === evidenceSource);
		if (!option || !openHypothesis) return;
		game.linkEvidence(openHypothesis, option.id, option.kind, evidenceStance);
		evidenceSource = '';
	}

	function askNova(h: Hypothesis): void {
		novaHypothesis = h;
		game.novaOpen = true;
	}

	const stateLabel: Record<string, string> = {
		open: 'OPEN',
		supported: 'SUPPORTED',
		invalidated: 'INVALIDATED',
		validated: 'VALIDATED'
	};
</script>

<svelte:head><title>Field Journal · Genesis</title></svelte:head>

<div class="shell">
	<header class="bar">
		<div>
			<a href="/expedition" class="back mono">← EXPEDITION</a>
			<h1>Field Journal</h1>
		</div>
		<div class="mono right">{session?.meta.id ?? 'NO EXPEDITION'}</div>
	</header>

	{#if !session}
		<p class="muted pad">No active expedition. <a href="/">Start one.</a></p>
	{:else}
		<nav class="tabs">
			{#each [['timeline', 'Timeline'], ['hypotheses', 'Hypotheses'], ['experiments', 'Experiments'], ['discoveries', 'Discoveries']] as [key, label]}
				<button class:active={tab === key} onclick={() => (tab = key as typeof tab)}>{label}</button>
			{/each}
		</nav>

		{#if tab === 'timeline'}
			<div class="timeline">
				{#each events as e}
					<div class="event">
						<div class="event-rail"><span class="node" class:amber={e.kind === 'discovery' || e.kind === 'unlock'}></span></div>
						<div class="event-body">
							<div class="event-meta mono">
								<span>{e.id}</span>
								<span>{e.kind.toUpperCase()}</span>
								<span>{new Date(e.recordedAt).toLocaleString()}</span>
							</div>
							<div class="event-title">{e.title}</div>
							<div class="event-summary">{e.summary}</div>
							<div class="event-source mono">SOURCE {e.sourceId}</div>
						</div>
					</div>
				{/each}
				{#if events.length === 0}<p class="muted">The journal is empty. Explore the Shallows to record the first observation.</p>{/if}
			</div>
		{:else if tab === 'hypotheses'}
			<div class="two-col">
				<div class="list">
					{#each session.hypotheses as h}
						<button class="hypo-item" class:active={openHypothesis === h.id} onclick={() => (openHypothesis = h.id)}>
							<div class="hypo-top">
								<span class="mono id">{h.id}</span>
								<span class="state {h.state}">{stateLabel[h.state]}</span>
							</div>
							<div class="hypo-statement">{h.statement}</div>
							<div class="hypo-foot mono">{h.evidence.length} EVIDENCE</div>
						</button>
					{/each}
					{#if session.hypotheses.length === 0}
						<p class="small muted">No hypotheses yet. Formulate one below.</p>
					{/if}

					<div class="panel new-hypo">
						<div class="label">NEW RESEARCH QUESTION</div>
						<input placeholder="Question you are trying to answer…" bind:value={question} />
						<textarea rows="3" placeholder="Your hypothesis, in your own words…" bind:value={statement}></textarea>
						<button class="primary" onclick={create}>Record hypothesis</button>
					</div>
				</div>

				<div class="detail">
					{#if hypothesis}
						<div class="panel detail-card">
							<div class="detail-head">
								<div>
									<span class="mono amber">{hypothesis.id}</span>
									<span class="state {hypothesis.state}">{stateLabel[hypothesis.state]}</span>
								</div>
								<button class="nova-link" onclick={() => askNova(hypothesis)}>ASK NOVA TO CRITIQUE</button>
							</div>
							<h3>{hypothesis.question}</h3>
							<p class="statement">{hypothesis.statement}</p>

							<div class="label">EVIDENCE · {hypothesis.evidence.length}</div>
							<div class="evidence">
								{#each hypothesis.evidence as ev}
									<div class="ev-row">
										<span class="mono ev-id">{ev.sourceId}</span>
										<span class="stance {ev.stance}">{ev.stance === 'supports' ? 'SUPPORTS' : 'CONTRADICTS'}</span>
									</div>
								{/each}
								{#if hypothesis.evidence.length === 0}<span class="small muted">No evidence linked yet.</span>{/if}
							</div>

							<div class="link-row">
								<select bind:value={evidenceSource} aria-label="Evidence source">
									<option value="">Select observation or experiment…</option>
									{#each evidenceOptions as o}<option value={o.id}>{o.label}</option>{/each}
								</select>
								<select bind:value={evidenceStance} aria-label="Stance">
									<option value="supports">Supports</option>
									<option value="contradicts">Contradicts</option>
								</select>
								<button onclick={link} disabled={!evidenceSource}>Link</button>
							</div>

							<div class="validate">
								<div class="label">DISCOVERY VALIDATION</div>
								{#if hypothesis.state === 'validated'}
									<p class="ok mono">✓ DISCOVERY VALIDATED · RESONANCE SCANNER UNLOCKED</p>
								{:else if eligibility}
									{#if eligibility.eligible}
										<p class="ok mono">✓ EVIDENCE PREDICATE SATISFIED</p>
										<button class="primary" onclick={() => game.validateHypothesis(hypothesis.id)}>Validate discovery</button>
									{:else}
										<ul class="reasons">
											{#each eligibility.reasons as r}<li>{r}</li>{/each}
										</ul>
									{/if}
								{/if}
								<p class="disclaimer">Validation is decided by the deterministic knowledge engine from linked evidence. NOVA's text alone can never validate a discovery.</p>
							</div>

							<div class="history">
								<div class="label">STATE HISTORY</div>
								{#each hypothesis.stateHistory as s}
									<div class="history-row mono"><span>{s.state.toUpperCase()}</span><span>{s.reason}</span></div>
								{/each}
							</div>
						</div>
					{:else}
						<div class="placeholder panel">
							<p class="mono muted">SELECT A HYPOTHESIS</p>
							<p class="small muted">Formulate a question, link observations and experiments, then validate a discovery.</p>
						</div>
					{/if}
				</div>
			</div>
		{:else if tab === 'experiments'}
			<div class="exp-history">
				{#each [...session.runs].reverse() as r}
					<div class="panel run">
						<div class="run-top">
							<span class="mono amber">{r.id}</span>
							<span class="mono muted small">{new Date(r.timestamp).toLocaleString()}</span>
						</div>
						<p>{r.summary}</p>
						<div class="run-measures mono">
							{#each r.measurements as m}
								<span>{m.label} <b>{m.value}</b> {m.unit}</span>
							{/each}
						</div>
					</div>
				{/each}
				{#if session.runs.length === 0}<p class="muted">No experiments yet. Visit the <a href="/lab">laboratory</a>.</p>{/if}
			</div>
		{:else}
			<div class="discoveries">
				{#each session.discoveries as d}
					<div class="panel discovery">
						<div class="label">DISCOVERY · {d.id} · VALIDATED {new Date(d.validatedAt).toLocaleDateString()}</div>
						<h3>{d.title}</h3>
						<p>{d.mechanism}</p>
						<div class="mono small muted">EVIDENCE {d.evidenceIds.join(' · ')}</div>
					</div>
				{/each}
				{#each session.unlocks as u}
					<div class="panel unlock">
						<div class="label">TECHNOLOGY UNLOCKED</div>
						<h3>Resonance Scanner</h3>
						<p>The field kit now resolves resonance signals that ordinary instruments cannot. New points of interest appear in the Shallows and on the regional map.</p>
					</div>
				{/each}
				{#if session.discoveries.length === 0}
					<p class="muted">No validated discoveries yet. Hypotheses must be supported by experimental evidence before the knowledge engine can validate them.</p>
				{/if}
			</div>
		{/if}
	{/if}
</div>

<NovaPanel bind:open={game.novaOpen} hypothesis={novaHypothesis} />

<style>
	.shell {
		min-height: 100svh;
		padding: 26px 34px 60px;
		max-width: 1400px;
		margin: 0 auto;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		margin-bottom: 20px;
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
	.tabs {
		display: flex;
		gap: 2px;
		border-bottom: 1px solid var(--line);
		margin-bottom: 24px;
	}
	.tabs button {
		border: 0;
		border-bottom: 1px solid transparent;
		padding: 9px 16px;
		color: rgba(213, 201, 169, 0.5);
		font-size: 10px;
	}
	.tabs button.active {
		color: var(--parchment);
		border-bottom-color: var(--amber);
	}
	.timeline {
		display: grid;
		gap: 0;
		max-width: 900px;
	}
	.event {
		display: grid;
		grid-template-columns: 40px 1fr;
		gap: 10px;
	}
	.event-rail {
		display: flex;
		justify-content: center;
		position: relative;
	}
	.event-rail::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1px;
		background: var(--line);
	}
	.node {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--mineral);
		margin-top: 8px;
		position: relative;
	}
	.node.amber {
		background: var(--amber);
	}
	.event-body {
		padding: 4px 0 20px;
		border-bottom: 1px solid rgba(213, 201, 169, 0.06);
	}
	.event-meta {
		display: flex;
		gap: 16px;
		font-size: 8px;
		letter-spacing: 0.14em;
		color: rgba(213, 201, 169, 0.35);
	}
	.event-title {
		font-family: var(--font-display);
		font-size: 19px;
		margin: 4px 0 2px;
		color: var(--parchment);
	}
	.event-summary {
		font-size: 12.5px;
		color: rgba(213, 201, 169, 0.6);
		line-height: 1.55;
	}
	.event-source {
		font-size: 8px;
		letter-spacing: 0.12em;
		color: rgba(119, 169, 154, 0.45);
		margin-top: 5px;
	}
	.two-col {
		display: grid;
		grid-template-columns: 320px minmax(0, 1fr);
		gap: 24px;
		align-items: start;
	}
	.list {
		display: grid;
		gap: 8px;
	}
	.hypo-item {
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		display: grid;
		gap: 6px;
		padding: 12px;
		font-family: var(--font-body);
	}
	.hypo-item.active {
		border-color: var(--mineral);
		background: rgba(119, 169, 154, 0.06);
	}
	.hypo-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.id {
		font-size: 9px;
		color: rgba(213, 201, 169, 0.5);
		letter-spacing: 0.1em;
	}
	.hypo-statement {
		font-family: var(--font-display);
		font-size: 16px;
		line-height: 1.35;
		color: var(--parchment);
	}
	.hypo-foot {
		font-size: 8px;
		letter-spacing: 0.14em;
		color: rgba(213, 201, 169, 0.35);
	}
	.state {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.14em;
		padding: 2px 6px;
		border: 1px solid var(--line);
		color: rgba(213, 201, 169, 0.5);
	}
	.state.supported {
		color: var(--mineral);
		border-color: rgba(119, 169, 154, 0.5);
	}
	.state.invalidated {
		color: var(--amber);
		border-color: rgba(214, 139, 83, 0.5);
	}
	.state.validated {
		color: #d5c9a9;
		background: rgba(214, 139, 83, 0.16);
		border-color: var(--amber);
	}
	.new-hypo {
		padding: 14px;
		display: grid;
		gap: 8px;
		margin-top: 8px;
	}
	.new-hypo textarea {
		resize: vertical;
	}
	.detail-card {
		padding: 20px;
		display: grid;
		gap: 14px;
	}
	.detail-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
	}
	.detail-head > div {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.nova-link {
		font-size: 9px;
		padding: 6px 9px;
		color: var(--amber);
		border-color: rgba(214, 139, 83, 0.5);
	}
	h3 {
		font-size: 25px;
		line-height: 1.2;
		margin: 0;
	}
	.statement {
		font-family: var(--font-display);
		font-style: italic;
		font-size: 18px;
		color: rgba(213, 201, 169, 0.8);
		margin: 0;
		line-height: 1.5;
	}
	.evidence {
		display: grid;
		gap: 4px;
	}
	.ev-row {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font-size: 10px;
		padding: 6px 8px;
		border: 1px solid var(--line);
	}
	.ev-id {
		color: rgba(213, 201, 169, 0.7);
	}
	.stance {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.12em;
	}
	.stance.supports {
		color: var(--mineral);
	}
	.stance.contradicts {
		color: var(--amber);
	}
	.link-row {
		display: flex;
		gap: 8px;
	}
	.link-row select {
		flex: 1;
		font-size: 10px;
	}
	.link-row select:nth-child(2) {
		flex: 0 0 110px;
	}
	.validate {
		display: grid;
		gap: 8px;
		border-top: 1px solid var(--line);
		padding-top: 12px;
	}
	.ok {
		color: var(--mineral);
		font-size: 10px;
		letter-spacing: 0.1em;
		margin: 0;
	}
	.reasons {
		margin: 0;
		padding-left: 18px;
		font-size: 11.5px;
		color: rgba(213, 201, 169, 0.6);
		display: grid;
		gap: 4px;
	}
	.disclaimer {
		font-size: 10px;
		color: rgba(213, 201, 169, 0.35);
		margin: 0;
		line-height: 1.5;
	}
	.history {
		border-top: 1px solid var(--line);
		padding-top: 10px;
		display: grid;
		gap: 5px;
	}
	.history-row {
		display: grid;
		grid-template-columns: 90px 1fr;
		gap: 10px;
		font-size: 9px;
		color: rgba(213, 201, 169, 0.45);
	}
	.history-row span:first-child {
		color: var(--mineral);
	}
	.placeholder {
		padding: 40px;
		display: grid;
		gap: 10px;
		justify-items: center;
		text-align: center;
	}
	.exp-history {
		display: grid;
		gap: 10px;
		max-width: 860px;
	}
	.run {
		padding: 14px;
		display: grid;
		gap: 8px;
	}
	.run-top {
		display: flex;
		justify-content: space-between;
	}
	.run p {
		margin: 0;
		font-size: 12.5px;
		color: rgba(213, 201, 169, 0.65);
	}
	.run-measures {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		font-size: 9px;
		color: rgba(213, 201, 169, 0.4);
	}
	.run-measures b {
		color: var(--parchment);
		font-weight: 500;
	}
	.discoveries {
		display: grid;
		gap: 14px;
		max-width: 860px;
	}
	.discovery,
	.unlock {
		padding: 20px;
	}
	.discovery h3,
	.unlock h3 {
		font-size: 28px;
		margin: 6px 0;
	}
	.unlock {
		border-color: rgba(214, 139, 83, 0.45);
	}
	.discovery p,
	.unlock p {
		color: rgba(213, 201, 169, 0.65);
		font-size: 13px;
		line-height: 1.6;
	}
	.pad {
		padding: 40px 0;
	}
	@media (max-width: 900px) {
		.shell {
			padding: 18px 16px 40px;
		}
		.two-col {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 720px) {
		.right {
			display: none;
		}
	}
</style>
