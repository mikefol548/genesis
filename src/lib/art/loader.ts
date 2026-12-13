/**
 * External art loader.
 *
 * Probes every asset declared in the manifest and loads the ones that exist.
 * Missing assets are reported, never fatal: the renderer keeps its procedural
 * fallback. Textures are owned by the global Pixi Assets cache; scenes must not
 * destroy them.
 */
import { Assets, type Spritesheet, type Texture } from 'pixi.js';
import { ART_MANIFEST, ESSENTIAL_ASSETS, type ArtAsset } from './manifest';

export interface ArtLibrary {
	textures: Map<string, Texture>;
	/** Character animations grouped from the explorer spritesheet. */
	animations: Record<string, Texture[]>;
	loaded: string[];
	missing: string[];
	essentialMissing: string[];
	get(key: string): Texture | undefined;
	has(key: string): boolean;
}

export function emptyArtLibrary(): ArtLibrary {
	return {
		textures: new Map(),
		animations: {},
		loaded: [],
		missing: ART_MANIFEST.map((a) => a.key),
		essentialMissing: [...ESSENTIAL_ASSETS],
		get: () => undefined,
		has: () => false
	};
}

/**
 * Optional delivery index written by the asset pipeline:
 * static/art/manifest.json → { "files": ["character.explorer", "bg.SHALLOWS.sky", …] }
 * Entries may be manifest keys or paths. When the index is absent, no asset is
 * probed: one request instead of one per asset.
 */
async function fetchDeliveryIndex(): Promise<Set<string> | null> {
	try {
		const res = await fetch('/art/manifest.json');
		if (!res.ok) return null;
		const data = (await res.json()) as { files?: string[]; assets?: string[] } | string[];
		const list = Array.isArray(data) ? data : (data.files ?? data.assets ?? []);
		return new Set(list);
	} catch {
		return null;
	}
}

/** HEAD probe: avoids noisy 404s for individual missing files. */
async function probe(url: string): Promise<boolean> {
	try {
		const res = await fetch(url, { method: 'HEAD' });
		if (!res.ok) return false;
		const type = (res.headers.get('content-type') ?? '').toLowerCase();
		return type.startsWith('image/') || type.includes('json');
	} catch {
		return false;
	}
}

function groupAnimations(sheet: Spritesheet): Record<string, Texture[]> {
	const groups: Record<string, Texture[]> = {};
	for (const [name, texture] of Object.entries(sheet.textures)) {
		const match = name.match(/explorer\/([a-z0-9-]+)\//i);
		if (!match) continue;
		(groups[match[1]] ??= []).push(texture);
	}
	for (const key of Object.keys(groups)) {
		groups[key].sort((a, b) => (a.label ?? '').localeCompare(b.label ?? '', undefined, { numeric: true }));
	}
	return groups;
}

async function loadOne(asset: ArtAsset, library: ArtLibrary): Promise<void> {
	if (!(await probe(asset.path))) {
		library.missing.push(asset.key);
		return;
	}
	Assets.add({ alias: asset.key, src: asset.path });
	const loaded = await Assets.load<Texture | Spritesheet>(asset.key);
	if (asset.type === 'spritesheet' && loaded && 'textures' in loaded) {
		const sheet = loaded as Spritesheet;
		Object.assign(library.animations, groupAnimations(sheet));
		for (const [name, texture] of Object.entries(sheet.textures)) {
			library.textures.set(`${asset.key}:${name}`, texture);
		}
	} else if (loaded) {
		library.textures.set(asset.key, loaded as Texture);
	}
	library.loaded.push(asset.key);
}

let cached: Promise<ArtLibrary> | null = null;

/** Load all available artwork once per browser session. Never throws. */
export function loadArt(): Promise<ArtLibrary> {
	if (cached) return cached;
	if (typeof window === 'undefined') return Promise.resolve(emptyArtLibrary());
	cached = (async () => {
		const library: ArtLibrary = {
			textures: new Map(),
			animations: {},
			loaded: [],
			missing: [],
			essentialMissing: [],
			get(key: string) {
				return library.textures.get(key);
			},
			has(key: string) {
				return library.textures.has(key);
			}
		};
		const essential = new Set(ESSENTIAL_ASSETS);
		const delivered = await fetchDeliveryIndex();
		for (const asset of ART_MANIFEST) {
			const isDelivered = delivered ? delivered.has(asset.key) || delivered.has(asset.path) : false;
			if (!isDelivered) {
				library.missing.push(asset.key);
				continue;
			}
			try {
				await loadOne(asset, library);
			} catch (err) {
				console.warn(`[art] failed to load ${asset.key}`, err);
				library.missing.push(asset.key);
			}
		}
		library.essentialMissing = library.missing.filter((key) => essential.has(key));
		console.info(
			`[art] ${library.loaded.length} loaded, ${library.missing.length} missing` +
				(library.essentialMissing.length ? ` (${library.essentialMissing.length} essential missing)` : '')
		);
		return library;
	})();
	return cached;
}
