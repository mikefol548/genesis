<script lang="ts">
	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import { game } from '$lib/game/store.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	$effect(() => {
		const message = game.message;
		if (!message) return;
		const timer = setTimeout(() => {
			if (game.message === message) game.message = null;
		}, 6500);
		return () => clearTimeout(timer);
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Genesis — Discover the Unknown</title>
	<meta
		name="description"
		content="A scientific exploration game on the alien world of Veyra. Observe, experiment, discover."
	/>
</svelte:head>

{@render children()}

{#if game.message}
	<div class="toast {game.message.kind}" role="status">
		<span>{game.message.text}</span>
		<button class="dismiss" onclick={() => (game.message = null)} aria-label="Dismiss">×</button>
	</div>
{/if}

<style>
	.toast {
		position: fixed;
		left: 50%;
		bottom: 24px;
		transform: translateX(-50%);
		z-index: 60;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 10px 16px;
		background: rgba(12, 22, 28, 0.97);
		border: 1px solid var(--line-strong);
		font-family: var(--font-mono);
		font-size: 11px;
		max-width: min(680px, calc(100vw - 40px));
		box-shadow: 0 8px 30px rgba(0, 0, 0, 0.35);
	}
	.toast.success {
		border-color: rgba(119, 169, 154, 0.6);
	}
	.toast.error {
		border-color: rgba(214, 139, 83, 0.7);
		color: var(--amber);
	}
	.dismiss {
		border: 0;
		padding: 0 4px;
		color: inherit;
		font-size: 14px;
	}
</style>
