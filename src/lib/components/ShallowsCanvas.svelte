<script lang="ts">
	import { onMount } from 'svelte';
	import { ShallowsScene } from '$lib/pixi/ShallowsScene';
	import { loadArt } from '$lib/art/loader';
	import { SHALLOWS_POIS } from '$lib/sim/world';
	import type { DiscoveryState } from '$lib/domain/types';

	let {
		onSelect,
		onNearby = () => {},
		selected = null,
		states = {},
		scanner = false,
		inputEnabled = true,
		names = {},
		pois = SHALLOWS_POIS,
		region = undefined,
		speciesMorphology = {}
	}: {
		onSelect: (poiId: string) => void;
		onNearby?: (poiId: string | null) => void;
		selected?: string | null;
		states?: Record<string, DiscoveryState>;
		scanner?: boolean;
		inputEnabled?: boolean;
		names?: Record<string, string>;
		pois?: import('$lib/domain/types').PointOfInterest[];
		region?: import('$lib/v2/contracts').RegionDefinition;
		speciesMorphology?: Record<string, import('$lib/v2/contracts').SpeciesMorphology>;
	} = $props();

	let host: HTMLDivElement;
	let scene: ShallowsScene | null = null;
	let ready = $state(false);

	onMount(() => {
		let disposed = false;
		loadArt()
			.then((art) => ShallowsScene.create(host, pois, { onSelect, onNearby }, region, art))
			.then((s) => {
				if (disposed) {
					s.destroy();
					return;
				}
				scene = s;
				ready = true;
				s.setSelected(selected);
				s.setStates(states);
				s.setScanner(scanner);
				s.setInputEnabled(inputEnabled);
				s.setNames(names);
				s.setSpeciesMorphology(speciesMorphology);
			})
			.catch((err) => console.error('Pixi scene failed to initialize', err));
		return () => {
			disposed = true;
			scene?.destroy();
			scene = null;
		};
	});

	$effect(() => {
		scene?.setSelected(selected);
	});
	$effect(() => {
		scene?.setStates(states);
	});
	$effect(() => {
		scene?.setScanner(scanner);
	});
	$effect(() => {
		scene?.setInputEnabled(inputEnabled);
	});
	$effect(() => {
		scene?.setNames(names);
	});
</script>

<div class="canvas-host" bind:this={host}></div>
{#if !ready}
	<div class="loading mono">CHARGEMENT DE L’ENVIRONNEMENT…</div>
{/if}

<style>
	.canvas-host {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.loading {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		font-size: 10px;
		letter-spacing: 0.22em;
		color: rgba(213, 201, 169, 0.45);
		background: radial-gradient(circle at 50% 60%, #14282a, #0a1218 70%);
	}
	.canvas-host :global(canvas) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
