<script lang="ts">
	import { onMount } from 'svelte';
	import { game } from '$lib/game/store.svelte';
	import { SECONDARY_DESTINATION } from '$lib/sim/world';
	import { currentRegion, currentRegionState } from '$lib/v2/regions';

	onMount(() => game.init());

	const session = $derived(game.session);
	const locations = $derived(session?.mapLocations ?? []);
	const scanner = $derived(session?.inventory.resonanceScanner ?? false);
	const world = $derived(session?.v2?.worldRegions);
	const region = $derived(world ? currentRegion(world) : null);
	const regionState = $derived(world ? currentRegionState(world) : null);
	const station = $derived(locations.find((l) => l.id === 'POI-STATION'));
	const youX = $derived(90 + ((station?.x ?? 300) / 4600) * 780);
	const youY = $derived(90 + ((station?.y ?? 470) / 900) * 440);
</script>

<svelte:head><title>Regional Map · Genesis</title></svelte:head>

<div class="shell">
	<header class="bar">
		<div class="left">
			<a href="/expedition" class="back mono">← EXPEDITION</a>
			<h1>Regional Map</h1>
		</div>
		<div class="right mono">THE RESONANT BASIN · SECTOR 01</div>
	</header>

	{#if !session}
		<p class="muted pad">No active expedition. <a href="/">Start one.</a></p>
	{:else}
		{#if world && region}
		<section class="regions">
			{#each world.regions as r (r.id)}
				{@const state = world.states[r.id]}
				<div class="region-card panel" class:current={r.id === world.currentRegionId}>
					<div class="r-head">
						<span class="mono r-id">{r.id}</span>
						<span class="mono r-status">{r.id === world.currentRegionId ? 'SUR PLACE' : r.discovered ? 'DÉCOUVERTE' : 'INCONNUE'}</span>
					</div>
					<h3>{r.discovered ? r.name : 'Zone inconnue'}</h3>
					<p class="mono small">{r.biome} · {r.niches.length} niches · {state.species.filter((x) => x.discovered).length} espèces</p>
					<div class="r-actions">
						{#if !r.discovered}
							<button onclick={() => game.discoverRegion(r.id)}>Sonder la région</button>
						{:else if r.id !== world.currentRegionId}
							<button class="primary" onclick={() => game.travel(r.id)}>Voyager</button>
						{:else}
							<button onclick={() => game.advanceEcology(5)}>Simuler 5 jours</button>
						{/if}
					</div>
				</div>
			{/each}
		</section>
		<section class="ecosystem panel">
			<div class="label">ÉCOSYSTÈME · {region.name} · CYCLE {regionState?.tick ?? 0}</div>
			<div class="species-row">
				{#each regionState?.species.filter((x) => x.discovered) ?? [] as sp (sp.id)}
					<div class="species-chip">
						<span class="mono">{sp.id}</span>
						<b>{sp.name}</b>
						<span class="pop mono">{Math.round(sp.population)} ind.</span>
					</div>
				{/each}
			</div>
			<div class="eco-foot mono">
				<span>{regionState?.history.length ?? 0} mesures historiques conservées</span>
				<span>{regionState?.events.length ?? 0} événements écologiques</span>
				<span>{session.inventory.specimenIds.length}/{session.inventory.capacity} échantillons</span>
			</div>
		</section>
	{/if}

	<div class="map-wrap panel">
			<svg viewBox="0 0 1000 640" role="img" aria-label="Map of the Resonant Basin">
				<defs>
					<radialGradient id="basin" cx="50%" cy="50%" r="65%">
						<stop offset="0%" stop-color="#244a4b" stop-opacity="0.55" />
						<stop offset="100%" stop-color="#0a1218" stop-opacity="0" />
					</radialGradient>
					<pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
						<path d="M50 0 H0 V50" fill="none" stroke="#d5c9a9" stroke-opacity="0.05" />
					</pattern>
				</defs>
				<rect width="1000" height="640" fill="#0b161b" />
				<rect width="1000" height="640" fill="url(#grid)" />
				<ellipse cx="520" cy="320" rx="430" ry="280" fill="url(#basin)" />

				<!-- contour lines -->
				<g fill="none" stroke="#77a99a" stroke-opacity="0.12">
					<ellipse cx="520" cy="320" rx="380" ry="230" />
					<ellipse cx="520" cy="320" rx="310" ry="188" />
					<ellipse cx="520" cy="320" rx="240" ry="146" />
					<ellipse cx="520" cy="320" rx="170" ry="104" />
					<ellipse cx="520" cy="320" rx="100" ry="62" />
				</g>
				<!-- water course -->
				<path d="M120 520 C 260 470 320 380 470 360 S 700 400 860 300" fill="none" stroke="#244a4b" stroke-width="8" stroke-opacity="0.6" />
				<path d="M120 520 C 260 470 320 380 470 360 S 700 400 860 300" fill="none" stroke="#77a99a" stroke-width="1" stroke-opacity="0.3" />

				<!-- grid coordinates -->
				<g font-family="JetBrains Mono, monospace" font-size="9" fill="#d5c9a9" fill-opacity="0.28">
					<text x="18" y="30">N 37°12′</text>
					<text x="18" y="610">S 12°08′</text>
					<text x="860" y="30">E 141°40′</text>
					<text x="860" y="610">W 09°22′</text>
				</g>

				<!-- locations -->
				{#each locations.filter((l) => l.id !== 'POI-STATION') as loc (loc.id)}
					{@const x = 90 + (loc.x / 4600) * 780}
					{@const y = 90 + (loc.y / 900) * 440}
					<a href={loc.revealed ? '/expedition' : undefined} class="loc" class:locked={!loc.revealed}>
						<circle cx={x} cy={y} r={loc.revealed ? 7 : 4} fill={loc.kind === 'SEALED_FAULT' ? '#d68b53' : '#77a99a'} fill-opacity={loc.revealed ? 0.9 : 0.3} />
						<circle cx={x} cy={y} r="14" fill="none" stroke={loc.kind === 'SEALED_FAULT' ? '#d68b53' : '#77a99a'} stroke-opacity={loc.revealed ? 0.35 : 0.12} />
						{#if loc.kind === 'SEALED_FAULT' && scanner}
							<circle cx={x} cy={y} r="24" fill="none" stroke="#d68b53" stroke-opacity="0.5" stroke-dasharray="3 5" />
						{/if}
						<text x={x + 18} y={y + 4} font-family="JetBrains Mono, monospace" font-size="10" fill="#d5c9a9" fill-opacity={loc.revealed ? 0.85 : 0.35}>
							{loc.revealed ? loc.name : 'UNKNOWN SIGNAL'}
						</text>
					</a>
				{/each}

				<!-- current position: projected with the same rule as every location -->
				<g transform={`translate(${youX} ${youY})`}>
					<circle r="16" fill="none" stroke="#d68b53" stroke-opacity="0.25" />
					<circle r="5" fill="#d68b53" />
					<path d="M0 -20 L5 -8 L0 -11 L-5 -8 Z" fill="#d68b53" opacity="0.9" />
					<text x="13" y="4" font-family="JetBrains Mono, monospace" font-size="9" fill="#d68b53">YOU · FIELD STATION</text>
				</g>

				<!-- secondary destination -->
				{#if scanner}
					<g transform="translate(640 540)">
						<circle r="10" fill="none" stroke="#d68b53" stroke-opacity="0.7" stroke-dasharray="2 4" />
						<circle r="3" fill="#d68b53" />
						<text x="18" y="4" font-family="JetBrains Mono, monospace" font-size="10" fill="#d68b53">{SECONDARY_DESTINATION.name.toUpperCase()}</text>
						<text x="18" y="18" font-family="JetBrains Mono, monospace" font-size="8" fill="#d5c9a9" fill-opacity="0.45">SIGNAL {SECONDARY_DESTINATION.signalHz.toFixed(2)} Hz · NEW DESTINATION</text>
					</g>
				{:else}
					<g transform="translate(640 540)" opacity="0.45">
						<circle r="4" fill="none" stroke="#d5c9a9" stroke-dasharray="2 4" />
						<text x="14" y="4" font-family="JetBrains Mono, monospace" font-size="9" fill="#d5c9a9">UNRESOLVED · NEEDS RESONANCE SCANNER</text>
					</g>
				{/if}
			</svg>

			<div class="legend mono">
				<span><i class="dot mineral"></i> surveyed site</span>
				<span><i class="dot amber"></i> resonance signal</span>
				<span><i class="dot dim"></i> unresolved</span>
			</div>
		</div>

		<div class="side">
			<div class="panel card">
				<div class="label">EXPEDITION</div>
				<p class="mono small">{session.meta.id}</p>
				<div class="stats">
					<div><span>OBSERVATIONS</span><b>{session.observations.length}</b></div>
					<div><span>SPECIMENS</span><b>{session.specimens.length}</b></div>
					<div><span>EXPERIMENTS</span><b>{session.runs.length}</b></div>
					<div><span>DISCOVERIES</span><b>{session.discoveries.length}</b></div>
				</div>
			</div>
			<div class="panel card">
				<div class="label">NAVIGATION</div>
				<a class="navlink mono" href="/expedition">→ Field exploration</a>
				<a class="navlink mono" href="/lab">→ Laboratory</a>
				<a class="navlink mono" href="/journal">→ Field journal</a>
				<a class="navlink mono" href="/encyclopedia">→ Codex</a>
				<a class="navlink mono" href="/archive">→ Mission archive</a>
			</div>
		</div>
	{/if}
</div>

<style>
	.shell {
		min-height: 100svh;
		padding: 26px 34px 50px;
		max-width: 1400px;
		margin: 0 auto;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		margin-bottom: 22px;
		gap: 18px;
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
	.map-wrap {
		display: grid;
		grid-template-columns: 1fr 270px;
		gap: 0;
	}
	svg {
		width: 100%;
		height: auto;
		display: block;
	}
	.loc text {
		letter-spacing: 0.08em;
	}
	.legend {
		border-left: 1px solid var(--line);
		padding: 18px;
		display: grid;
		gap: 10px;
		align-content: start;
		font-size: 9px;
		letter-spacing: 0.1em;
		color: rgba(213, 201, 169, 0.55);
	}
	.legend span {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		display: inline-block;
	}
	.dot.mineral {
		background: var(--mineral);
	}
	.dot.amber {
		background: var(--amber);
	}
	.dot.dim {
		background: rgba(213, 201, 169, 0.3);
	}
	.side {
		display: none;
	}
	.regions {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 14px;
		margin-bottom: 18px;
	}
	.region-card {
		padding: 14px 16px;
		display: grid;
		gap: 8px;
	}
	.region-card.current {
		border-color: rgba(214, 139, 83, 0.5);
	}
	.r-head {
		display: flex;
		justify-content: space-between;
		font-size: 8px;
		letter-spacing: 0.14em;
		color: rgba(213, 201, 169, 0.4);
	}
	.r-status {
		color: var(--mineral);
	}
	.region-card h3 {
		font-size: 24px;
		line-height: 1.1;
	}
	.region-card p {
		margin: 0;
		color: rgba(213, 201, 169, 0.45);
	}
	.r-actions {
		margin-top: 4px;
	}
	.r-actions button {
		font-size: 9px;
		padding: 6px 10px;
	}
	.ecosystem {
		padding: 14px 16px;
		display: grid;
		gap: 10px;
		margin-bottom: 18px;
	}
	.species-row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.species-chip {
		display: flex;
		align-items: baseline;
		gap: 8px;
		border: 1px solid var(--line);
		padding: 5px 9px;
		font-size: 11px;
	}
	.species-chip span:first-child {
		font-size: 8px;
		color: var(--amber);
	}
	.species-chip b {
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 500;
	}
	.species-chip .pop {
		font-size: 8px;
		color: rgba(213, 201, 169, 0.45);
	}
	.eco-foot {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 20px;
		font-size: 8px;
		letter-spacing: 0.12em;
		color: rgba(213, 201, 169, 0.35);
	}
	@media (max-width: 900px) {
		.regions {
			grid-template-columns: 1fr;
		}
	}
	.card {
		padding: 18px;
		display: grid;
		gap: 10px;
	}
	.stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		margin-top: 4px;
	}
	.stats div {
		display: grid;
		gap: 2px;
	}
	.stats span {
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.16em;
		color: rgba(213, 201, 169, 0.4);
	}
	.stats b {
		font-family: var(--font-display);
		font-size: 24px;
		font-weight: 500;
	}
	.navlink {
		font-size: 10px;
		letter-spacing: 0.1em;
		color: rgba(213, 201, 169, 0.65);
		padding: 6px 0;
		border-bottom: 1px solid var(--line);
	}
	.navlink:hover {
		color: var(--parchment);
	}
	.pad {
		padding: 40px 0;
	}
	@media (min-width: 980px) {
		.map-wrap {
			grid-template-columns: 1fr;
		}
		.side {
			display: none;
		}
	}
	@media (max-width: 720px) {
		.right {
			display: none;
		}
	}
</style>
