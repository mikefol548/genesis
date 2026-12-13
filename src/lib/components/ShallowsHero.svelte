<script lang="ts">
	/** Original procedural-vector hero illustration of the Resonant Basin. */
	let { class: className = '' }: { class?: string } = $props();
	const stars = Array.from({ length: 70 }, (_, i) => ({
		x: (i * 197.3) % 1600,
		y: (i * 83.7) % 420,
		r: 0.4 + ((i * 37) % 10) / 12,
		o: 0.15 + ((i * 53) % 60) / 100
	}));
</script>

<svg class={className} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The Resonant Basin of Veyra at dusk">
	<defs>
		<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#0a1218" />
			<stop offset="42%" stop-color="#111d25" />
			<stop offset="72%" stop-color="#1b3a3c" />
			<stop offset="100%" stop-color="#244a4b" />
		</linearGradient>
		<linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#244a4b" stop-opacity="0.9" />
			<stop offset="55%" stop-color="#173234" />
			<stop offset="100%" stop-color="#0a1218" />
		</linearGradient>
		<linearGradient id="ridgeFar" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#1d3b3d" />
			<stop offset="100%" stop-color="#152b2d" />
		</linearGradient>
		<linearGradient id="ridgeMid" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#16302f" />
			<stop offset="100%" stop-color="#0f2226" />
		</linearGradient>
		<linearGradient id="ridgeNear" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#0d1b20" />
			<stop offset="100%" stop-color="#081116" />
		</linearGradient>
		<linearGradient id="crystal" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0%" stop-color="#a9d3c4" stop-opacity="0.85" />
			<stop offset="45%" stop-color="#77a99a" stop-opacity="0.6" />
			<stop offset="100%" stop-color="#244a4b" stop-opacity="0.35" />
		</linearGradient>
		<linearGradient id="crystalAmber" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0%" stop-color="#d68b53" stop-opacity="0.8" />
			<stop offset="100%" stop-color="#a35f3d" stop-opacity="0.2" />
		</linearGradient>
		<radialGradient id="glow" cx="50%" cy="50%" r="50%">
			<stop offset="0%" stop-color="#a9e4d2" stop-opacity="0.55" />
			<stop offset="45%" stop-color="#77a99a" stop-opacity="0.18" />
			<stop offset="100%" stop-color="#77a99a" stop-opacity="0" />
		</radialGradient>
		<radialGradient id="glowAmber" cx="50%" cy="50%" r="50%">
			<stop offset="0%" stop-color="#d68b53" stop-opacity="0.5" />
			<stop offset="100%" stop-color="#d68b53" stop-opacity="0" />
		</radialGradient>
		<linearGradient id="fog" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0%" stop-color="#77a99a" stop-opacity="0" />
			<stop offset="50%" stop-color="#77a99a" stop-opacity="0.08" />
			<stop offset="100%" stop-color="#77a99a" stop-opacity="0" />
		</linearGradient>
		<filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
			<feGaussianBlur stdDeviation="6" />
		</filter>
	</defs>

	<!-- sky -->
	<rect width="1600" height="900" fill="url(#sky)" />

	<!-- stars -->
	{#each stars as s}
		<circle cx={s.x} cy={s.y} r={s.r} fill="#d5c9a9" opacity={s.o} />
	{/each}

	<!-- far moon -->
	<circle cx="1210" cy="190" r="86" fill="#d5c9a9" opacity="0.045" />
	<circle cx="1210" cy="190" r="86" fill="none" stroke="#d5c9a9" stroke-opacity="0.08" />

	<!-- distant ridges -->
	<path d="M0 470 L120 430 L210 452 L330 398 L430 438 L540 392 L640 440 L760 404 L880 446 L1010 402 L1120 442 L1240 400 L1360 440 L1470 408 L1600 448 L1600 560 L0 560 Z" fill="url(#ridgeFar)" opacity="0.85" />
	<path d="M0 520 L90 486 L190 510 L300 468 L400 506 L520 462 L640 508 L760 470 L880 512 L1000 468 L1120 508 L1240 474 L1360 512 L1480 480 L1600 516 L1600 640 L0 640 Z" fill="url(#ridgeMid)" opacity="0.9" />

	<!-- fog band -->
	<rect x="0" y="500" width="1600" height="90" fill="url(#fog)" filter="url(#soft)" />

	<!-- water -->
	<rect x="0" y="560" width="1600" height="340" fill="url(#water)" />
	<g stroke="#77a99a" stroke-opacity="0.09">
		<path d="M120 640 Q 200 634 280 640 T 440 640" fill="none" />
		<path d="M700 690 Q 790 683 880 690 T 1060 690" fill="none" />
		<path d="M1080 760 Q 1180 752 1280 760 T 1480 760" fill="none" />
		<path d="M200 800 Q 300 792 400 800 T 600 800" fill="none" />
	</g>

	<!-- crystal spires -->
	<g>
		<polygon points="560,560 590,330 618,560" fill="url(#crystal)" opacity="0.7" />
		<polygon points="612,560 636,392 662,560" fill="url(#crystal)" opacity="0.5" />
		<polygon points="520,560 544,420 566,560" fill="url(#crystal)" opacity="0.4" />
		<polygon points="938,560 972,300 1008,560" fill="url(#crystal)" opacity="0.65" />
		<polygon points="1000,560 1026,380 1052,560" fill="url(#crystal)" opacity="0.45" />
		<polygon points="898,560 918,438 936,560" fill="url(#crystal)" opacity="0.35" />
		<polygon points="360,560 382,470 402,560" fill="url(#crystalAmber)" opacity="0.35" />
	</g>

	<!-- auralis glow stalks -->
	<g>
		<ellipse cx="330" cy="560" rx="110" ry="60" fill="url(#glow)" />
		<path d="M330 560 C 324 520 336 494 330 470" stroke="#a9e4d2" stroke-opacity="0.55" fill="none" stroke-width="2" />
		<path d="M330 470 C 322 452 338 440 330 424" stroke="#a9e4d2" stroke-opacity="0.4" fill="none" stroke-width="1.4" />
		<circle cx="330" cy="424" r="4" fill="#a9e4d2" opacity="0.7" />
		<ellipse cx="780" cy="560" rx="90" ry="50" fill="url(#glow)" />
		<path d="M780 560 C 774 528 786 506 780 486" stroke="#a9e4d2" stroke-opacity="0.5" fill="none" stroke-width="1.8" />
		<circle cx="780" cy="486" r="3.4" fill="#a9e4d2" opacity="0.65" />
		<ellipse cx="1180" cy="560" rx="120" ry="55" fill="url(#glowAmber)" />
		<path d="M1180 560 C 1174 536 1186 520 1180 502" stroke="#d68b53" stroke-opacity="0.4" fill="none" stroke-width="1.6" />
		<circle cx="1180" cy="502" r="3" fill="#d68b53" opacity="0.6" />
	</g>

	<!-- near ridge / foreground shelf -->
	<path d="M0 620 L140 596 L280 618 L420 590 L560 620 L700 592 L840 620 L980 594 L1120 618 L1260 590 L1400 616 L1540 596 L1600 608 L1600 900 L0 900 Z" fill="url(#ridgeNear)" />
	<path d="M0 660 L180 640 L340 660 L500 636 L680 662 L860 638 L1040 662 L1220 638 L1400 662 L1600 640 L1600 900 L0 900 Z" fill="#081116" opacity="0.85" />

	<!-- foreground reeds -->
	<g stroke="#244a4b" stroke-opacity="0.8" stroke-width="1.6" fill="none">
		<path d="M80 900 C 84 820 76 790 88 740" />
		<path d="M110 900 C 106 830 118 796 108 756" />
		<path d="M1460 900 C 1456 826 1468 792 1458 748" />
		<path d="M1500 900 C 1504 830 1494 800 1506 760" />
	</g>

	<!-- floating motes -->
	<g fill="#d5c9a9">
		<circle cx="410" cy="640" r="1.6" opacity="0.35" />
		<circle cx="720" cy="600" r="1.2" opacity="0.3" />
		<circle cx="980" cy="660" r="1.8" opacity="0.25" />
		<circle cx="1280" cy="620" r="1.3" opacity="0.3" />
		<circle cx="220" cy="700" r="1.1" opacity="0.2" />
		<circle cx="1340" cy="700" r="1.5" opacity="0.22" />
	</g>

	<!-- vignette -->
	<rect width="1600" height="900" fill="none" stroke="#000" stroke-opacity="0.25" stroke-width="60" />
</svg>
