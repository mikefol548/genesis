<script lang="ts">
	import { onMount } from 'svelte';
	import ShallowsCanvas from '$lib/components/ShallowsCanvas.svelte';
	import NovaPanel from '$lib/components/NovaPanel.svelte';
	import MissionTracker from '$lib/components/MissionTracker.svelte';
	import Tutorial from '$lib/components/Tutorial.svelte';
	import DataPad from '$lib/components/DataPad.svelte';
	import AudioControls from '$lib/components/AudioControls.svelte';
	import { audio } from '$lib/audio/engine';
	import { game } from '$lib/game/store.svelte';
	import { computeMission } from '$lib/game/mission';
	import { instrumentsFor } from '$lib/services/observations';
	import { i18n } from '$lib/i18n/locale.svelte';
	import { instrumentLabel, poiDescription, poiHint, poiName } from '$lib/i18n/content';
	import { SHALLOWS_POIS } from '$lib/sim/world';
	import { currentRegion, currentRegionState, regionPois } from '$lib/v2/regions';
	import type { Instrument } from '$lib/domain/types';

	let nearbyId = $state<string | null>(null);
	let datapadOpen = $state(false);
	let datapadTab = $state<'mission' | 'journal' | 'codex' | 'archive' | 'lab' | 'workshop'>('mission');
	let tutorialOpen = $state(false);

	onMount(() => {
		i18n.init();
		game.init();
		if (typeof localStorage !== 'undefined' && !localStorage.getItem('genesis.tutorial.v1')) {
			tutorialOpen = true;
		}
		const unlock = () => {
			audio.start();
			const biome = game.session?.v2?.worldRegions
				? (game.session.v2.worldRegions.regions.find((r) => r.id === game.session?.v2?.worldRegions.currentRegionId)?.biome ?? 'SHALLOWS')
				: 'SHALLOWS';
			audio.setRegion(biome);
			window.removeEventListener('pointerdown', unlock);
			window.removeEventListener('keydown', unlock);
		};
		window.addEventListener('pointerdown', unlock);
		window.addEventListener('keydown', unlock);
	});

	const poi = $derived(game.poi);
	const session = $derived(game.session);
	const mission = $derived(computeMission(session));
	const region = $derived(session?.v2?.worldRegions ? currentRegion(session.v2.worldRegions) : undefined);
	const regionState = $derived(session?.v2?.worldRegions ? currentRegionState(session.v2.worldRegions) : undefined);
	const poiList = $derived(region && regionState ? regionPois(region, regionState) : SHALLOWS_POIS);
	const nearbyPoi = $derived(nearbyId ? poiList.find((p) => p.id === nearbyId) : undefined);
	$effect(() => {
		game.pois = poiList;
	});
	$effect(() => {
		const request = game.panelRequest;
		if (!request) return;
		datapadTab = request.tab === 'workshop' ? 'workshop' : 'lab';
		datapadOpen = true;
		game.panelRequest = null;
	});
	const instruments = $derived(poi && session ? instrumentsFor(poi, session.inventory.resonanceScanner) : []);
	const poiObservations = $derived(
		poi && session ? session.observations.filter((o) => o.locationId === poi.id) : []
	);
	const poiState = $derived(poi && session ? (session.poiStates[poi.id] ?? 'undiscovered') : 'undiscovered');
	const overlayOpen = $derived(datapadOpen || game.novaOpen || poi !== undefined);

	function scan(instrument: Instrument): void {
		if (poi) game.scan(poi.id, instrument);
	}

	function openDatapad(tab: typeof datapadTab = 'mission'): void {
		datapadTab = tab;
		datapadOpen = true;
	}

	function closeTutorial(): void {
		tutorialOpen = false;
		localStorage.setItem('genesis.tutorial.v1', '1');
	}

	function onWindowKeydown(e: KeyboardEvent): void {
		const target = e.target as HTMLElement | null;
		const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
		if (e.key === 'Tab' && !typing) {
			e.preventDefault();
			datapadOpen = !datapadOpen;
		}
		if (e.key === 'Escape') {
			datapadOpen = false;
			game.novaOpen = false;
			game.select(null);
		}
	}
</script>

<svelte:head>
	<title>{i18n.t('nav.expedition')} · Genesis</title>
</svelte:head>
<svelte:window onkeydown={onWindowKeydown} />

{#if !session}
	<div class="empty">
		<p class="mono muted">{i18n.t('datapad.noSession')}</p>
		<a href="/"><button class="primary">{i18n.t('settings.back')}</button></a>
	</div>
{:else}
	<div class="game">
		{#key region?.id ?? 'shallows'}
			<ShallowsCanvas
				onSelect={(id) => game.select(game.selectedPoi === id ? null : id)}
				onNearby={(id) => (nearbyId = id)}
				selected={game.selectedPoi}
				states={session.poiStates}
				scanner={session.inventory.resonanceScanner}
				inputEnabled={!overlayOpen}
				names={Object.fromEntries(poiList.map((p) => [p.id, poiName(p, i18n.current)]))}
				pois={poiList}
				region={region}
				speciesMorphology={Object.fromEntries((regionState?.species ?? []).map((sp) => [sp.id, sp.morphology]))}
			/>
		{/key}

		<header class="hud-top">
			<div class="hud-left">
				<a class="brand" href="/">GENESIS</a>
				<span class="sep">/</span>
				<span class="mono exp">{region?.name.toUpperCase() ?? i18n.t('hud.site')}</span>
			</div>
			<div class="hud-right">
				<div class="meter">
					<span class="label">{i18n.t('hud.energy')}</span>
					<div class="bar"><span style={`width:${session.inventory.energy}%`}></span></div>
					<span class="mono val">{session.inventory.energy}%</span>
				</div>
				<div class="meter">
					<span class="label">{i18n.t('hud.samples')}</span>
					<div class="bar amber"><span style={`width:${(session.inventory.specimenIds.length / session.inventory.capacity) * 100}%`}></span></div>
					<span class="mono val">{session.inventory.specimenIds.length}/{session.inventory.capacity}</span>
				</div>
				<nav class="nav">
					<a href="/map">{i18n.t('nav.map')}</a>
					<AudioControls />
					<button class="datapad-btn" onclick={() => openDatapad()}>{i18n.t('datapad.title')} <span class="key mono">Tab</span></button>
					<button class="nova-btn" onclick={() => (game.novaOpen = true)}>{i18n.t('nav.nova')}</button>
				</nav>
			</div>
		</header>

		<MissionTracker mission={mission} onopen={() => openDatapad('mission')} />

		<div class="scene-caption">
			<div class="label">{region?.name.toUpperCase() ?? i18n.t('hud.site')}</div>
			<div class="caption-line">
				{i18n.t('hud.tide')} {Math.round(session.world.environment.tidePhase * 100)}% · {session.world.environment.temperatureC.toFixed(1)} °C · {session.world.environment.pressureBar.toFixed(2)} bar
			</div>
			{#if session.inventory.resonanceScanner}
				<div class="caption-line amber">{i18n.t('hud.scannerOnline')}</div>
			{/if}
			<div class="caption-line hint">{i18n.t('prompt.move')}</div>
		</div>

		{#if nearbyPoi && !poi}
			<button class="interact" onclick={() => game.select(nearbyPoi.id)}>
				<span class="keycap mono">E</span>
				<span>{i18n.t('prompt.interact')} · {poiName(nearbyPoi, i18n.current)}</span>
			</button>
		{/if}

		{#if poi}
			<aside class="panel inspector">
				<div class="insp-head">
					<div>
						<div class="label">{poiState === 'undiscovered' ? i18n.t('poi.unidentified') : poi.kind}</div>
						<h2>{poiName(poi, i18n.current)}</h2>
					</div>
					<button class="close" onclick={() => game.select(null)} aria-label="Fermer">×</button>
				</div>
				<p class="desc">{poiState === 'undiscovered' ? i18n.t('poi.unidentifiedDesc') : poiDescription(poi, i18n.current)}</p>
				{#if poiState !== 'undiscovered'}
					<p class="hint mono">{poiHint(poi, i18n.current)}</p>
				{/if}

				<div class="instruments">
					<div class="label">{i18n.t('instruments.title')}</div>
					{#each instruments as instrument}
						<button onclick={() => scan(instrument)} disabled={session.inventory.energy < 2}>
							{instrumentLabel(instrument, i18n.current)}
							<span class="cost mono">{i18n.t('instruments.cost')}</span>
						</button>
					{/each}
					{#if poi.kind === 'STATION'}
						<button class="primary" onclick={() => game.recharge()}>{i18n.t('instruments.recharge')}</button>
					{:else if poi.kind !== 'SEALED_FAULT'}
						<button onclick={() => game.collect(poi.id)}>
							{i18n.t('instruments.collect')} <span class="cost mono">{i18n.t('instruments.collectCost')}</span>
						</button>
					{/if}
					{#if session.v2 && !session.v2.stations.some((st) => st.poiId === poi.id)}
						<button onclick={() => game.deployStation(poi.id)}>
							Déployer une station autonome <span class="cost mono">−15 E</span>
						</button>
					{/if}
				</div>

				{#if poiObservations.length}
					<div class="obs">
						<div class="label">{i18n.t('observations.recorded')} · {poiObservations.length}</div>
						{#each poiObservations.slice(-3).reverse() as observation}
							<div class="obs-item">
								<span class="mono obs-id">{observation.id} · {instrumentLabel(observation.instrument, i18n.current)}</span>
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

		<div class="compass mono">{i18n.t('hud.bearing')}</div>
	</div>

	<DataPad bind:open={datapadOpen} bind:tab={datapadTab} />
	<NovaPanel bind:open={game.novaOpen} />
	{#if tutorialOpen}
		<Tutorial onclose={closeTutorial} />
	{/if}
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
		z-index: 10;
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
		gap: 14px;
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
	.datapad-btn {
		padding: 7px 12px;
		border-color: var(--mineral);
		color: var(--mineral);
	}
	.key {
		font-size: 8px;
		opacity: 0.5;
		margin-left: 4px;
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
		z-index: 5;
	}
	.caption-line {
		font-family: var(--font-mono);
		font-size: 10px;
		letter-spacing: 0.1em;
		color: rgba(213, 201, 169, 0.5);
	}
	.caption-line.hint {
		color: rgba(213, 201, 169, 0.3);
		margin-top: 6px;
	}
	.interact {
		position: absolute;
		left: 50%;
		bottom: 96px;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 16px;
		background: rgba(10, 19, 24, 0.9);
		border-color: var(--line-strong);
		text-transform: none;
		letter-spacing: 0.06em;
		font-size: 12px;
		z-index: 6;
	}
	.keycap {
		border: 1px solid var(--parchment);
		padding: 1px 7px;
		font-size: 10px;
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
		z-index: 20;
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
		.interact {
			bottom: 20px;
		}
	}
</style>
