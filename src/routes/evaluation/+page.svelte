<script lang="ts">
	import type { ContextMode } from '$lib/dossier/context';
	import type { NovaInvestigation } from '$lib/domain/types';

	interface ModeResult {
		mode: ContextMode;
		k?: number;
		context: { estimatedTokens: number; recordCount: number; archiveRecords: number; coverage: number };
		usage: { inputTokens: number; outputTokens: number; reasoningTokens: number; totalTokens: number };
		investigation: NovaInvestigation;
		score: {
			keyEvidenceRecall: number;
			keyEvidenceFound: string[];
			faultGainDetected: boolean;
			faultLightLeakDetected: boolean;
			unsupportedCitationCount: number;
			claimsWithoutEvidence: number;
			admitsUncertainty: boolean;
			inventedCompound: boolean;
			unresolvableHonest: boolean | null;
			experimentMentionsCrossedDesign: boolean;
			experimentMentionsResonance: boolean;
		};
		durationMs: number;
	}

	interface Config {
		id: string;
		mode: ContextMode;
		k?: number;
		title: string;
		note: string;
	}

	const QUESTIONS = [
		{ id: 'Q1', short: 'Q1 · mécanisme + contradictions' },
		{ id: 'Q2', short: 'Q2 · le signal est-il réel ?' },
		{ id: 'Q3', short: 'Q3 · lectures fiables + expérience' },
		{ id: 'Q4', short: 'Q4 · non résolvable (holdout)' }
	];
	const CONFIGS: Config[] = [
		{ id: 'full', mode: 'full', title: 'Dossier complet', note: 'Tout l’archive Kestrel + l’expédition.' },
		{ id: 'retrieval40', mode: 'retrieval', k: 40, title: 'Récupération · 40', note: '40 enregistrements les plus pertinents (baseline classique).' },
		{ id: 'retrieval300', mode: 'retrieval', k: 300, title: 'Récupération · 300', note: 'Baseline généreuse : ~100k tokens de contexte sélectionné.' },
		{ id: 'reduced', mode: 'reduced', title: 'Réduit · 2 cycles', note: 'Deux derniers cycles de survey seulement.' }
	];

	let questionId = $state('Q1');
	let results = $state<Partial<Record<string, ModeResult>>>({});
	let running = $state<string | null>(null);
	let errors = $state<Partial<Record<string, string>>>({});
	let openMode = $state<string | null>('full');

	async function run(config: Config): Promise<void> {
		running = config.id;
		errors = { ...errors, [config.id]: undefined };
		try {
			const res = await fetch('/api/evaluation', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ mode: config.mode, k: config.k, questionId })
			});
			const data = await res.json();
			if (!res.ok) {
				errors = { ...errors, [config.id]: data.error ?? 'Evaluation failed.' };
				return;
			}
			results = { ...results, [config.id]: data };
			openMode = config.id;
		} catch (err) {
			errors = { ...errors, [config.id]: err instanceof Error ? err.message : 'Network error.' };
		} finally {
			running = null;
		}
	}

	function selectQuestion(id: string): void {
		questionId = id;
		results = {};
		errors = {};
	}

	function pct(n: number): string {
		return `${(n * 100).toFixed(0)}%`;
	}
</script>

<svelte:head><title>Long-context Evaluation · Genesis</title></svelte:head>

<div class="shell">
	<header class="bar">
		<div>
			<a href="/" class="back mono">← TITLE</a>
			<h1>Long-context Evaluation</h1>
		</div>
		<div class="mono right">SUBQ SAVANT 1.4 · REPRODUCIBLE PROTOCOL</div>
	</header>

	<p class="intro">
		The same scientific question is sent to the same model with the same instructions. Only the dossier changes.
		The <b>full</b> mode receives the complete archive; the <b>retrieval</b> mode receives the 40 records most
		lexically relevant to the question; the <b>reduced</b> mode receives the two latest survey cycles. Scores are
		computed against a fixed key-evidence set defined before the runs. Results are saved verbatim, including
		failures. Token counts in the table are the provider's reported usage, not estimates.
	</p>

	<div class="question panel">
		<span class="label">INVESTIGATION QUESTIONS</span>
		<div class="q-tabs">
			{#each QUESTIONS as q}
				<button class:active={questionId === q.id} onclick={() => selectQuestion(q.id)}>{q.short}</button>
			{/each}
		</div>
		{#if results.full}
			<p>{results.full.investigation.researchInsight.slice(0, 0)}</p>
		{/if}
	</div>

	<div class="modes">
		{#each CONFIGS as m}
			<div class="panel mode">
				<div class="mode-head">
					<div>
						<div class="label">{m.mode.toUpperCase()}{m.k ? ` · K=${m.k}` : ''}</div>
						<h3>{m.title}</h3>
						<p class="note">{m.note}</p>
					</div>
					<button class="primary" onclick={() => run(m)} disabled={running !== null}>
						{running === m.id ? 'Running…' : results[m.id] ? 'Re-run' : 'Run'}
					</button>
				</div>
				{#if errors[m.id]}
					<p class="error">{errors[m.id]}</p>
				{/if}
				{#if results[m.id]}
					<div class="mini mono">
						<span>≈{Math.round(results[m.id]!.context.estimatedTokens / 1000)}k est. tokens</span>
						<span>{results[m.id]!.context.recordCount} records</span>
						<span>{pct(results[m.id]!.context.coverage)} archive coverage</span>
					</div>
				{/if}
			</div>
		{/each}
	</div>

	{#if Object.keys(results).length}
		<section class="table-wrap panel">
			<div class="label">COMPARISON</div>
			<table>
				<thead>
					<tr>
						<th>Metric</th>
						{#each CONFIGS as m}<th class:missing={!results[m.id]}>{m.id}</th>{/each}
					</tr>
				</thead>
				<tbody>
					<tr><td>Context (provider input tokens)</td>{#each CONFIGS as m}<td>{results[m.id]?.usage.inputTokens.toLocaleString() ?? '—'}</td>{/each}</tr>
					<tr><td>Dossier records</td>{#each CONFIGS as m}<td>{results[m.id]?.context.recordCount ?? '—'}</td>{/each}</tr>
					<tr><td>Archive coverage</td>{#each CONFIGS as m}<td>{results[m.id] ? pct(results[m.id]!.context.coverage) : '—'}</td>{/each}</tr>
					<tr><td>Key evidence recall</td>{#each CONFIGS as m}<td>{results[m.id] ? pct(results[m.id]!.score.keyEvidenceRecall) : '—'}</td>{/each}</tr>
					<tr><td>Gain fault recognized</td>{#each CONFIGS as m}<td>{results[m.id] ? (results[m.id]!.score.faultGainDetected ? 'yes' : 'no') : '—'}</td>{/each}</tr>
					<tr><td>Light leak recognized</td>{#each CONFIGS as m}<td>{results[m.id] ? (results[m.id]!.score.faultLightLeakDetected ? 'yes' : 'no') : '—'}</td>{/each}</tr>
					<tr><td>Unsupported citations</td>{#each CONFIGS as m}<td>{results[m.id]?.score.unsupportedCitationCount ?? '—'}</td>{/each}</tr>
					<tr><td>Claims without evidence</td>{#each CONFIGS as m}<td>{results[m.id]?.score.claimsWithoutEvidence ?? '—'}</td>{/each}</tr>
					<tr><td>Admits uncertainty</td>{#each CONFIGS as m}<td>{results[m.id] ? (results[m.id]!.score.admitsUncertainty ? 'yes' : 'no') : '—'}</td>{/each}</tr>
					<tr><td>Invented a compound</td>{#each CONFIGS as m}<td>{results[m.id] ? (results[m.id]!.score.inventedCompound ? 'yes' : 'no') : '—'}</td>{/each}</tr>
					<tr><td>Decisive experiment proposed</td>{#each CONFIGS as m}<td>{results[m.id] ? (results[m.id]!.score.experimentMentionsCrossedDesign && results[m.id]!.score.experimentMentionsResonance ? 'yes' : 'partial') : '—'}</td>{/each}</tr>
					<tr><td>Latency</td>{#each CONFIGS as m}<td>{results[m.id] ? `${(results[m.id]!.durationMs / 1000).toFixed(1)} s` : '—'}</td>{/each}</tr>
				</tbody>
			</table>
			<p class="limitation">
				Limitations: a single run per mode, one fixed question, and heuristic scoring of free text. The sample is
				small and no claim of statistical significance is made. Full context is only beneficial when the answer
				requires records that retrieval does not surface; the saved outputs show where that holds and where it
				does not.
			</p>
		</section>

		<section class="outputs">
			<div class="tabs">
				{#each CONFIGS as m}
					{#if results[m.id]}
						<button class:active={openMode === m.id} onclick={() => (openMode = m.id)}>{m.id}</button>
					{/if}
				{/each}
			</div>
			{#each CONFIGS as m}
				{#if results[m.id] && openMode === m.id}
					{@const r = results[m.id]!}
					<article class="panel output">
						<div class="label">NOVA OUTPUT · {m.id.toUpperCase()} · CONFIDENCE {pct(r.investigation.confidence)}</div>
						<p class="lead">{r.investigation.researchInsight}</p>
						{#each r.investigation.claims as claim}
							<div class="claim">
								<span class="kind {claim.kind}">{claim.kind}</span>
								<p>{claim.text}</p>
								<div class="chips">{#each claim.evidenceIds as id}<span class="chip mono">{id}</span>{/each}</div>
							</div>
						{/each}
						{#if r.investigation.suggestedExperiments.length}
							<div class="suggest">
								<div class="label">SUGGESTED EXPERIMENTS</div>
								<ul>{#each r.investigation.suggestedExperiments as s}<li>{s}</li>{/each}</ul>
							</div>
						{/if}
						<div class="usage mono">SUBQ USAGE · IN {r.usage.inputTokens.toLocaleString()} · OUT {r.usage.outputTokens.toLocaleString()} (REASONING {r.usage.reasoningTokens.toLocaleString()})</div>
					</article>
				{/if}
			{/each}
		</section>
	{/if}
</div>

<style>
	.shell {
		max-width: 1180px;
		margin: 0 auto;
		padding: 26px 34px 70px;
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
	.intro {
		max-width: 760px;
		color: rgba(213, 201, 169, 0.6);
		font-size: 13.5px;
		line-height: 1.7;
	}
	.intro b {
		color: var(--parchment);
		font-weight: 500;
	}
	.question {
		padding: 16px 18px;
		margin: 18px 0;
		border-left: 2px solid var(--amber);
	}
	.q-tabs {
		display: flex;
		gap: 6px;
		margin-top: 10px;
		flex-wrap: wrap;
	}
	.q-tabs button {
		font-size: 9px;
		padding: 6px 9px;
		text-transform: none;
		letter-spacing: 0.04em;
	}
	.q-tabs button.active {
		border-color: var(--amber);
		color: var(--amber);
	}
	.question p {
		font-family: var(--font-display);
		font-size: 21px;
		margin: 6px 0 0;
		line-height: 1.4;
	}
	.modes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}
	.mode {
		padding: 14px 16px;
		display: grid;
		gap: 10px;
	}
	.mode-head {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		align-items: flex-start;
	}
	.mode h3 {
		font-size: 22px;
		margin: 3px 0;
	}
	.note {
		font-size: 11px;
		color: rgba(213, 201, 169, 0.45);
		margin: 0;
		line-height: 1.45;
	}
	.mode button {
		font-size: 9px;
		padding: 6px 10px;
	}
	.mini {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		font-size: 8.5px;
		color: var(--mineral);
		border-top: 1px solid var(--line);
		padding-top: 8px;
	}
	.error {
		color: var(--amber);
		font-size: 11px;
		margin: 0;
	}
	.table-wrap {
		margin-top: 22px;
		padding: 16px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		margin-top: 10px;
		font-size: 12px;
	}
	th,
	td {
		text-align: left;
		padding: 7px 10px;
		border-bottom: 1px solid rgba(213, 201, 169, 0.08);
	}
	th {
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: rgba(213, 201, 169, 0.45);
		font-weight: 400;
	}
	td:first-child {
		color: rgba(213, 201, 169, 0.6);
	}
	th.missing {
		opacity: 0.3;
	}
	.limitation {
		font-size: 11px;
		color: rgba(213, 201, 169, 0.4);
		line-height: 1.6;
		margin: 12px 0 0;
	}
	.outputs {
		margin-top: 26px;
	}
	.tabs {
		display: flex;
		gap: 2px;
		border-bottom: 1px solid var(--line);
		margin-bottom: 14px;
	}
	.tabs button {
		border: 0;
		border-bottom: 1px solid transparent;
		font-size: 10px;
		padding: 8px 16px;
		color: rgba(213, 201, 169, 0.5);
	}
	.tabs button.active {
		color: var(--parchment);
		border-bottom-color: var(--amber);
	}
	.output {
		padding: 20px;
		display: grid;
		gap: 16px;
	}
	.lead {
		font-family: var(--font-display);
		font-size: 20px;
		line-height: 1.5;
		margin: 0;
	}
	.claim {
		display: grid;
		gap: 5px;
		border-left: 1px solid var(--line);
		padding-left: 12px;
	}
	.claim p {
		margin: 0;
		font-size: 13px;
		color: rgba(213, 201, 169, 0.75);
		line-height: 1.55;
	}
	.kind {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		width: fit-content;
		border: 1px solid var(--line);
		padding: 1px 5px;
		color: rgba(213, 201, 169, 0.45);
	}
	.kind.observation {
		color: var(--mineral);
	}
	.kind.hypothesis {
		color: var(--amber);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.chip {
		font-size: 9px;
		padding: 1px 6px;
		border: 1px solid rgba(119, 169, 154, 0.25);
		color: var(--mineral);
	}
	.suggest ul {
		margin: 6px 0 0;
		padding-left: 18px;
		font-size: 12.5px;
		color: rgba(213, 201, 169, 0.65);
	}
	.usage {
		font-size: 9px;
		letter-spacing: 0.1em;
		color: rgba(213, 201, 169, 0.4);
		border-top: 1px solid var(--line);
		padding-top: 10px;
	}
	@media (max-width: 900px) {
		.modes {
			grid-template-columns: 1fr;
		}
		.shell {
			padding: 18px 16px 50px;
		}
	}
	@media (max-width: 720px) {
		.right {
			display: none;
		}
	}
</style>
