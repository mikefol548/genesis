<script lang="ts">
	import { onMount } from 'svelte';
	import { ShallowsScene } from '$lib/pixi/ShallowsScene';
	import { SHALLOWS_POIS } from '$lib/sim/world';
	import type { DiscoveryState } from '$lib/domain/types';

	let {
		onSelect,
		selected = null,
		states = {},
		scanner = false
	}: {
		onSelect: (poiId: string) => void;
		selected?: string | null;
		states?: Record<string, DiscoveryState>;
		scanner?: boolean;
	} = $props();

	let host: HTMLDivElement;
	let scene: ShallowsScene | null = null;

	onMount(() => {
		let disposed = false;
		ShallowsScene.create(host, SHALLOWS_POIS, { onSelect })
			.then((s) => {
				if (disposed) {
					s.destroy();
					return;
				}
				scene = s;
				s.setSelected(selected);
				s.setStates(states);
				s.setScanner(scanner);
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
</script>

<div class="canvas-host" bind:this={host}></div>

<style>
	.canvas-host {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.canvas-host :global(canvas) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
