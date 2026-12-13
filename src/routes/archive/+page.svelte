<script lang="ts">
	import { onMount } from 'svelte';
	import { game } from '$lib/game/store.svelte';
	import type { ArchiveRecord } from '$lib/dossier/archive';

	onMount(() => game.init());

	const records = $derived(game.archive);
	let query = $state('');
	let kind = $state('ALL');
	let station = $state('ALL');
	let page = $state(0);
	let selected = $state<ArchiveRecord | null>(null);
	const pageSize = 30;

	const kinds = $derived(['ALL', ...new Set(records.map((r) => r.kind))]);
	const stations = $derived(['ALL', ...new Set(records.map((r) => r.stationCode))]);

	const filtered = $derived(
		records.filter(
			(r) =>
				(kind === 'ALL' || r.kind === kind) &&
				(station === 'ALL' || r.stationCode === station) &&
				(query.trim().length < 2 ||
					`${r.id} ${r.body} ${r.station} ${r.kind} ${r.relation}`.toLowerCase().includes(query.toLowerCase()))
		)
	);
	const totalTokens = $derived(records.reduce((a, r) => a + r.tokens, 0));
	const pageRecords = $derived(filtered.slice(page * pageSize, (page + 1) * pageSize));
	const pages = $derived(Math.max(1, Math.ceil(filtered.length / pageSize)));

	$effect(() => {
		query;
		kind;
		station;
		page = 0;
	});
</script>

<svelte:head><title>Mission Archive · Genesis</title></svelte:head>

<div class="shell">
	<header class="bar">
		<div>
			<a href="/expedition" class="back mono">← EXPEDITION</a>
			<h1>Mission Archive</h1>
		</div>
		<div class="mono right">KESTREL SURVEY · {records.length} RECORDS · ≈{(totalTokens / 1000).toFixed(0)}k TOKENS</div>
	</header>

	{#if !game.session}
		<p class="muted pad">No active expedition. <a href="/">Start one.</a></p>
	{:else}
		<p class="intro">
			Eighteen survey cycles of unmanned records around the Resonant Basin. Every record is available to the expedition and
			to NOVA. Instrument faults are documented in the archive itself; the science is in deciding which records to trust.
		</p>

		<div class="filters">
			<input placeholder="Search records, stations, measurements…" bind:value={query} />
			<select bind:value={kind} aria-label="Record kind">
				{#each kinds as k}<option value={k}>{k === 'ALL' ? 'All record types' : k}</option>{/each}
			</select>
			<select bind:value={station} aria-label="Station">
				{#each stations as s}<option value={s}>{s === 'ALL' ? 'All stations' : s}</option>{/each}
			</select>
			<span class="mono count">{filtered.length} MATCHING</span>
		</div>

		<div class="layout">
			<div class="list">
				{#each pageRecords as r (r.id)}
					<button class="record" class:active={selected?.id === r.id} onclick={() => (selected = r)}>
						<div class="r-top">
							<span class="mono r-id">{r.id}</span>
							<span class="mono r-kind">{r.kind}</span>
						</div>
						<div class="r-title">{r.station} · cycle {String(r.cycle).padStart(2, '0')} · {r.date}</div>
						<div class="r-relation">{r.relation}</div>
					</button>
				{/each}
				{#if pageRecords.length === 0}<p class="muted small">No records match this filter.</p>{/if}
				<div class="pager">
					<button disabled={page === 0} onclick={() => (page -= 1)}>← Prev</button>
					<span class="mono">{page + 1} / {pages}</span>
					<button disabled={page >= pages - 1} onclick={() => (page += 1)}>Next →</button>
				</div>
			</div>

			<aside class="detail panel">
				{#if selected}
					<div class="d-top mono">
						<span>{selected.id}</span>
						<span>{selected.date}</span>
					</div>
					<div class="d-meta">
						<div><span class="label">SOURCE</span>{selected.source}</div>
						<div><span class="label">PURPOSE</span>{selected.purpose}</div>
						<div><span class="label">RELATION</span>{selected.relation}</div>
						{#if selected.relatedRecords.length}
							<div><span class="label">CROSS-REFERENCES</span>{selected.relatedRecords.join(', ')}</div>
						{/if}
						<div><span class="label">PROVENANCE</span>{selected.provenance}</div>
					</div>
					<pre class="d-body">{selected.body}</pre>
				{:else}
					<div class="d-empty">
						<p class="mono muted">SELECT A RECORD</p>
						<p class="small muted">The archive spans 18 survey cycles, six stations and several documented instrument faults.</p>
					</div>
				{/if}
			</aside>
		</div>
	{/if}
</div>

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
		max-width: 720px;
		color: rgba(213, 201, 169, 0.55);
		font-size: 13px;
		line-height: 1.65;
		margin: 0 0 20px;
	}
	.filters {
		display: grid;
		grid-template-columns: minmax(220px, 1fr) 180px 150px auto;
		gap: 10px;
		align-items: center;
		margin-bottom: 18px;
	}
	.count {
		font-size: 9px;
		letter-spacing: 0.14em;
		color: rgba(213, 201, 169, 0.4);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
		gap: 20px;
		align-items: start;
	}
	.list {
		display: grid;
		gap: 4px;
	}
	.record {
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		font-family: var(--font-body);
		display: grid;
		gap: 4px;
		padding: 10px 12px;
		border-color: transparent;
		border-bottom: 1px solid var(--line);
	}
	.record.active {
		border-color: var(--line-strong);
		background: rgba(119, 169, 154, 0.06);
	}
	.r-top {
		display: flex;
		justify-content: space-between;
	}
	.r-id {
		font-size: 9px;
		color: var(--amber);
		letter-spacing: 0.1em;
	}
	.r-kind {
		font-size: 8px;
		color: rgba(213, 201, 169, 0.4);
		letter-spacing: 0.14em;
	}
	.r-title {
		font-family: var(--font-display);
		font-size: 17px;
		color: var(--parchment);
	}
	.r-relation {
		font-size: 11px;
		color: rgba(213, 201, 169, 0.45);
		line-height: 1.4;
	}
	.pager {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: 12px;
		font-size: 10px;
	}
	.pager button {
		font-size: 9px;
		padding: 6px 10px;
	}
	.detail {
		position: sticky;
		top: 20px;
		max-height: calc(100svh - 60px);
		overflow: hidden;
		display: flex;
		flex-direction: column;
		padding: 18px;
	}
	.d-top {
		display: flex;
		justify-content: space-between;
		font-size: 9px;
		letter-spacing: 0.12em;
		color: var(--mineral);
		border-bottom: 1px solid var(--line);
		padding-bottom: 8px;
		margin-bottom: 12px;
	}
	.d-meta {
		display: grid;
		gap: 8px;
		font-size: 11.5px;
		color: rgba(213, 201, 169, 0.62);
		margin-bottom: 12px;
	}
	.d-meta > div {
		display: grid;
		gap: 1px;
	}
	.d-body {
		font-family: var(--font-mono);
		font-size: 11px;
		line-height: 1.6;
		color: rgba(213, 201, 169, 0.75);
		white-space: pre-wrap;
		word-break: break-word;
		overflow-y: auto;
		margin: 0;
		padding: 12px;
		background: rgba(8, 15, 19, 0.7);
		border: 1px solid var(--line);
	}
	.d-empty {
		padding: 40px 16px;
		display: grid;
		gap: 8px;
		text-align: center;
		justify-items: center;
	}
	.pad {
		padding: 40px 0;
	}
	@media (max-width: 980px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.detail {
			position: static;
			max-height: none;
		}
		.filters {
			grid-template-columns: 1fr 1fr;
		}
	}
	@media (max-width: 720px) {
		.shell {
			padding: 18px 16px 40px;
		}
		.filters {
			grid-template-columns: 1fr;
		}
	}
</style>
