<script lang="ts">
	import { game } from '$lib/game/store.svelte';
	import { assembleContext, type AssembledContext, type ContextMode } from '$lib/dossier/context';
	import type { Hypothesis, NovaInvestigation } from '$lib/domain/types';

	let {
		open = $bindable(false),
		hypothesis = null
	}: { open?: boolean; hypothesis?: Hypothesis | null } = $props();

	const PRESETS = [
		'What drives Auralis luminescence?',
		'Which archive records contradict each other, and which should I trust?',
		'Design the decisive experiment to separate light from vibration.'
	];

	let question = $state(PRESETS[0]);
	let mode = $state<ContextMode>('full');
	let context = $state<AssembledContext | null>(null);
	let loading = $state(false);
	let error = $state<string | null>(null);
	let investigation = $state<NovaInvestigation | null>(null);
	let usage = $state<{ inputTokens: number; outputTokens: number; totalTokens: number } | null>(null);
	let responseId = $state<string | null>(null);
	let followUp = $state('');
	let lastContextText = '';

	function prepare(): void {
		if (!game.session) return;
		context = assembleContext(game.session, game.archive, { mode, question, k: 40, reducedCycles: 2 });
		investigation = null;
		error = null;
		responseId = null;
	}

	$effect(() => {
		if (open && !context && game.session) prepare();
	});

	/** Proactive watch list computed locally from the expedition record. */
	const watch = $derived.by(() => {
		const items: { label: string; question: string }[] = [];
		const s = game.session;
		if (!s) return items;
		for (const h of s.hypotheses.filter((h) => h.state === 'invalidated').slice(-2)) {
			items.push({
				label: `Hypothèse ${h.id} invalidée`,
				question: `Pourquoi l’hypothèse « ${h.statement} » est-elle contredite, et quelle expérience la départagerait ?`
			});
		}
		for (const [regionId, st] of Object.entries(s.v2?.worldRegions.states ?? {})) {
			for (const e of st.events.filter((e) => e.kind === 'crash' || e.kind === 'extinction').slice(-1)) {
				items.push({ label: `${regionId} · ${e.kind}`, question: `Explique le déclin observé et l’expérience qui permettrait de le vérifier : ${e.message}` });
			}
		}
		if (!s.inventory.resonanceScanner) {
			items.push({
				label: 'La faille de résonance reste scellée',
				question: 'Quelles preuves manquent pour comprendre la résonance du bassin et débloquer le scanner ?'
			});
		}
		if (!s.novaInsights.length) items.push({ label: 'Aucune investigation enregistrée', question: PRESETS[0] });
		return items.slice(0, 5);
	});

	async function run(): Promise<void> {
		if (!game.session || loading) return;
		loading = true;
		error = null;
		const ctx = assembleContext(game.session, game.archive, { mode, question, k: 40, reducedCycles: 2 });
		context = ctx;
		try {
			const res = await fetch('/api/nova', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					question,
					context: {
						text: ctx.text,
						estimatedTokens: ctx.estimatedTokens,
						includedIds: ctx.includedIds,
						mode: ctx.mode,
						recordCount: ctx.recordCount,
						archiveRecords: ctx.archiveRecords,
						coverage: ctx.coverage
					},
					hypothesis: hypothesis ? { statement: hypothesis.statement, state: hypothesis.state } : undefined,
					previousResponseId: lastContextText === ctx.text && responseId ? responseId : undefined
				})
			});
			const data = await res.json();
			if (!res.ok) {
				error = data.error ?? 'NOVA investigation failed.';
				return;
			}
			investigation = data.investigation;
			usage = data.usage;
			responseId = data.responseId;
			lastContextText = ctx.text;
			game.recordNova(question, data.investigation, data.contextTokens);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Network failure while contacting NOVA.';
		} finally {
			loading = false;
		}
	}

	async function askFollowUp(): Promise<void> {
		if (!followUp.trim() || loading) return;
		const previous = question;
		question = followUp;
		followUp = '';
		await run();
		question = previous;
	}

	function formatTokens(n: number): string {
		return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
	}
</script>

{#if open}
	<div class="scrim" role="presentation" onclick={() => (open = false)}></div>
	<aside class="nova" aria-label="NOVA research assistant">
		<header>
			<div>
				<div class="label">SUBQ SAVANT 1.4 · CONTEXTUAL RESEARCH</div>
				<h2>NOVA</h2>
			</div>
			<button class="close" onclick={() => (open = false)} aria-label="Close NOVA">×</button>
		</header>

		<div class="body scroll">
			{#if !game.session}
				<p class="muted">No active expedition.</p>
			{:else}
				{#if watch.length}
					<div class="watch">
						<div class="label">VEILLE · SIGNAUX À INVESTIGUER</div>
						{#each watch as item}
							<button class="watch-item" onclick={() => { question = item.question; prepare(); }}>
								<span class="watch-label">{item.label}</span>
								<span class="watch-q">{item.question}</span>
							</button>
						{/each}
					</div>
				{/if}

				<div class="block">
					<div class="label">RESEARCH QUESTION</div>
					<textarea rows="2" bind:value={question} placeholder="What are you trying to explain?"></textarea>
					<div class="presets">
						{#each PRESETS as preset}
							<button class="preset" onclick={() => { question = preset; prepare(); }}>{preset}</button>
						{/each}
					</div>
				</div>

				<div class="block">
					<div class="label">DOSSIER MODE</div>
					<div class="modes">
						<button class:active={mode === 'full'} onclick={() => { mode = 'full'; prepare(); }}>Full context</button>
						<button class:active={mode === 'retrieval'} onclick={() => { mode = 'retrieval'; prepare(); }}>Retrieval</button>
						<button class:active={mode === 'reduced'} onclick={() => { mode = 'reduced'; prepare(); }}>Reduced</button>
					</div>
					{#if context}
						<div class="context-stats mono">
							<div><span>RECORDS</span><b>{context.recordCount}</b></div>
							<div><span>ARCHIVE</span><b>{context.archiveRecords}</b></div>
							<div><span>TOKENS ≈</span><b>{formatTokens(context.estimatedTokens)}</b></div>
							<div><span>COVERAGE</span><b>{(context.coverage * 100).toFixed(1)}%</b></div>
						</div>
						<p class="note">Token counts are estimated (chars/4). SubQ usage is shown after the run.</p>
					{/if}
				</div>

				{#if hypothesis}
					<div class="hypo">
						<span class="label">HYPOTHESIS IN FOCUS · {hypothesis.state.toUpperCase()}</span>
						<p>{hypothesis.statement}</p>
					</div>
				{/if}

				<button class="primary run" onclick={run} disabled={loading}>
					{loading ? 'NOVA is reasoning across the dossier…' : responseId ? 'Re-run investigation' : 'Run NOVA investigation'}
				</button>

				{#if loading}
					<div class="loading mono">ASSEMBLING EVIDENCE · REASONING · HIGH EFFORT</div>
				{/if}

				{#if error}
					<div class="error">
						<p>{error}</p>
						<div class="row">
							<button onclick={run}>Retry</button>
							<span class="muted small">The game remains fully playable without NOVA.</span>
						</div>
					</div>
				{/if}

				{#if investigation}
					<article class="insight">
						<div class="label">RESEARCH INSIGHT · CONFIDENCE {(investigation.confidence * 100).toFixed(0)}%</div>
						<p class="lead">{investigation.researchInsight}</p>

						{#if investigation.unsupportedCitations.length}
							<div class="warn">
								Unverified citations removed: {investigation.unsupportedCitations.join(', ')}
							</div>
						{:else}
							<div class="verified mono">✓ ALL CITED EVIDENCE RESOLVED</div>
						{/if}

						<div class="claims">
							{#each investigation.claims as claim}
								<div class="claim">
									<span class="kind {claim.kind}">{claim.kind}</span>
									<p>{claim.text}</p>
									{#if claim.evidenceIds.length}
										<div class="chips">
											{#each claim.evidenceIds as id}
												<span class="chip mono">{id}</span>
											{/each}
										</div>
									{/if}
								</div>
							{/each}
						</div>

						{#if investigation.alternativeHypotheses.length}
							<div class="section">
								<div class="label">ALTERNATIVE EXPLANATIONS</div>
								<ul>
									{#each investigation.alternativeHypotheses as alt}<li>{alt}</li>{/each}
								</ul>
							</div>
						{/if}

						{#if investigation.missingInformation.length}
							<div class="section">
								<div class="label">MISSING INFORMATION</div>
								<ul>
									{#each investigation.missingInformation as item}<li>{item}</li>{/each}
								</ul>
							</div>
						{/if}

						{#if investigation.suggestedExperiments.length}
							<div class="section">
								<div class="label">SUGGESTED EXPERIMENTS</div>
								<ul class="suggest">
									{#each investigation.suggestedExperiments as item}<li>{item}</li>{/each}
								</ul>
								<a class="lab-link mono" href="/lab">OPEN LABORATORY →</a>
							</div>
						{/if}

						{#if usage}
							<div class="usage mono">
								SUBQ USAGE · IN {usage.inputTokens.toLocaleString()} · OUT {usage.outputTokens.toLocaleString()} · TOTAL {usage.totalTokens.toLocaleString()}
							</div>
						{/if}

						{#if responseId}
							<div class="followup">
								<input placeholder="Follow-up on this dossier…" bind:value={followUp} onkeydown={(e) => e.key === 'Enter' && askFollowUp()} />
								<button onclick={askFollowUp} disabled={loading}>Ask</button>
							</div>
						{/if}
					</article>
				{/if}
			{/if}
		</div>
	</aside>
{/if}

<style>
	.scrim {
		position: fixed;
		inset: 0;
		background: rgba(5, 10, 13, 0.55);
		z-index: 40;
	}
	.nova {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		width: min(560px, 100vw);
		z-index: 41;
		display: flex;
		flex-direction: column;
		background: rgba(10, 19, 24, 0.98);
		border-left: 1px solid var(--line-strong);
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 20px 22px 14px;
		border-bottom: 1px solid var(--line);
	}
	header h2 {
		font-size: 34px;
		line-height: 1;
		margin-top: 4px;
		letter-spacing: 0.06em;
	}
	.close {
		border: 0;
		font-size: 22px;
		padding: 0 6px;
		color: rgba(213, 201, 169, 0.6);
	}
	.body {
		flex: 1;
		padding: 20px 22px 40px;
		display: grid;
		gap: 22px;
		align-content: start;
	}
	.block {
		display: grid;
		gap: 8px;
	}
	textarea {
		resize: vertical;
		line-height: 1.5;
	}
	.presets {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.preset {
		font-size: 9px;
		letter-spacing: 0.04em;
		text-transform: none;
		padding: 5px 8px;
		border-color: var(--line);
		color: rgba(213, 201, 169, 0.6);
	}
	.modes {
		display: flex;
		gap: 6px;
	}
	.modes button {
		flex: 1;
		font-size: 10px;
		padding: 7px 6px;
	}
	.modes button.active {
		border-color: var(--mineral);
		color: var(--mineral);
		background: rgba(119, 169, 154, 0.08);
	}
	.context-stats {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 1px;
		background: var(--line);
		border: 1px solid var(--line);
		margin-top: 4px;
	}
	.context-stats div {
		background: rgba(12, 22, 28, 0.9);
		padding: 8px 10px;
		display: grid;
		gap: 3px;
	}
	.context-stats span {
		font-size: 8px;
		letter-spacing: 0.16em;
		color: rgba(213, 201, 169, 0.45);
	}
	.context-stats b {
		font-size: 14px;
		font-weight: 500;
		color: var(--parchment);
	}
	.note {
		font-size: 10px;
		color: rgba(213, 201, 169, 0.4);
		margin: 0;
	}
	.hypo {
		border-left: 2px solid var(--amber);
		padding: 6px 0 6px 12px;
	}
	.hypo p {
		margin: 6px 0 0;
		font-family: var(--font-display);
		font-size: 17px;
		color: var(--parchment);
	}
	.run {
		width: 100%;
		padding: 12px;
	}
	.loading {
		font-size: 9px;
		letter-spacing: 0.2em;
		color: var(--amber);
		text-align: center;
		animation: pulse 2s ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			opacity: 0.45;
		}
	}
	.error {
		border: 1px solid rgba(214, 139, 83, 0.5);
		padding: 12px;
		font-size: 12px;
		color: var(--amber);
	}
	.error p {
		margin: 0 0 10px;
		line-height: 1.5;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.insight {
		border-top: 1px solid var(--line);
		padding-top: 18px;
		display: grid;
		gap: 16px;
	}
	.lead {
		font-family: var(--font-display);
		font-size: 19px;
		line-height: 1.45;
		color: var(--parchment);
		margin: 8px 0 0;
	}
	.verified {
		font-size: 9px;
		letter-spacing: 0.14em;
		color: var(--mineral);
	}
	.warn {
		font-size: 11px;
		color: var(--amber);
		border-left: 2px solid var(--amber);
		padding-left: 8px;
	}
	.claims {
		display: grid;
		gap: 14px;
	}
	.claim {
		display: grid;
		gap: 6px;
		border-left: 1px solid var(--line);
		padding-left: 12px;
	}
	.claim p {
		margin: 0;
		font-size: 13px;
		line-height: 1.55;
		color: rgba(213, 201, 169, 0.82);
	}
	.kind {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		width: fit-content;
		padding: 2px 5px;
		border: 1px solid var(--line);
		color: rgba(213, 201, 169, 0.5);
	}
	.kind.observation {
		color: var(--mineral);
		border-color: rgba(119, 169, 154, 0.4);
	}
	.kind.hypothesis {
		color: var(--amber);
		border-color: rgba(214, 139, 83, 0.4);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.chip {
		font-size: 9px;
		padding: 2px 6px;
		background: rgba(119, 169, 154, 0.08);
		border: 1px solid rgba(119, 169, 154, 0.25);
		color: var(--mineral);
	}
	.section ul {
		margin: 8px 0 0;
		padding-left: 18px;
		font-size: 12.5px;
		color: rgba(213, 201, 169, 0.7);
		display: grid;
		gap: 5px;
	}
	.lab-link {
		display: inline-block;
		margin-top: 10px;
		font-size: 10px;
		letter-spacing: 0.14em;
	}
	.usage {
		font-size: 9px;
		letter-spacing: 0.1em;
		color: rgba(213, 201, 169, 0.4);
		border-top: 1px solid var(--line);
		padding-top: 10px;
	}
	.watch {
		display: grid;
		gap: 5px;
		border-left: 2px solid var(--mineral);
		padding-left: 12px;
	}
	.watch-item {
		display: grid;
		gap: 2px;
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		font-family: var(--font-body);
		padding: 7px 9px;
		border-color: var(--line);
	}
	.watch-label {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.12em;
		color: var(--amber);
		text-transform: uppercase;
	}
	.watch-q {
		font-size: 11.5px;
		color: rgba(213, 201, 169, 0.65);
		line-height: 1.45;
	}
	.proposal {
		border: 1px solid rgba(214, 139, 83, 0.4);
		padding: 12px;
		display: grid;
		gap: 7px;
	}
	.prop-title {
		font-family: var(--font-display);
		font-size: 20px;
		margin: 0;
		color: var(--parchment);
	}
	.prop-rat {
		margin: 0;
		font-size: 11.5px;
		color: rgba(213, 201, 169, 0.6);
		line-height: 1.5;
	}
	.prop-steps {
		display: grid;
		gap: 3px;
		font-size: 9px;
		color: rgba(119, 169, 154, 0.75);
	}
	.prop-btn {
		justify-self: start;
		font-size: 9px;
	}
	.followup {
		display: flex;
		gap: 8px;
	}
	.followup input {
		flex: 1;
	}
</style>
