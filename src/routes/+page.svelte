<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import ShallowsHero from '$lib/components/ShallowsHero.svelte';
	import { game } from '$lib/game/store.svelte';
	import { loadSession } from '$lib/game/session';

	let hasSave = $state(false);

	onMount(() => {
		game.init();
		hasSave = loadSession() !== null;
	});

	function start(): void {
		game.newExpedition();
		goto('/expedition');
	}

	function resume(): void {
		if (game.continueExpedition()) goto('/expedition');
	}
</script>

<svelte:head>
	<title>Genesis — Discover the Unknown</title>
</svelte:head>

<div class="menu">
	<div class="hero"><ShallowsHero class="hero-svg" /></div>
	<div class="vignette"></div>

	<header class="top">
		<div class="mark mono">GENESIS<span class="dot">·</span>EXO</div>
		<div class="coords mono">VEYRA · 0.91 g · 1.06 bar · 29 h day</div>
	</header>

	<main class="content">
		<div class="eyebrow mono">EXOPLANETARY RESEARCH INITIATIVE</div>
		<h1>Genesis</h1>
		<div class="subtitle">Discover the Unknown</div>

		<nav class="menu-nav">
			<button class="entry" onclick={start}>
				<span class="idx mono">01</span>
				<span class="entry-label">New Expedition</span>
				<span class="entry-meta mono">THE RESONANT BASIN</span>
			</button>
			{#if hasSave}
				<button class="entry" onclick={resume}>
					<span class="idx mono">02</span>
					<span class="entry-label">Continue Expedition</span>
					<span class="entry-meta mono">RESTORE SESSION</span>
				</button>
			{/if}
			<a class="entry" href="/archive">
				<span class="idx mono">{hasSave ? '03' : '02'}</span>
				<span class="entry-label">Mission Archive</span>
				<span class="entry-meta mono">KESTREL SURVEY RECORDS</span>
			</a>
			<a class="entry" href="/evaluation">
				<span class="idx mono">{hasSave ? '04' : '03'}</span>
				<span class="entry-label">Long-context Evaluation</span>
				<span class="entry-meta mono">FULL VS RETRIEVAL</span>
			</a>
		</nav>

		<p class="blurb">
			A research expedition on an unknown world. Observe, measure, hypothesize, experiment.
			The planet keeps its rules whether or not you understand them.
		</p>
	</main>

	<footer class="bottom">
		<span class="mono">SUBQ SAVANT 1.4 · NOVA RESEARCH ASSISTANT</span>
		<span class="mono">SIM 1.0.0 · SEED 1337</span>
	</footer>
</div>

<style>
	.menu {
		position: relative;
		min-height: 100svh;
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}
	.hero {
		position: absolute;
		inset: 0;
	}
	.hero :global(.hero-svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.vignette {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(90deg, rgba(10, 18, 24, 0.92) 0%, rgba(10, 18, 24, 0.6) 38%, rgba(10, 18, 24, 0.1) 70%),
			linear-gradient(0deg, rgba(10, 18, 24, 0.9) 0%, transparent 40%);
		pointer-events: none;
	}
	.top,
	.bottom {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 22px 34px;
		font-size: 10px;
		letter-spacing: 0.2em;
		color: rgba(213, 201, 169, 0.55);
	}
	.mark {
		color: var(--parchment);
		letter-spacing: 0.34em;
	}
	.dot {
		color: var(--amber);
		margin: 0 6px;
	}
	.content {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: 0 34px 40px;
		max-width: 620px;
	}
	.eyebrow {
		font-size: 10px;
		letter-spacing: 0.32em;
		color: var(--mineral);
		margin-bottom: 14px;
	}
	h1 {
		font-size: clamp(76px, 12vw, 148px);
		line-height: 0.9;
		font-weight: 400;
		letter-spacing: 0.02em;
		color: var(--parchment);
	}
	.subtitle {
		font-family: var(--font-display);
		font-style: italic;
		font-size: clamp(20px, 2.6vw, 30px);
		color: var(--mineral);
		margin: 4px 0 40px 4px;
	}
	.menu-nav {
		display: flex;
		flex-direction: column;
		border-top: 1px solid var(--line);
		max-width: 440px;
	}
	.entry {
		display: grid;
		grid-template-columns: 36px 1fr auto;
		align-items: baseline;
		gap: 10px;
		text-align: left;
		padding: 15px 4px;
		border: 0;
		border-bottom: 1px solid var(--line);
		color: var(--parchment);
		background: transparent;
		letter-spacing: normal;
		text-transform: none;
		font-family: var(--font-body);
		font-size: 16px;
		cursor: pointer;
		transition: padding-left 180ms ease, color 180ms ease;
	}
	.entry:hover {
		padding-left: 12px;
		color: var(--amber);
		background: transparent;
		border-color: var(--line);
	}
	.idx {
		font-size: 10px;
		color: rgba(213, 201, 169, 0.4);
		letter-spacing: 0.16em;
	}
	.entry-label {
		font-family: var(--font-display);
		font-size: 22px;
	}
	.entry-meta {
		font-size: 9px;
		letter-spacing: 0.18em;
		color: rgba(213, 201, 169, 0.4);
	}
	.blurb {
		margin-top: 30px;
		max-width: 400px;
		color: rgba(213, 201, 169, 0.62);
		font-size: 13.5px;
		line-height: 1.7;
	}
	.bottom {
		font-size: 9px;
	}
	@media (max-width: 720px) {
		.top,
		.bottom {
			padding: 16px 18px;
		}
		.content {
			padding: 0 18px 30px;
		}
		.entry-meta {
			display: none;
		}
		.vignette {
			background: linear-gradient(0deg, rgba(10, 18, 24, 0.94) 0%, rgba(10, 18, 24, 0.55) 55%, rgba(10, 18, 24, 0.2));
		}
	}
</style>
