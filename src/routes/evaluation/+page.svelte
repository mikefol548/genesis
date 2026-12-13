<script lang="ts">
	import type { ContextMode } from '$lib/dossier/context';
	import type { NovaInvestigation } from '$lib/domain/types';

	interface ModeResult {
		mode: ContextMode;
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
			experimentMentionsCrossedDesign: boolean;
			experimentMentionsResonance: boolean;
		};
		durationMs: number;
	}

	let results = $state<Partial<Record<ContextMode, ModeResult>>>({});
	let running = $state<ContextMode | null>(null);
	let errors = $state<Partial<Record<ContextMode, string>>>({});
	let openMode = $state<ContextMode | null>('full');

	const MODES: { mode: ContextMode; title: string; note: string }[] = [
		{ mode: 'full', title: 'Full dossier', note: 'Every Kestrel archive record plus the expedition record.' },
		{ mode: 'retrieval', title: 'Retrieval baseline', note: 'Top 40 archive records by lexical relevance to the question.' },
		{ mode: 'reduced', title: 'Reduced baseline', note: 'Only the two most recent survey cycles.' }
	];

	async function run(mode: ContextMode): Promise<void> {
		running = mode;
		errors = { ...errors, [mode]: undefined };
		try {
			const res = await fetch('/api/evaluation', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ mode })
			});
			const data = await res.json();
			if (!res.ok) {
				errors = { ...errors, [mode]: data.error ?? 'Evaluation failed.' };
				return;
			}
			results = { ...results, [mode]: data };
			openMode = mode;
		} catch (err) {
			errors = { ...errors, [mode]: err instanceof Error ? err.message : 'Network error.' };
		} finally {
			running = null;
		}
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
		<span class="label">INVESTIGATION QUESTION</span>
		<p>What drives Auralis luminescence, and which archive records must be discounted before answering? Propose the decisive experiment.</p>
	</div>

	<div class="modes">
		{#each MODES as m}
			<div class="panel mode">
				<div class="mode-head">
					<div>
						<div class="label">{m.mode.toUpperCase()}</div>
						<h3>{m.title}</h3>
						<p class="note">{m.note}</p>
					</div>
					<button class="primary" onclick={() => run(m.mode)} disabled={running !== null}>
						{running === m.mode ? 'Running…' : results[m.mode] ? 'Re-run' : 'Run'}
					</button>
				</div>
				{#if errors[m.mode]}
					<p class="error">{errors[m.mode]}</p>
				{/if}
				{#if results[m.mode]}
					<div class="mini mono">
						<span>≈{Math.round(results[m.mode]!.context.estimatedTokens / 1000)}k est. tokens</span>
						<span>{results[m.mode]!.context.recordCount} records</span>
						<span>{pct(results[m.mode]!.context.coverage)} archive coverage</span>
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
						{#each MODES as m}<th class:missing={!results[m.mode]}>{m.mode}</th>{/each}
					</tr>
				</thead>
				<tbody>
					<tr><td>Context (provider input tokens)</td>{#each MODES as m}<td>{results[m.mode]?.usage.inputTokens.toLocaleString() ?? '—'}</td>{/each}</tr>
					<tr><td>Dossier records</td>{#each MODES as m}<td>{results[m.mode]?.context.recordCount ?? '—'}</td>{/each}</tr>
					<tr><td>Archive coverage</td>{#each MODES as m}<td>{results[m.mode] ? pct(results[m.mode]!.context.coverage) : '—'}</td>{/each}</tr>
					<tr><td>Key evidence recall</td>{#each MODES as m}<td>{results[m.mode] ? pct(results[m.mode]!.score.keyEvidenceRecall) : '—'}</td>{/each}</tr>
					<tr><td>Gain fault recognized</td>{#each MODES as m}<td>{results[m.mode] ? (results[m.mode]!.score.faultGainDetected ? 'yes' : 'no') : '—'}</td>{/each}</tr>
					<tr><td>Light leak recognized</td>{#each MODES as m}<td>{results[m.mode] ? (results[m.mode]!.score.faultLightLeakDetected ? 'yes' : 'no') : '—'}</td>{/each}</tr>
					<tr><td>Unsupported citations</td>{#each MODES as m}<td>{results[m.mode]?.score.unsupportedCitationCount ?? '—'}</td>{/each}</tr>
					<tr><td>Claims without evidence</td>{#each MODES as m}<td>{results[m.mode]?.score.claimsWithoutEvidence ?? '—'}</td>{/each}</tr>
					<tr><td>Decisive experiment proposed</td>{#each MODES as m}<td>{results[m.mode] ? (results[m.mode]!.score.experimentMentionsCrossedDesign && results[m.mode]!.score.experimentMentionsResonance ? 'yes' : 'partial') : '—'}</td>{/each}</tr>
					<tr><td>Latency</td>{#each MODES as m}<td>{results[m.mode] ? `${(results[m.mode]!.durationMs / 1000).toFixed(1)} s` : '—'}</td>{/each}</tr>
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
				{#each MODES as m}
					{#if results[m.mode]}
						<button class:active={openMode === m.mode} onclick={() => (openMode = m.mode)}>{m.mode}</button>
					{/if}
				{/each}
			</div>
			{#each MODES as m}
				{#if results[m.mode] && openMode === m.mode}
					{@const r = results[m.mode]!}
					<article class="panel output">
						<div class="label">NOVA OUTPUT · {m.mode.toUpperCase()} · CONFIDENCE {pct(r.investigation.confidence)}</div>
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
