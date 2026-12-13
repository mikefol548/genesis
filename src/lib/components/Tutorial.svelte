<script lang="ts">
	import { i18n } from '$lib/i18n/locale.svelte';

	let { onclose }: { onclose: () => void } = $props();
	let step = $state(0);
	const slides = $derived([
		{ key: 'tutorial.move', title: i18n.t('tutorial.title') },
		{ key: 'tutorial.interact', title: i18n.t('nav.expedition') },
		{ key: 'tutorial.datapad', title: i18n.t('datapad.title') }
	]);
	const last = $derived(step === slides.length - 1);
</script>

<div class="tutorial-scrim">
	<div class="tutorial panel" role="dialog" aria-modal="true" aria-label={i18n.t('tutorial.title')}>
		<div class="index mono">{String(step + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</div>
		<h2>{slides[step].title}</h2>
		<p>{i18n.t(slides[step].key)}</p>
		<div class="actions">
			<button onclick={onclose}>{i18n.t('tutorial.skip')}</button>
			{#if !last}
				<button class="primary" onclick={() => (step += 1)}>{i18n.t('tutorial.next')}</button>
			{:else}
				<button class="primary" onclick={onclose}>{i18n.t('tutorial.skip')}</button>
			{/if}
		</div>
	</div>
</div>

<style>
	.tutorial-scrim {
		position: fixed;
		inset: 0;
		background: rgba(5, 10, 13, 0.6);
		z-index: 70;
		display: grid;
		place-items: center;
		padding: 20px;
	}
	.tutorial {
		width: min(460px, 100%);
		padding: 26px;
		display: grid;
		gap: 12px;
		background: rgba(12, 22, 28, 0.98);
	}
	.index {
		font-size: 9px;
		letter-spacing: 0.2em;
		color: var(--mineral);
	}
	h2 {
		font-size: 34px;
		line-height: 1.05;
	}
	p {
		margin: 0;
		font-size: 15px;
		color: rgba(213, 201, 169, 0.75);
		line-height: 1.6;
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 10px;
		margin-top: 8px;
	}
</style>
