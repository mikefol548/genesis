<script lang="ts">
	import { i18n } from '$lib/i18n/locale.svelte';
	import type { MissionState } from '$lib/game/mission';

	let { mission, open = false, onopen }: { mission: MissionState; open?: boolean; onopen?: () => void } = $props();
</script>

<button class="tracker panel" onclick={onopen} aria-label={i18n.t('mission.open')}>
	<div class="head">
		<span class="label">{i18n.t('mission.title')}</span>
		<span class="count mono">{mission.doneCount}/{mission.steps.length}</span>
	</div>
	<div class="bar"><span style={`width:${(mission.doneCount / mission.steps.length) * 100}%`}></span></div>
	{#if mission.completed}
		<p class="current done">{i18n.t('mission.done')}</p>
	{:else if mission.current}
		<p class="next mono">{i18n.t('mission.next')}</p>
		<p class="current">{i18n.t(mission.current.labelKey)}</p>
	{/if}
</button>

<style>
	.tracker {
		position: absolute;
		top: 92px;
		left: 26px;
		width: 300px;
		padding: 12px 14px;
		display: grid;
		gap: 7px;
		text-align: left;
		text-transform: none;
		letter-spacing: normal;
		font-family: var(--font-body);
		background: rgba(10, 19, 24, 0.8);
		z-index: 5;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
	}
	.count {
		font-size: 9px;
		color: var(--mineral);
	}
	.bar {
		height: 2px;
		background: rgba(213, 201, 169, 0.15);
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--amber);
		transition: width 300ms ease;
	}
	.next {
		font-size: 8px;
		letter-spacing: 0.2em;
		color: rgba(213, 201, 169, 0.4);
		margin: 2px 0 0;
	}
	.current {
		font-family: var(--font-display);
		font-size: 17px;
		line-height: 1.25;
		color: var(--parchment);
		margin: 0;
	}
	.current.done {
		color: var(--amber);
		font-style: italic;
	}
	@media (max-width: 860px) {
		.tracker {
			top: 118px;
			left: 16px;
			width: calc(100vw - 32px);
		}
	}
</style>
