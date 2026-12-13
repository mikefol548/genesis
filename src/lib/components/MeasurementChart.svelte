<script lang="ts">
	import { i18n } from '$lib/i18n/locale.svelte';

	export interface ChartPoint {
		x: number;
		y: number;
		label?: string;
	}

	let {
		points = [],
		xLabel = '',
		yLabel = '',
		kind = 'line',
		height = 230
	}: { points?: ChartPoint[]; xLabel?: string; yLabel?: string; kind?: 'line' | 'bar'; height?: number } = $props();

	const W = 560;
	const pad = { l: 56, r: 18, t: 18, b: 38 };

	const maxX = $derived(Math.max(1, ...points.map((p) => p.x)));
	const minX = $derived(Math.min(0, ...points.map((p) => p.x)));
	const maxY = $derived(Math.max(1e-6, ...points.map((p) => p.y)) * 1.12);
	const plotW = $derived(W - pad.l - pad.r);
	const plotH = $derived(height - pad.t - pad.b);

	function sx(x: number): number {
		return pad.l + ((x - minX) / (maxX - minX || 1)) * plotW;
	}
	function sy(y: number): number {
		return pad.t + plotH - (y / maxY) * plotH;
	}
	const sorted = $derived([...points].sort((a, b) => a.x - b.x));
	const path = $derived(sorted.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`).join(' '));
	const yTicks = $derived([0, 0.25, 0.5, 0.75, 1].map((f) => f * maxY));
</script>

<div class="chart">
	{#if points.length === 0}
		<div class="empty mono">{i18n.current === 'fr' ? 'AUCUNE MESURE · LANCEZ UNE EXPÉRIENCE' : 'NO MEASUREMENTS YET · RUN AN EXPERIMENT'}</div>
	{:else}
		<svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`${yLabel} by ${xLabel}`}>
			<!-- grid -->
			{#each yTicks as t}
				<line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="#d5c9a9" stroke-opacity="0.08" />
				<text x={pad.l - 8} y={sy(t) + 3} text-anchor="end" font-family="JetBrains Mono, monospace" font-size="8" fill="#d5c9a9" fill-opacity="0.4">
					{t >= 100 ? t.toFixed(0) : t.toFixed(2)}
				</text>
			{/each}
			<line x1={pad.l} x2={pad.l} y1={pad.t} y2={pad.t + plotH} stroke="#d5c9a9" stroke-opacity="0.25" />
			<line x1={pad.l} x2={W - pad.r} y1={pad.t + plotH} y2={pad.t + plotH} stroke="#d5c9a9" stroke-opacity="0.25" />

			{#if kind === 'bar'}
				{#each sorted as p, i}
					{@const bw = Math.max(8, plotW / sorted.length - 10)}
					{@const x = pad.l + (i + 0.5) * (plotW / sorted.length) - bw / 2}
					{@const zero = pad.t + plotH}
					{@const top = Math.min(sy(p.y), zero)}
					<rect x={x} y={top} width={bw} height={Math.max(1, Math.abs(zero - sy(p.y)))} fill={p.y < 0 ? '#a35f3d' : '#d68b53'} fill-opacity="0.55" stroke={p.y < 0 ? '#a35f3d' : '#d68b53'} stroke-opacity="0.8" />
					{#if p.y < 0}
						<text x={x + bw / 2} y={zero + 20} text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7" fill="#a35f3d">{p.y.toFixed(2)}</text>
					{/if}
					<text x={x + bw / 2} y={pad.t + plotH + 14} text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7.5" fill="#d5c9a9" fill-opacity="0.55">
						{p.label ?? p.x}
					</text>
				{/each}
			{:else}
				<path d={path} fill="none" stroke="#77a99a" stroke-width="1.6" stroke-linejoin="round" />
				{#each sorted as p}
					<circle cx={sx(p.x)} cy={sy(p.y)} r="3.2" fill="#111d25" stroke="#d5c9a9" stroke-opacity="0.8" />
				{/each}
				{#each [minX, (minX + maxX) / 2, maxX] as t}
					<text x={sx(t)} y={height - 10} text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8" fill="#d5c9a9" fill-opacity="0.4">
						{t.toFixed(1)}
					</text>
				{/each}
			{/if}

			<text x={W / 2} y={height - 1} text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8" fill="#d5c9a9" fill-opacity="0.35" letter-spacing="2">
				{xLabel}
			</text>
			<text x="10" y={pad.t + 4} font-family="JetBrains Mono, monospace" font-size="8" fill="#d5c9a9" fill-opacity="0.35" transform={`rotate(-90 10 ${pad.t + 4})`}>
				{yLabel}
			</text>
		</svg>
	{/if}
</div>

<style>
	.chart {
		border: 1px solid var(--line);
		background: rgba(10, 18, 24, 0.6);
		padding: 10px 8px 4px;
	}
	svg {
		width: 100%;
		height: auto;
		display: block;
	}
	.empty {
		height: 120px;
		display: grid;
		place-content: center;
		font-size: 9px;
		letter-spacing: 0.18em;
		color: rgba(213, 201, 169, 0.35);
	}
</style>
