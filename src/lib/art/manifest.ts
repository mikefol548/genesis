/**
 * Art asset registry.
 *
 * Single source of truth for the external artwork expected by the engine.
 * Assets are optional: the renderer falls back to procedural drawing when a
 * key is absent. Paths follow docs/ART_ASSET_MANIFEST.md.
 */
import type { Biome } from '$lib/v2/contracts';

export type ArtCategory =
	| 'character'
	| 'background'
	| 'terrain'
	| 'foreground'
	| 'organism'
	| 'poi'
	| 'station'
	| 'instrument'
	| 'ui';

export interface ArtAsset {
	key: string;
	path: string;
	type: 'image' | 'spritesheet';
	width: number;
	height: number;
	/** Normalized anchor (0–1). */
	anchor?: { x: number; y: number };
	/** Pixel density of the source file (2 = @2x). */
	resolution?: number;
	/** Blocks the artistic acceptance if missing. */
	essential?: boolean;
	region?: Biome;
	category: ArtCategory;
}

// Opaque sky is WebP; transparent parallax layers are PNG-32.
const bg = (region: string, biome: Biome, layer: string): ArtAsset => {
	const ext = layer === 'sky' ? 'webp' : 'png';
	return {
	key: `bg.${biome}.${layer}`,
	path: `/art/backgrounds/${region}/${layer}.${ext}`,
	type: 'image',
	width: 3840,
	height: 2160,
	resolution: 1,
	essential: true,
	region: biome,
	category: 'background'
	};
};

const terrain = (region: string, biome: Biome, name: string, w = 512, h = 512): ArtAsset => ({
	key: `terrain.${biome}.${name}`,
	path: `/art/terrain/${region}/${name}.png`,
	type: 'image',
	width: w,
	height: h,
	resolution: 2,
	essential: ['ground-top', 'ground-body', 'rim'].includes(name),
	region: biome,
	category: 'terrain'
});

const poi = (region: string, biome: Biome, kind: string): ArtAsset => ({
	key: `poi.${biome}.${kind}`,
	path: `/art/poi/${region}/${kind}.png`,
	type: 'image',
	width: 512,
	height: 512,
	anchor: { x: 0.5, y: 1 },
	resolution: 2,
	essential: true,
	region: biome,
	category: 'poi'
});

const instrument = (name: string, essential = false): ArtAsset => ({
	key: `instrument.${name}`,
	path: `/art/instruments/${name}.png`,
	type: 'image',
	width: 128,
	height: 128,
	anchor: { x: 0.5, y: 0.5 },
	resolution: 2,
	essential,
	category: 'instrument'
});

const organism = (bodyPlan: string, part: string, w = 256, h = 256): ArtAsset => ({
	key: `organism.${bodyPlan}.${part}`,
	path: `/art/organisms/${bodyPlan}/${part}.png`,
	type: 'image',
	width: w,
	height: h,
	anchor: part.includes('glow') ? { x: 0.5, y: 0.5 } : { x: 0.5, y: 1 },
	resolution: 2,
	category: 'organism'
});

export const ART_MANIFEST: ArtAsset[] = [
	// Character
	{
		key: 'character.explorer',
		path: '/art/character/explorer/explorer.json',
		type: 'spritesheet',
		width: 768,
		height: 432,
		anchor: { x: 0.5, y: 1 },
		resolution: 1,
		essential: true,
		category: 'character'
	},
	instrument('helmet-lamp'),
	instrument('scanner'),
	instrument('seismometer', true),
	instrument('spectrometer', true),
	instrument('luminometer', true),
	instrument('bioassay', true),
	instrument('resonance-scanner', true),
	instrument('datapad'),

	// Backgrounds
	...(['sky', 'far', 'mid', 'ridge'] as const).flatMap((layer) => [
		bg('shallows', 'SHALLOWS', layer),
		bg('glass-terrace', 'GLASS_TERRACE', layer),
		bg('deep-gallery', 'DEEP_GALLERY', layer)
	]),
	{ key: 'bg.SHALLOWS.fog', path: '/art/backgrounds/shallows/fog.png', type: 'image', width: 2048, height: 512, resolution: 2, region: 'SHALLOWS', category: 'background' },

	// Terrain
	...(['SHALLOWS', 'GLASS_TERRACE', 'DEEP_GALLERY'] as const).flatMap((biome) => {
		const region = biome === 'SHALLOWS' ? 'shallows' : biome === 'GLASS_TERRACE' ? 'glass-terrace' : 'deep-gallery';
		return ['ground-top', 'ground-body', 'rim', 'pool', 'moss'].map((n) => terrain(region, biome, n, n === 'rim' ? 512 : 512, n === 'rim' ? 64 : 512));
	}),

	// Foreground
	{ key: 'foreground.SHALLOWS.reeds', path: '/art/foreground/shallows/reeds.png', type: 'image', width: 2048, height: 512, resolution: 2, region: 'SHALLOWS', category: 'foreground' },

	// POIs
	...(['shallows'] as const).flatMap((region) =>
		['station', 'veyrite', 'lithara', 'auralis', 'koru', 'fault'].map((kind) => poi(region, 'SHALLOWS', kind))
	),

	// Station
	{ key: 'station.dome', path: '/art/station/dome.png', type: 'image', width: 1024, height: 512, anchor: { x: 0.5, y: 1 }, resolution: 2, essential: true, category: 'station' },
	{ key: 'station.antenna', path: '/art/station/antenna.png', type: 'image', width: 128, height: 256, anchor: { x: 0.5, y: 1 }, resolution: 2, category: 'station' },
	{ key: 'station.beacon', path: '/art/station/beacon.png', type: 'image', width: 64, height: 64, anchor: { x: 0.5, y: 0.5 }, resolution: 2, category: 'station' },

	// Organisms
	...(['radial', 'stalk', 'crawler', 'filament', 'drift'] as const).flatMap((plan) => [
		organism(plan, plan === 'radial' ? 'core-radial-center' : plan === 'stalk' ? 'core-stalk-bulb' : plan === 'crawler' ? 'core-crawler-head' : plan === 'drift' ? 'core-drift-bell' : 'core-filament-node'),
		organism(plan, 'segment-01'),
		organism(plan, 'segment-02')
	]),
	...(['tendril', 'fin', 'spore', 'leg', 'frond'] as const).map((type) => organism('appendage', type)),
	organism('glow', 'organ-glow'),
	organism('glow', 'eye-glow'),

	// UI
	{ key: 'ui.title-hero', path: '/art/ui/title-hero.webp', type: 'image', width: 3840, height: 2160, anchor: { x: 0, y: 0 }, resolution: 1, essential: true, category: 'ui' },
	{ key: 'ui.frame-panel', path: '/art/ui/frame-panel.png', type: 'image', width: 256, height: 256, resolution: 2, category: 'ui' },
	{ key: 'ui.glyph-scan', path: '/art/ui/glyph-scan.png', type: 'image', width: 64, height: 64, resolution: 2, category: 'ui' }
];

export const ESSENTIAL_ASSETS = ART_MANIFEST.filter((a) => a.essential).map((a) => a.key);

export function assetByKey(key: string): ArtAsset | undefined {
	return ART_MANIFEST.find((a) => a.key === key);
}
