<script lang="ts">
	import { onMount } from 'svelte';
	import ShallowsCanvas from '$lib/components/ShallowsCanvas.svelte';
	import NovaPanel from '$lib/components/NovaPanel.svelte';
	import { game } from '$lib/game/store.svelte';
	import { instrumentsFor, INSTRUMENT_LABELS } from '$lib/services/observations';
	import type { Instrument } from '$lib/domain/types';

	onMount(() => {
		game.init();
	});

	const poi = $derived(game.poi);
	const session = $derived(game.session);
	const instruments = $derived(
		poi && session ? instrumentsFor(poi, session.inventory.resonanceScanner) : []
	);
	const poiObservations = $derived(
		poi && session ? session.observations.filter((o) => o.locationId === poi.id) : []
	);
	const state = $derived(poi && session ? (session.poiStates[poi.id] ?? 'undiscovered') : 'undiscovered');

	function scan(instrument: Instrument): void {
		if (poi) game.scan(poi.id, instrument);
	}
</script>

<svelte:head>
	<title>The Shallows · Genesis</title>
</svelte:head>

{#if !session}
	<div class="empty">
		<p class="mono muted">NO ACTIVE EXPEDITION</p>
		<a href="/"><button class="primary">Return to the title screen</button></a>
	</div>
{:else}
	<div class="game">
		<ShallowsCanvas
			onSelect={(id) => game.select(game.selectedPoi === id ? null : id)}
			selected={game.selectedPoi}
			states={session.poiStates}
			scanner={session.inventory.resonanceScanner}
		/>

		<header class="hud-top">
			<div class="hud-left">
				<a class="brand" href="/">GENESIS</a>
				<span class="sep">/</span>
				<span class="mono exp">THE RESONANT BASIN</span>
			</div>
			<div class="hud-right">
				<div class="meter">
					<span class="label">ENERGY</span>
					<div class="bar"><span style={`width:${session.inventory.energy}%`}></span></div>
					<span class="mono val">{session.inventory.energy}%</span>
				</div>
				<div class="meter">
					<span class="label">SAMPLES</span>
					<div class="bar amber"><span style={`width:${(session.inventory.specimenIds.length / session.inventory.capacity) * 100}%`}></span></div>
					<span class="mono val">{session.inventory.specimenIds.length}/{session.inventory.capacity}</span>
				</div>
				<nav class="nav">
					<a href="/map">Map</a>
					<a href="/lab">Laboratory</a>
					<a href="/journal">Journal</a>
					<a href="/encyclopedia">Codex</a>
					<button class="nova-btn" onclick={() => (game.novaOpen = true)}>NOVA</button>
				</nav>
			</div>
		</header>

		<div class="scene-caption">
			<div class="label">THE SHALLOWS · SITE 01</div>
			<div class="caption-line">Tide {Math.round(session.world.environment.tidePhase * 100)}% · {session.world.environment.temperatureC.toFixed(1)} °C · {session.world.environment.pressureBar.toFixed(2)} bar</div>
			{#if session.inventory.resonanceScanner}
				<div class="caption-line amber">RESONANCE SCANNER ONLINE</div>
			{/if}
		</div>

		{#if poi}
			<aside class="panel inspector">
				<div class="insp-head">
					<div>
						<div class="label">{state === 'undiscovered' ? 'UNIDENTIFIED SIGNAL' : poi.kind}</div>
						<h2>{poi.name}</h2>
					</div>
					<button class="close" onclick={() => game.select(null)} aria-label="Close">×</button>
				</div>
				<p class="desc">{state === 'undiscovered' ? 'An unclassified reading in the Shallows. Use an instrument to observe it.' : poi.description}</p>
				{#if state !== 'undiscovered'}
					<p class="hint mono">{poi.observedHint}</p>
				{/if}

				<div class="instruments">
					<div class="label">INSTRUMENTS</div>
					{#each instruments as instrument}
						<button onclick={() => scan(instrument)} disabled={session.inventory.energy < 2}>
							{INSTRUMENT_LABELS[instrument]}
							<span class="cost mono">−2 E</span>
						</button>
					{/each}
					{#if poi.kind === 'STATION'}
						<button class="primary" onclick={() => game.recharge()}>Recharge equipment</button>
					{:else if poi.kind !== 'SEALED_FAULT'}
						<button onclick={() => game.collect(poi.id)}>Collect specimen <span class="cost mono">−8 E</span></button>
					{/if}
				</div>

				{#if poiObservations.length}
					<div class="obs">
						<div class="label">RECORDED OBSERVATIONS · {poiObservations.length}</div>
						{#each poiObservations.slice(-3).reverse() as observation}
							<div class="obs-item">
								<span class="mono obs-id">{observation.id} · {observation.instrument}</span>
								<span class="obs-note">{observation.notes}</span>
								<div class="obs-measures">
									{#each observation.measurements as m}
										<span class="mono measure">{m.label}: <b>{m.value}</b> {m.unit} <i>±{m.uncertainty}</i></span>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</aside>
		{/if}

		<div class="compass mono">N ↑ · BASIN BEARING 137°</div>
	</div>

	<NovaPanel bind:open={game.novaOpen} />
{/if}

<style>
	.game {
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: var(--void-deep);
	}
	.empty {
		min-height: 100vh;
		display: grid;
		place-content: center;
		gap: 18px;
		text-align: center;
	}
	.hud-top {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 20px;
		padding: 16px 26px;
		background: linear-gradient(180deg, rgba(10, 18, 24, 0.92), rgba(10, 18, 24, 0));
		pointer-events: none;
	}
	.hud-top :global(a),
	.hud-top button {
		pointer-events: auto;
	}
	.hud-left {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.brand {
		font-family: var(--font-display);
		font-size: 20px;
		letter-spacing: 0.22em;
		color: var(--parchment);
	}
	.sep {
		color: var(--line-strong);
	}
	.exp {
		font-size: 9px;
		letter-spacing: 0.24em;
		color: rgba(213, 201, 169, 0.5);
	}
	.hud-right {
		display: flex;
		align-items: center;
		gap: 22px;
	}
	.meter {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.meter .label {
		font-size: 9px;
	}
	.bar {
		width: 76px;
		height: 4px;
		background: rgba(213, 201, 169, 0.14);
		position: relative;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--mineral);
	}
	.bar.amber span {
		background: var(--amber);
	}
	.val {
		font-size: 10px;
		color: rgba(213, 201, 169, 0.7);
		min-width: 30px;
	}
	.nav {
		display: flex;
		align-items: center;
		gap: 16px;
		font-family: var(--font-mono);
		font-size: 10px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
	.nav a {
		color: rgba(213, 201, 169, 0.6);
	}
	.nav a:hover {
		color: var(--parchment);
	}
	.nova-btn {
		padding: 7px 12px;
		border-color: var(--amber);
		color: var(--amber);
	}
	.scene-caption {
		position: absolute;
		left: 26px;
		bottom: 24px;
		display: grid;
		gap: 4px;
		pointer-events: none;
	}
	.caption-line {
		font-family: var(--font-mono);
		font-size: 10px;
		letter-spacing: 0.1em;
		color: rgba(213, 201, 169, 0.5);
	}
	.inspector {
		position: absolute;
		top: 74px;
		right: 22px;
		width: min(380px, calc(100vw - 44px));
		max-height: calc(100vh - 120px);
		overflow-y: auto;
		padding: 20px;
		background: rgba(12, 22, 28, 0.94);
	}
	.insp-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
	}
	.insp-head h2 {
		font-size: 26px;
		margin-top: 4px;
		color: var(--parchment);
	}
	.close {
		border: 0;
		padding: 2px 8px;
		font-size: 20px;
		line-height: 1;
		color: rgba(213, 201, 169, 0.6);
	}
	.desc {
		color: rgba(213, 201, 169, 0.72);
		font-size: 13.5px;
		line-height: 1.6;
		margin: 14px 0 8px;
	}
	.hint {
		font-size: 10px;
		color: var(--mineral);
		letter-spacing: 0.06em;
		margin: 0 0 16px;
	}
	.instruments {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 14px;
		border-top: 1px solid var(--line);
	}
	.instruments .label {
		margin-bottom: 2px;
	}
	.instruments button {
		display: flex;
		justify-content: space-between;
		text-transform: none;
		letter-spacing: 0.06em;
		font-size: 11px;
	}
	.cost {
		color: rgba(213, 201, 169, 0.4);
		font-size: 9px;
	}
	.obs {
		margin-top: 18px;
		padding-top: 14px;
		border-top: 1px solid var(--line);
	}
	.obs-item {
		margin-top: 12px;
		display: grid;
		gap: 5px;
	}
	.obs-id {
		font-size: 9px;
		letter-spacing: 0.12em;
		color: var(--amber);
	}
	.obs-note {
		font-size: 12px;
		color: rgba(213, 201, 169, 0.65);
		line-height: 1.55;
	}
	.obs-measures {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 10px;
	}
	.measure {
		font-size: 9px;
		color: rgba(213, 201, 169, 0.45);
	}
	.measure b {
		color: var(--parchment);
		font-weight: 500;
	}
	.measure i {
		font-style: normal;
		color: rgba(119, 169, 154, 0.6);
	}
	.compass {
		position: absolute;
		right: 26px;
		bottom: 24px;
		font-size: 9px;
		letter-spacing: 0.2em;
		color: rgba(213, 201, 169, 0.35);
		pointer-events: none;
	}
	@media (max-width: 860px) {
		.hud-top {
			flex-direction: column;
			align-items: flex-start;
			gap: 10px;
			padding: 12px 16px;
		}
		.hud-right {
			gap: 12px;
			flex-wrap: wrap;
		}
		.meter .label {
			display: none;
		}
		.inspector {
			top: auto;
			bottom: 0;
			right: 0;
			left: 0;
			width: 100%;
			max-height: 46vh;
			border-left: 0;
			border-right: 0;
			border-bottom: 0;
		}
		.scene-caption,
		.compass {
			display: none;
		}
	}
</style>
