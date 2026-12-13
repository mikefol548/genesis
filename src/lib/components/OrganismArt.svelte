<script lang="ts">
	let { kind, size = 180 }: { kind: 'LITHARA' | 'AURALIS' | 'KORU' | 'VEYRITE'; size?: number } = $props();
</script>

{#if kind === 'VEYRITE'}
	<svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Veyrite crystal cluster">
		<ellipse cx="100" cy="172" rx="66" ry="12" fill="#0a1218" opacity="0.8" />
		<polygon points="70,172 86,52 104,172" fill="#77a99a" opacity="0.5" />
		<polygon points="96,172 118,24 140,172" fill="#a9d3c4" opacity="0.38" />
		<polygon points="46,172 60,96 76,172" fill="#244a4b" opacity="0.9" />
		<polygon points="128,172 146,84 162,172" fill="#244a4b" opacity="0.8" />
		<polygon points="96,172 118,24 140,172" fill="none" stroke="#d5c9a9" stroke-opacity="0.35" />
		<polygon points="70,172 86,52 104,172" fill="none" stroke="#d5c9a9" stroke-opacity="0.25" />
		<line x1="118" y1="24" x2="118" y2="172" stroke="#d5c9a9" stroke-opacity="0.18" />
		<circle cx="118" cy="24" r="2.6" fill="#d68b53" opacity="0.8" />
	</svg>
{:else if kind === 'LITHARA'}
	<svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Lithara biofilm on mineral substrate">
		<ellipse cx="100" cy="172" rx="70" ry="12" fill="#0a1218" opacity="0.8" />
		<polygon points="40,168 58,120 88,132 104,110 130,128 158,164" fill="#244a4b" opacity="0.9" />
		<path d="M52 154 C 70 130 84 148 96 126 C 108 108 122 132 146 148 C 132 158 118 150 104 160 C 88 168 70 158 52 154 Z" fill="#a35f3d" opacity="0.55" />
		<path d="M60 150 C 76 134 88 146 100 130 C 110 118 120 136 138 148" fill="none" stroke="#d68b53" stroke-opacity="0.6" stroke-width="1.6" />
		{#each [[70, 140, 4], [84, 132, 3], [96, 146, 5], [110, 128, 3.6], [122, 142, 4.6], [134, 136, 3], [104, 118, 2.6]] as [x, y, r]}
			<circle cx={x} cy={y} r={r} fill="#d68b53" opacity="0.5" />
			<circle cx={x} cy={y} r={r * 0.4} fill="#d5c9a9" opacity="0.6" />
		{/each}
		<path d="M56 160 L150 160" stroke="#77a99a" stroke-opacity="0.3" stroke-dasharray="2 4" />
	</svg>
{:else if kind === 'AURALIS'}
	<svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Auralis, a luminous organism with deep roots">
		<defs>
			<radialGradient id="auralisGlow" cx="50%" cy="50%" r="50%">
				<stop offset="0%" stop-color="#a9e4d2" stop-opacity="0.7" />
				<stop offset="100%" stop-color="#77a99a" stop-opacity="0" />
			</radialGradient>
		</defs>
		<ellipse cx="100" cy="172" rx="66" ry="12" fill="#0a1218" opacity="0.8" />
		<circle cx="100" cy="72" r="58" fill="url(#auralisGlow)" />
		<path d="M100 176 C 96 140 106 118 100 96 C 96 78 104 64 100 46" fill="none" stroke="#77a99a" stroke-opacity="0.8" stroke-width="2.4" />
		<path d="M100 176 C 108 150 94 132 102 112 C 108 96 96 82 102 66" fill="none" stroke="#77a99a" stroke-opacity="0.45" stroke-width="1.4" />
		<path d="M100 170 C 86 166 80 154 72 150 M100 160 C 116 156 122 144 130 140 M100 148 C 88 142 84 130 76 126" fill="none" stroke="#77a99a" stroke-opacity="0.35" stroke-width="1.1" />
		<ellipse cx="100" cy="44" rx="13" ry="19" fill="#a9e4d2" opacity="0.35" />
		<ellipse cx="100" cy="44" rx="7" ry="11" fill="#d8fff2" opacity="0.5" />
		<circle cx="100" cy="40" r="3" fill="#ffffff" opacity="0.8" />
		<path d="M100 176 C 94 184 90 186 84 190 M100 176 C 106 184 110 186 116 190" stroke="#244a4b" stroke-width="1.6" fill="none" />
	</svg>
{:else}
	<svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Koru, a mobile plated herbivore">
		<ellipse cx="100" cy="172" rx="66" ry="12" fill="#0a1218" opacity="0.8" />
		<path d="M44 128 C 52 104 78 92 108 94 C 132 96 150 106 158 124 C 146 136 128 142 100 142 C 72 142 54 138 44 128 Z" fill="#2b3f3a" />
		<path d="M108 94 C 118 82 134 80 144 88 C 152 94 152 104 146 110 C 136 116 122 112 114 104 Z" fill="#35514a" />
		<circle cx="138" cy="92" r="3.4" fill="#d68b53" />
		<circle cx="138" cy="92" r="1.2" fill="#111d25" />
		{#each [0, 1, 2, 3, 4] as i}
			<path d={`M${62 + i * 16} 104 l 8 14 l -16 0 z`} fill="#244a4b" opacity="0.9" />
		{/each}
		<path d="M56 138 L48 158 M76 140 L72 160 M120 140 L124 160 M144 136 L152 156" stroke="#2b3f3a" stroke-width="4" stroke-linecap="round" />
		<path d="M44 128 C 34 124 28 116 26 106" stroke="#2b3f3a" stroke-width="3" fill="none" />
		<path d="M100 142 C 98 150 102 154 100 160" stroke="#35514a" stroke-width="1.4" fill="none" />
	</svg>
{/if}
