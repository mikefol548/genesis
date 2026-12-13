<script lang="ts">
	import type { SpeciesMorphology } from '$lib/v2/contracts';

	let { morphology, size = 120 }: { morphology: SpeciesMorphology; size?: number } = $props();

	const hue = $derived(morphology.hue * 360);
	const body = $derived(`hsl(${hue} 32% 42%)`);
	const light = $derived(`hsl(${hue} 40% 62%)`);
	const glow = $derived(`hsl(${hue + 20} 55% 70%)`);
	const symmetry = $derived(Math.max(1, Math.min(9, morphology.symmetry)));
	const segments = $derived(Math.max(1, Math.min(14, morphology.segments)));
	const scale = $derived(0.5 + Math.min(1, morphology.sizeCm / 160));
</script>

<svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Espèce {morphology.bodyPlan}">
	<ellipse cx="100" cy="178" rx={52 * scale + 14} ry="8" fill="#081116" opacity="0.7" />
	{#if morphology.glow > 0.2}
		<circle cx="100" cy="100" r={40 + morphology.glow * 30} fill={glow} opacity={0.06 + morphology.glow * 0.08} />
	{/if}

	{#if morphology.bodyPlan === 'radial'}
		<g transform="translate(100 108) scale({scale})">
			{#each Array.from({ length: symmetry }) as _, i}
				{@const a = (i / symmetry) * Math.PI * 2}
				<path
					d={`M0 0 C ${Math.cos(a - 0.3) * 34} ${Math.sin(a - 0.3) * 34}, ${Math.cos(a - 0.12) * 52} ${Math.sin(a - 0.12) * 52}, ${Math.cos(a) * 62} ${Math.sin(a) * 62} C ${Math.cos(a + 0.12) * 52} ${Math.sin(a + 0.12) * 52}, ${Math.cos(a + 0.3) * 34} ${Math.sin(a + 0.3) * 34}, 0 0 Z`}
					fill={body}
					opacity={0.5 + (i % 3) * 0.12}
				/>
			{/each}
			<circle r="16" fill={light} opacity="0.7" />
			<circle r="7" fill={glow} opacity="0.8" />
		</g>
	{:else if morphology.bodyPlan === 'stalk'}
		<g transform="translate(100 170) scale({scale})">
			<path d="M0 0 C -6 -40, 10 -68, 0 -104" fill="none" stroke={body} stroke-width="5" stroke-linecap="round" />
			<path d="M0 0 C 8 -30, -8 -52, 4 -82" fill="none" stroke={light} stroke-width="2" opacity="0.6" />
			{#each Array.from({ length: morphology.appendages[0]?.count ?? 2 }) as _, i}
				{@const side = i % 2 === 0 ? 1 : -1}
				<path d={`M0 ${-40 - i * 8} C ${side * 18} ${-48 - i * 8}, ${side * 26} ${-58 - i * 8}, ${side * 34} ${-70 - i * 8}`} fill="none" stroke={light} stroke-width="2" opacity="0.55" />
			{/each}
			<ellipse cx="0" cy="-112" rx="13" ry="19" fill={light} opacity="0.5" />
			<ellipse cx="0" cy="-112" rx="7" ry="11" fill={glow} opacity={0.5 + morphology.glow * 0.4} />
		</g>
	{:else if morphology.bodyPlan === 'crawler'}
		<g transform="translate(100 128) scale({scale})">
			{#each Array.from({ length: segments }) as _, i}
				{@const x = -46 + i * (92 / Math.max(1, segments - 1))}
				<ellipse cx={x} cy={-6 - Math.sin(i * 0.9) * 6} rx={12 - i * 0.3} ry={9 + Math.sin(i) * 2} fill={body} opacity={0.75 + (i % 2) * 0.15} />
			{/each}
			<ellipse cx="52" cy="-16" rx="13" ry="10" fill={light} />
			<circle cx="58" cy="-18" r="3" fill="#111d25" />
			<circle cx="59" cy="-19" r="1" fill={glow} />
			{#each Array.from({ length: morphology.appendages[0]?.count ?? 4 }) as _, i}
				{@const x = -30 + i * 14}
				<path d={`M${x} 2 C ${x - 3} 14, ${x + 5} 18, ${x + 2} 28`} fill="none" stroke={body} stroke-width="3" stroke-linecap="round" />
			{/each}
		</g>
	{:else if morphology.bodyPlan === 'filament'}
		<g transform="translate(100 168) scale({scale})">
			{#each Array.from({ length: Math.max(2, Math.min(6, segments)) }) as _, i}
				{@const x = -30 + i * 12}
				<path d={`M${x} 0 C ${x - 12} -36, ${x + 14} -62, ${x - 4} -${86 + i * 7}`} fill="none" stroke={body} stroke-width={2.4 - i * 0.15} opacity="0.7" />
				<circle cx={x - 4} cy={-86 - i * 7} r="3.2" fill={glow} opacity="0.7" />
			{/each}
		</g>
	{:else}
		<g transform="translate(100 100) scale({scale})">
			<path d="M-38 -18 C -38 -52, 38 -52, 38 -18 C 30 -4, 14 2, 0 2 C -14 2, -30 -4, -38 -18 Z" fill={light} opacity="0.42" />
			<path d="M-38 -18 C -38 -52, 38 -52, 38 -18" fill="none" stroke={glow} stroke-width="1.6" opacity="0.7" />
			{#each Array.from({ length: Math.max(3, morphology.appendages[0]?.count ?? 4) }) as _, i}
				{@const x = -24 + i * 12}
				<path d={`M${x} 0 C ${x - 8} 24, ${x + 10} 38, ${x - 2} ${54 + (i % 3) * 8}`} fill="none" stroke={body} stroke-width="1.5" opacity="0.6" />
			{/each}
			<circle cx="0" cy="-26" r="5" fill={glow} opacity={0.5 + morphology.glow * 0.4} />
		</g>
	{/if}
</svg>
