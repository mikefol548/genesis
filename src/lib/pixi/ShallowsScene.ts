/**
 * PixiJS 8 side-scrolling exploration scene for The Shallows.
 *
 * A traversable world: an explorer walks/jumps across a continuous terrain,
 * the camera follows, background layers parallax, organisms animate, and
 * points of interest become interactive when the explorer is close enough.
 *
 * Browser-only. ShallowsCanvas owns the lifecycle and always destroys the
 * application, listeners and display tree on unmount.
 */
import { AnimatedSprite, Application, Container, Graphics, Sprite, Text } from 'pixi.js';
import type { DiscoveryState, PoiKind, PointOfInterest } from '$lib/domain/types';
import { noise01 } from '$lib/sim/rng';
import { GENESIS_SEED } from '$lib/sim/world';
import type { RegionDefinition, SpeciesMorphology } from '$lib/v2/contracts';
import type { ArtLibrary } from '$lib/art/loader';

const H = 900;
const WORLD_WIDTH = 4600;
const DESIGN_HEIGHT = 900;

export const TERRAIN_BASE = 640;

/** Deterministic ground profile of the Shallows. */
export function groundY(x: number): number {
	return (
		TERRAIN_BASE +
		46 * Math.sin(x * 0.0013) +
		22 * Math.sin(x * 0.0041 + 1.7) +
		9 * Math.sin(x * 0.011 + 0.4)
	);
}

const REGION_ACCENTS: Record<string, number> = {
	SHALLOWS: 0x77a99a,
	GLASS_TERRACE: 0x9fb6c9,
	DEEP_GALLERY: 0x6fae9f
};

const COLORS = {
	void: 0x111d25,
	voidDeep: 0x0a1218,
	deepTeal: 0x244a4b,
	mineral: 0x77a99a,
	parchment: 0xd5c9a9,
	amber: 0xd68b53,
	rust: 0xa35f3d
};

export interface SceneCallbacks {
	onSelect: (poiId: string) => void;
	onNearby: (poiId: string | null) => void;
}

interface PoiView {
	poi: PointOfInterest;
	container: Container;
	ring: Graphics;
	label: Text;
	glow: Graphics;
	phase: number;
	kind: PoiKind;
}

interface Mote {
	g: Graphics;
	vx: number;
	vy: number;
	baseAlpha: number;
	phase: number;
}

interface Plant {
	container: Container;
	phase: number;
	stiffness: number;
}

export class ShallowsScene {
	private app: Application;
	private host: HTMLElement;
	private callbacks: SceneCallbacks;
	private destroyed = false;

	private skyLayer = new Container();
	private farLayer = new Container();
	private midLayer = new Container();
	private ridgeLayer = new Container();
	private worldLayer = new Container();
	private frontLayer = new Container();
	private motesLayer = new Container();
	private poiLayer = new Container();
	private plantsLayer = new Container();
	private playerLayer = new Container();

	private player = { x: 260, y: TERRAIN_BASE, vx: 0, vy: 0, facing: 1, grounded: true, walk: 0 };
	private playerArt = new Graphics();
	private keys = new Set<string>();
	private cameraX = 0;
	private nearby: string | null = null;
	private selected: string | null = null;
	private states: Record<string, DiscoveryState> = {};
	private scanner = false;
	private inputEnabled = true;
	private time = 0;
	private views = new Map<string, PoiView>();
	private plants: Plant[] = [];
	private motes: Mote[] = [];
	private auralisViews: { view: PoiView; bulb: Graphics }[] = [];
	private koruViews: { view: PoiView; direction: number; originX: number }[] = [];
	private scale = 1;
	private names: Record<string, string> = {};
	private region: RegionDefinition | undefined;
	private terrain = { amplitude: 46, frequency: 0.0013, base: TERRAIN_BASE };
	private accent = COLORS.mineral;
	private speciesMorphology: Record<string, SpeciesMorphology> = {};
	private art: ArtLibrary | undefined;
	private explorerSprite: AnimatedSprite | null = null;
	private explorerAnimation = '';

	private constructor(
		app: Application,
		host: HTMLElement,
		pois: PointOfInterest[],
		callbacks: SceneCallbacks,
		region?: RegionDefinition,
		art?: ArtLibrary
	) {
		this.app = app;
		this.host = host;
		this.callbacks = callbacks;
		this.region = region;
		this.art = art;
		if (region) {
			this.terrain = { amplitude: region.terrain.groundAmplitude, frequency: region.terrain.groundFrequency, base: TERRAIN_BASE };
			this.accent = REGION_ACCENTS[region.biome];
		}
		this.player.y = this.groundY(this.player.x);

		app.stage.addChild(this.skyLayer, this.farLayer, this.midLayer, this.ridgeLayer);
		app.stage.addChild(this.worldLayer);
		app.stage.addChild(this.plantsLayer, this.poiLayer, this.playerLayer, this.motesLayer);
		app.stage.addChild(this.frontLayer);
		this.worldLayer.addChild(this.plantsLayer, this.poiLayer, this.playerLayer);

		this.buildSky();
		this.buildFarRidges();
		this.buildMidground();
		this.buildMist();
		this.buildGround();
		this.buildPlants();
		this.buildForeground();
		this.buildMotes();
		for (const poi of pois) this.createPoi(poi);
		this.playerLayer.addChild(this.playerArt);
		this.buildExplorerSprite();
		// Keep interactive layers above the painted terrain (re-append moves them last).
		this.worldLayer.addChild(this.plantsLayer, this.poiLayer, this.playerLayer);
		this.attachInput();
		this.host.dataset.artLoaded = String(art?.loaded.length ?? 0);
		this.host.dataset.artMissing = String(art?.missing.length ?? 0);
		this.layout();
		app.ticker.add(this.tick);
	}

	static async create(
		host: HTMLElement,
		pois: PointOfInterest[],
		callbacks: SceneCallbacks,
		region?: RegionDefinition,
		art?: ArtLibrary
	): Promise<ShallowsScene> {
		const app = new Application();
		await app.init({
			background: COLORS.voidDeep,
			resizeTo: host,
			antialias: true,
			autoDensity: true,
			resolution: Math.min(window.devicePixelRatio || 1, 2),
			preference: 'webgl'
		});
		host.appendChild(app.canvas);
		return new ShallowsScene(app, host, pois, callbacks, region, art);
	}

	/** Terrain profile of the active region (instance, region-dependent). */
	private groundY(x: number): number {
		return (
			this.terrain.base +
			this.terrain.amplitude * Math.sin(x * this.terrain.frequency) +
			22 * Math.sin(x * 0.0041 + 1.7) +
			9 * Math.sin(x * 0.011 + 0.4)
		);
	}

	/* ------------------------------ environment ------------------------------ */

	private starLayers: Graphics[] = [];

	private buildSky(): void {
		if (this.paintParallax(this.skyLayer, `bg.${this.region?.biome ?? 'SHALLOWS'}.sky`, 0.02)) return;
		const sky = new Graphics();
		const bands = 36;
		for (let i = 0; i < bands; i++) {
			const t = i / (bands - 1);
			const from = lerpColor(COLORS.voidDeep, COLORS.deepTeal, Math.pow(t, 1.5));
			const horizon = Math.max(0, (t - 0.72) / 0.28);
			const color = lerpColor(from, 0x3c5a4e, horizon * 0.45);
			sky.rect(0, (H * 0.72 * i) / bands, 2200, H * 0.72 / bands + 2).fill({ color });
		}
		sky.x = -200;
		this.skyLayer.addChild(sky);

		for (let layer = 0; layer < 2; layer++) {
			const stars = new Graphics();
			for (let i = 0; i < 90; i++) {
				const x = noise01(GENESIS_SEED, `starx:${layer}:${i}`) * 2200;
				const y = noise01(GENESIS_SEED, `stary:${layer}:${i}`) * H * 0.5;
				const r = 0.35 + noise01(GENESIS_SEED, `starr:${layer}:${i}`) * 1.4;
				stars.circle(x, y, r).fill({ color: COLORS.parchment, alpha: 0.12 + noise01(GENESIS_SEED, `staro:${layer}:${i}`) * 0.4 });
			}
			stars.x = -300;
			this.skyLayer.addChild(stars);
			this.starLayers.push(stars);
		}

		const moon = new Graphics();
		for (let i = 6; i >= 1; i--) {
			moon.circle(1500, 150, 84 + i * 14).fill({ color: COLORS.parchment, alpha: 0.008 * i });
		}
		moon.circle(1500, 150, 84).fill({ color: 0xe8dfc4, alpha: 0.06 });
		moon.circle(1500, 150, 84).stroke({ color: COLORS.parchment, alpha: 0.12, width: 1 });
		moon.circle(1474, 132, 18).fill({ color: COLORS.voidDeep, alpha: 0.1 });
		moon.circle(1520, 170, 10).fill({ color: COLORS.voidDeep, alpha: 0.08 });
		this.skyLayer.addChild(moon);
	}

	/**
	 * Painted terrain surface, mirrored to hide non-seamless edges.
	 * The tile's painted surface sits ~268 px below its top edge, so the tile
	 * is raised by that offset to align its waterline with the simulated ground.
	 */
	private buildArtGround(): void {
		const texture = this.art?.get(`terrain.${this.region?.biome ?? 'SHALLOWS'}.ground-top`);
		if (!texture) return;
		const tileW = 512;
		const surfaceOffset = 300;
		const count = Math.ceil(WORLD_WIDTH / tileW) + 1;
		for (let i = 0; i < count; i++) {
			const x = i * tileW + tileW / 2;
			const sprite = new Sprite(texture);
			sprite.anchor.set(0.5, 0);
			sprite.x = x;
			sprite.y = this.groundY(x) - surfaceOffset;
			if (i % 2 === 1) sprite.scale.x *= -1;
			this.worldLayer.addChild(sprite);
		}
	}

	/**
	 * Paint a painted parallax layer as a row of mirrored instances.
	 * Mirroring makes adjacent edges identical, so non-seamless artwork
	 * repeats without a visible seam. Returns false when the asset is absent.
	 */
	private paintParallax(container: Container, key: string, factor: number): boolean {
		const texture = this.art?.get(key);
		if (!texture) return false;
		const span = 1600 + (WORLD_WIDTH - 1600) * factor + 1600;
		const count = Math.ceil(span / 1600) + 1;
		for (let i = 0; i < count; i++) {
			const sprite = new Sprite(texture);
			sprite.anchor.set(0.5, 0);
			sprite.width = 1600;
			sprite.height = DESIGN_HEIGHT;
			sprite.x = (i + 0.5) * 1600;
			if (i % 2 === 1) sprite.scale.x *= -1;
			container.addChild(sprite);
		}
		return true;
	}

	/** Optional animated explorer spritesheet; procedural avatar otherwise. */
	private buildExplorerSprite(): void {
		const idle = this.art?.animations.idle;
		if (!idle?.length) return;
		this.explorerSprite = new AnimatedSprite(idle);
		this.explorerSprite.anchor.set(0.5, 1);
		this.explorerSprite.animationSpeed = 0.12;
		this.explorerSprite.play();
		this.playerLayer.addChild(this.explorerSprite);
		this.playerArt.visible = false;
	}

	private updateExplorerSprite(): void {
		const sprite = this.explorerSprite;
		if (!sprite) return;
		const animations = this.art?.animations ?? {};
		const walking = Math.abs(this.player.vx) > 10 && this.player.grounded;
		const running = Math.abs(this.player.vx) > 320;
		const state = !this.player.grounded ? (this.player.vy < 0 ? 'jump' : 'fall') : running ? 'run' : walking ? 'walk' : 'idle';
		const frames = animations[state] ?? animations.idle;
		if (frames?.length && this.explorerAnimation !== state) {
			this.explorerAnimation = state;
			sprite.textures = frames;
			sprite.animationSpeed = state === 'run' ? 0.28 : state === 'walk' ? 0.2 : state === 'jump' ? 0.16 : 0.1;
			sprite.gotoAndPlay(0);
		}
		sprite.x = this.player.x;
		sprite.y = this.player.y;
		sprite.scale.x = this.player.facing;
	}

	private ridge(y: number, color: number, alpha: number, jag: number, key: string): Graphics {
		const g = new Graphics();
		const width = 3800;
		g.moveTo(-200, y + 120);
		const points = 40;
		for (let i = 0; i <= points; i++) {
			const x = -200 + (width * i) / points;
			const peak = y - 30 - noise01(GENESIS_SEED, `${key}:${i}`) * jag;
			g.lineTo(x, peak);
			if (i < points) g.lineTo(x + width / points / 2, y - 6 - noise01(GENESIS_SEED, `${key}v:${i}`) * (jag * 0.35));
		}
		g.lineTo(width - 200, H);
		g.lineTo(-200, H);
		g.closePath().fill({ color, alpha });
		// crest highlight
		g.moveTo(-200, y - 30);
		for (let i = 0; i <= points; i++) {
			const x = -200 + (width * i) / points;
			g.lineTo(x, y - 30 - noise01(GENESIS_SEED, `${key}:${i}`) * jag);
		}
		g.stroke({ color: COLORS.mineral, alpha: 0.08, width: 1.4 });
		return g;
	}

	private buildFarRidges(): void {
		const biome = this.region?.biome ?? 'SHALLOWS';
		if (!this.paintParallax(this.farLayer, `bg.${biome}.far`, 0.08)) {
			this.farLayer.addChild(this.ridge(470, 0x1b3436, 0.9, 150, 'far'));
		}
		if (!this.paintParallax(this.midLayer, `bg.${biome}.mid`, 0.16)) {
			this.midLayer.addChild(this.ridge(540, 0x16302f, 0.95, 110, 'mid2'));
		}
	}

	private shimmer: Graphics[] = [];
	private mist: { g: Graphics; speed: number; phase: number }[] = [];

	private buildMist(): void {
		for (let i = 0; i < 3; i++) {
			const g = new Graphics();
			for (let j = 0; j < 9; j++) {
				const x = -100 + j * 420 + noise01(GENESIS_SEED, `mistx:${i}:${j}`) * 120;
				const y = 500 + i * 48 + noise01(GENESIS_SEED, `misty:${i}:${j}`) * 24;
				g.ellipse(x, y, 300, 26 + i * 6).fill({ color: COLORS.mineral, alpha: 0.022 + i * 0.008 });
			}
			this.ridgeLayer.addChild(g);
			this.mist.push({ g, speed: 0.08 + i * 0.05, phase: i * 2.1 });
		}
	}


	private buildMidground(): void {
		if (this.paintParallax(this.ridgeLayer, `bg.${this.region?.biome ?? 'SHALLOWS'}.ridge`, 0.3)) return;
		const spires = new Graphics();
		for (let i = 0; i < 22; i++) {
			const x = 100 + i * 165 + noise01(GENESIS_SEED, `spx:${i}`) * 60;
			const h = 90 + noise01(GENESIS_SEED, `sph:${i}`) * 130;
			spires.poly([x - 20, 620, x, 620 - h, x + 20, 620]).fill({ color: 0x16302f, alpha: 0.85 });
			spires.poly([x - 6, 620, x, 620 - h, x + 7, 620]).fill({ color: COLORS.mineral, alpha: 0.09 });
			spires.poly([x - 2, 620, x, 620 - h, x + 2, 620]).fill({ color: COLORS.parchment, alpha: 0.05 });
			// reflection
			spires.poly([x - 8, 622, x, 622 + h * 0.28, x + 8, 622]).fill({ color: COLORS.mineral, alpha: 0.025 });
		}
		this.ridgeLayer.addChild(spires);

		const water = new Graphics();
		water.rect(-200, 612, 3800, 90).fill({ color: 0x132a2c, alpha: 0.8 });
		this.ridgeLayer.addChild(water);

		// midground alien trees
		const trees = new Graphics();
		for (let i = 0; i < 26; i++) {
			const x = 60 + i * 145 + noise01(GENESIS_SEED, `treex:${i}`) * 70;
			const h = 70 + noise01(GENESIS_SEED, `treeh:${i}`) * 110;
			trees.moveTo(x, 618).lineTo(x + 4, 618 - h).stroke({ color: 0x0c1d21, alpha: 0.95, width: 3.4 });
			for (let b = 0; b < 4; b++) {
				const by = 618 - h * (0.35 + b * 0.18);
				const bw = 22 - b * 4;
				trees.moveTo(x + 4, by).quadraticCurveTo(x + bw, by - 10, x + bw + 12, by - 22).stroke({ color: 0x0c1d21, alpha: 0.9, width: 2 });
				trees.moveTo(x + 4, by).quadraticCurveTo(x - bw, by - 10, x - bw - 12, by - 22).stroke({ color: 0x0c1d21, alpha: 0.9, width: 2 });
			}
		}
		this.ridgeLayer.addChild(trees);

		for (let i = 0; i < 14; i++) {
			const line = new Graphics();
			const y = 618 + i * 5;
			line
				.moveTo(-100, y)
				.bezierCurveTo(900, y - 3, 1800, y + 3, 3600, y)
				.stroke({ color: i % 4 === 0 ? COLORS.amber : COLORS.mineral, alpha: 0.1 - i * 0.005, width: i % 4 === 0 ? 1.4 : 1 });
			this.ridgeLayer.addChild(line);
			this.shimmer.push(line);
		}
	}

	private buildGround(): void {
		const ground = new Graphics();
		// main shelf
		ground.moveTo(0, this.groundY(0));
		for (let x = 0; x <= WORLD_WIDTH; x += 12) ground.lineTo(x, this.groundY(x));
		ground.lineTo(WORLD_WIDTH, H + 20);
		ground.lineTo(0, H + 20);
		ground.closePath().fill({ color: 0x0b171c });
		// wet rim
		ground.moveTo(0, this.groundY(0));
		for (let x = 0; x <= WORLD_WIDTH; x += 12) ground.lineTo(x, this.groundY(x));
		ground.stroke({ color: 0x2f5a55, alpha: 0.9, width: 2.5 });
		ground.moveTo(0, this.groundY(0) - 2);
		for (let x = 0; x <= WORLD_WIDTH; x += 12) ground.lineTo(x, this.groundY(x) - 2);
		ground.stroke({ color: COLORS.mineral, alpha: 0.16, width: 1 });
		// strata bands
		for (const [offset, color, alpha] of [
			[34, 0x0d2026, 1],
			[84, 0x0a1a20, 1],
			[150, 0x081116, 1]
		] as const) {
			ground.moveTo(0, this.groundY(0) + offset);
			for (let x = 0; x <= WORLD_WIDTH; x += 20) ground.lineTo(x, this.groundY(x) + offset + 10 * Math.sin(x * 0.002 + offset));
			ground.lineTo(WORLD_WIDTH, H + 20);
			ground.lineTo(0, H + 20);
			ground.closePath().fill({ color, alpha });
		}
		this.worldLayer.addChild(ground);
		this.buildArtGround();

		// procedural details only where no painted terrain exists
		if (this.art?.get('terrain.SHALLOWS.ground-top')) return;
		const details = new Graphics();
		for (let i = 0; i < 120; i++) {
			const x = noise01(GENESIS_SEED, `stonex:${i}`) * WORLD_WIDTH;
			const y = this.groundY(x) + 4 + noise01(GENESIS_SEED, `stoney:${i}`) * 60;
			const r = 2.5 + noise01(GENESIS_SEED, `stoner:${i}`) * 9;
			details.ellipse(x, y, r * 1.7, r * 0.55).fill({ color: 0x102226, alpha: 0.9 });
			details.ellipse(x - r * 0.3, y - r * 0.16, r * 0.9, r * 0.22).fill({ color: COLORS.mineral, alpha: 0.06 });
		}
		// moss along the rim
		for (let i = 0; i < 200; i++) {
			const x = noise01(GENESIS_SEED, `mossx:${i}`) * WORLD_WIDTH;
			const w = 8 + noise01(GENESIS_SEED, `mossw:${i}`) * 26;
			details.ellipse(x, this.groundY(x) + 1, w, 2.2).fill({ color: COLORS.mineral, alpha: 0.07 + noise01(GENESIS_SEED, `mossa:${i}`) * 0.07 });
		}
		// tide pools
		for (let i = 0; i < 22; i++) {
			const x = 120 + i * 200 + noise01(GENESIS_SEED, `poolx:${i}`) * 90;
			const w = 26 + noise01(GENESIS_SEED, `poolw:${i}`) * 66;
			details.ellipse(x, this.groundY(x) + 24, w, 6.5).fill({ color: 0x1d3f42, alpha: 0.5 });
			details.ellipse(x, this.groundY(x) + 24, w * 0.72, 4).fill({ color: COLORS.mineral, alpha: 0.09 });
			details.ellipse(x - w * 0.2, this.groundY(x) + 23, w * 0.3, 1.4).fill({ color: COLORS.parchment, alpha: 0.08 });
		}
		this.worldLayer.addChild(details);
	}

	private luminousPlantTips: { g: Graphics; phase: number; base: number }[] = [];

	private buildPlants(): void {
		const biome = this.region?.biome ?? 'SHALLOWS';
		if (this.art?.get(`bg.${biome}.mid`) || this.art?.get(`bg.${biome}.ridge`)) return;
		for (let i = 0; i < 150; i++) {
			const x = noise01(GENESIS_SEED, `plantx:${i}`) * WORLD_WIDTH;
			const species = i % 4;
			const h = 16 + noise01(GENESIS_SEED, `planth:${i}`) * 62;
			const container = new Container();
			container.x = x;
			container.y = this.groundY(x) + 2;
			const art = new Graphics();
			const tint = noise01(GENESIS_SEED, `planttint:${i}`);

			if (species === 0) {
				// blade cluster
				const blades = 3 + Math.floor(noise01(GENESIS_SEED, `plantb:${i}`) * 4);
				for (let b = 0; b < blades; b++) {
					const bx = (b - blades / 2) * 3.4;
					const bh = h * (0.6 + noise01(GENESIS_SEED, `plantbh:${i}:${b}`) * 0.5);
					const lean = (noise01(GENESIS_SEED, `plantl:${i}:${b}`) - 0.5) * 30;
					art
						.moveTo(bx, 0)
						.quadraticCurveTo(bx + lean * 0.4, -bh * 0.6, bx + lean, -bh)
						.stroke({ color: b % 2 ? COLORS.deepTeal : 0x2f5a55, alpha: 0.9, width: 1.3 });
				}
			} else if (species === 1) {
				// bulb stalk
				const lean = (tint - 0.5) * 18;
				art
					.moveTo(0, 0)
					.bezierCurveTo(lean * 0.4, -h * 0.5, -lean * 0.3, -h * 0.8, lean, -h)
					.stroke({ color: COLORS.deepTeal, alpha: 0.9, width: 1.6 });
				const bulb = new Graphics();
				bulb.circle(lean, -h, 3 + noise01(GENESIS_SEED, `bulbr:${i}`) * 2.4).fill({ color: tint > 0.6 ? COLORS.amber : 0xa9e4d2, alpha: 0.7 });
				bulb.circle(lean, -h, 8).fill({ color: tint > 0.6 ? COLORS.amber : COLORS.mineral, alpha: 0.07 });
				art.addChild(bulb);
				this.luminousPlantTips.push({ g: bulb, phase: noise01(GENESIS_SEED, `bulbp:${i}`) * Math.PI * 2, base: 0.55 });
			} else if (species === 2) {
				// fan frond
				const leaves = 4;
				for (let l = 0; l < leaves; l++) {
					const angle = (l - leaves / 2) * 0.32;
					const lh = h * (0.7 + noise01(GENESIS_SEED, `fan:${i}:${l}`) * 0.4);
					art
						.moveTo(0, 0)
						.quadraticCurveTo(Math.sin(angle) * lh * 0.3, -lh * 0.6, Math.sin(angle) * lh * 0.7, -lh)
						.stroke({ color: tint > 0.5 ? 0x2f5a55 : COLORS.deepTeal, alpha: 0.8, width: 1.1 });
				}
			} else {
				// spore pod
				art.moveTo(0, 0).lineTo(0, -h * 0.7).stroke({ color: COLORS.deepTeal, alpha: 0.9, width: 1.4 });
				for (let p = 0; p < 3; p++) {
					art.circle((p - 1) * 4, -h * 0.7 - p * 5, 2.2).fill({ color: COLORS.parchment, alpha: 0.25 });
				}
			}
			container.addChild(art);
			this.plantsLayer.addChild(container);
			this.plants.push({ container, phase: noise01(GENESIS_SEED, `plantp:${i}`) * Math.PI * 2, stiffness: 0.5 + noise01(GENESIS_SEED, `plants:${i}`) });
		}
	}

	private buildForeground(): void {
		// The painted framing layer replaces the procedural foreground when delivered.
		if (this.art?.get(`bg.${this.region?.biome ?? 'SHALLOWS'}.ridge`)) return;
		const reeds = new Graphics();
		for (let i = 0; i < 60; i++) {
			const x = noise01(GENESIS_SEED, `fgreeds:${i}`) * 5000;
			const h = 90 + noise01(GENESIS_SEED, `fgreh:${i}`) * 220;
			const lean = (noise01(GENESIS_SEED, `fgrel:${i}`) - 0.5) * 40;
			reeds
				.moveTo(x, H + 10)
				.quadraticCurveTo(x + lean * 0.5, H - h * 0.6, x + lean, H - h)
				.stroke({ color: 0x081116, alpha: 0.9, width: 2.4 });
		}
		reeds.rect(-200, H - 40, 5200, 80).fill({ color: 0x081116, alpha: 0.85 });
		for (let i = 0; i < 60; i++) {
			const x = noise01(GENESIS_SEED, `fgreeds:${i}`) * 5000;
			const h = 90 + noise01(GENESIS_SEED, `fgreh:${i}`) * 220;
			const lean = (noise01(GENESIS_SEED, `fgrel:${i}`) - 0.5) * 40;
			reeds
				.moveTo(x, H + 10)
				.quadraticCurveTo(x + lean * 0.5, H - h * 0.6, x + lean, H - h)
				.stroke({ color: COLORS.deepTeal, alpha: 0.25, width: 1 });
		}
		this.frontLayer.addChild(reeds);
	}

	private buildMotes(): void {
		for (let i = 0; i < 60; i++) {
			const g = new Graphics();
			const r = 0.8 + noise01(GENESIS_SEED, `moter:${i}`) * 2;
			const amber = noise01(GENESIS_SEED, `motehue:${i}`) > 0.8;
			g.circle(0, 0, r).fill({ color: amber ? COLORS.amber : COLORS.mineral, alpha: 0.5 });
			g.x = noise01(GENESIS_SEED, `motex:${i}`) * WORLD_WIDTH;
			g.y = 220 + noise01(GENESIS_SEED, `motey:${i}`) * 620;
			this.motesLayer.addChild(g);
			this.motes.push({
				g,
				vx: (noise01(GENESIS_SEED, `motovx:${i}`) - 0.5) * 0.16,
				vy: -0.05 - noise01(GENESIS_SEED, `motovy:${i}`) * 0.12,
				baseAlpha: 0.18 + noise01(GENESIS_SEED, `motea:${i}`) * 0.35,
				phase: noise01(GENESIS_SEED, `motep:${i}`) * Math.PI * 2
			});
		}
	}

	/* --------------------------------- POIs --------------------------------- */

	private createPoi(poi: PointOfInterest): void {
		const y = this.groundY(poi.position.x);
		const container = new Container();
		container.x = poi.position.x;
		container.y = y;
		container.eventMode = 'static';
		container.cursor = 'pointer';
		container.hitArea = { contains: (x: number, yy: number) => x * x + (yy + 30) * (yy + 30) <= (poi.radius + 34) ** 2 };

		const glow = new Graphics();
		const glowColor = poi.kind === 'AURALIS' || poi.kind === 'VEYRITE' ? this.accent : COLORS.amber;
		glow.circle(0, -34, poi.radius + 44).fill({ color: glowColor, alpha: 0.035 });
		glow.circle(0, -34, poi.radius + 22).fill({ color: glowColor, alpha: 0.05 });
		container.addChild(glow);

		const speciesId = poi.id.startsWith('POI-SPECIES-') ? poi.id.slice('POI-SPECIES-'.length) : null;
		const morphology = speciesId ? this.speciesMorphology[speciesId] : undefined;
		const dome = poi.kind === 'STATION' ? this.art?.get('station.dome') : undefined;
		if (dome) {
			const sprite = new Sprite(dome);
			sprite.anchor.set(0.5, 1);
			sprite.scale.set(0.46);
			container.addChild(sprite);
		} else if (morphology && this.buildOrganismSprites(container, morphology)) {
			// modular sprites composed from generated morphology
		} else {
			const drawn = new Graphics();
			if (morphology) this.drawSpeciesMorphology(drawn, morphology);
			else this.drawPoiArt(drawn, poi.kind);
			drawn.scale.set(1.65);
			container.addChild(drawn);
		}
		const poiTexture = this.art?.get(`poi.${this.region?.biome ?? 'SHALLOWS'}.${poiKindAsset(poi.kind)}`);
		if (poiTexture) {
			const sprite = new Sprite(poiTexture);
			sprite.anchor.set(0.5, 1);
			container.addChild(sprite);
		}

		const ring = new Graphics();
		ring.ellipse(0, 6, poi.radius + 18, 10).stroke({ color: COLORS.parchment, alpha: 0.5, width: 1 });
		ring.visible = false;
		container.addChild(ring);

		const label = new Text({
			text: poi.name.toUpperCase(),
			style: { fontFamily: 'JetBrains Mono, monospace', fontSize: 12, letterSpacing: 3, fill: COLORS.parchment, align: 'center' }
		});
		label.anchor.set(0.5);
		label.y = -poi.radius - 66;
		label.alpha = 0;
		container.addChild(label);

		container.on('pointerover', () => {
			label.alpha = 0.95;
			this.app.canvas.style.cursor = 'pointer';
		});
		container.on('pointerout', () => {
			label.alpha = this.selected === poi.id || this.nearby === poi.id ? 0.95 : 0;
			this.app.canvas.style.cursor = 'default';
		});
		container.on('pointertap', () => this.callbacks.onSelect(poi.id));

		this.poiLayer.addChild(container);
		const view: PoiView = { poi, container, ring, label, glow, phase: noise01(GENESIS_SEED, `poiphase:${poi.id}`) * Math.PI * 2, kind: poi.kind };
		this.views.set(poi.id, view);

		if (poi.kind === 'AURALIS') {
			const bulb = new Graphics();
			bulb.ellipse(0, -78, 13, 18).fill({ color: 0xd8fff2, alpha: 0.5 });
			bulb.circle(0, -80, 5).fill({ color: 0xffffff, alpha: 0.8 });
			container.addChild(bulb);
			this.auralisViews.push({ view, bulb });
		}
		if (poi.kind === 'KORU') {
			this.koruViews.push({ view, direction: 1, originX: poi.position.x });
		}
	}

	/**
	 * Parametric organism rendering: morphology → silhouette, without a
	 * dedicated asset per species. Colour and glow come from the species genes.
	 */
	private drawSpeciesMorphology(g: Graphics, morph: SpeciesMorphology): void {
		const base = hslToHex(morph.hue, 0.32, 0.42);
		const light = hslToHex(morph.hue, 0.4, 0.62);
		const glow = hslToHex((morph.hue + 0.06) % 1, 0.55, 0.7);
		const scale = 0.7 + Math.min(1, morph.sizeCm / 160) * 0.6;
		const segments = Math.max(1, Math.min(14, morph.segments));
		const symmetry = Math.max(1, Math.min(9, morph.symmetry));

		g.circle(0, -30, 40 + morph.glow * 26).fill({ color: glow, alpha: 0.04 + morph.glow * 0.05 });

		if (morph.bodyPlan === 'radial') {
			for (let i = 0; i < symmetry; i++) {
				const a = (i / symmetry) * Math.PI * 2;
				const x1 = Math.cos(a - 0.28) * 30 * scale;
				const y1 = -30 + Math.sin(a - 0.28) * 30 * scale;
				const x2 = Math.cos(a) * 54 * scale;
				const y2 = -30 + Math.sin(a) * 54 * scale;
				const x3 = Math.cos(a + 0.28) * 30 * scale;
				const y3 = -30 + Math.sin(a + 0.28) * 30 * scale;
				g.poly([0, -30, x1, y1, x2, y2, x3, y3]).fill({ color: i % 2 ? base : light, alpha: 0.4 + (i % 3) * 0.12 });
			}
			g.circle(0, -30, 13 * scale).fill({ color: light, alpha: 0.7 });
			g.circle(0, -30, 5 * scale).fill({ color: glow, alpha: 0.85 });
		} else if (morph.bodyPlan === 'stalk') {
			const top = -30 - 60 * scale;
			g.moveTo(0, 6).bezierCurveTo(-6 * scale, -20, 8 * scale, top + 20, 0, top).stroke({ color: base, width: 5 });
			g.moveTo(0, 6).bezierCurveTo(6 * scale, -14, -6 * scale, top + 26, 3, top + 8).stroke({ color: light, alpha: 0.6, width: 2 });
			for (let i = 0; i < Math.min(4, morph.appendages[0]?.count ?? 2); i++) {
				const side = i % 2 === 0 ? 1 : -1;
				const y = -10 - i * 10;
				g.moveTo(0, y).bezierCurveTo(side * 16, y - 6, side * 24, y - 12, side * 32, y - 22).stroke({ color: light, alpha: 0.55, width: 2 });
			}
			g.ellipse(0, top, 11 * scale, 16 * scale).fill({ color: light, alpha: 0.5 });
			g.ellipse(0, top, 6 * scale, 10 * scale).fill({ color: glow, alpha: 0.55 + morph.glow * 0.35 });
		} else if (morph.bodyPlan === 'crawler') {
			for (let i = 0; i < segments; i++) {
				const x = -40 * scale + i * (80 * scale) / Math.max(1, segments - 1);
				g.ellipse(x, -26 - Math.sin(i * 0.9) * 5, (11 - i * 0.25) * scale, (8 + Math.sin(i) * 1.6) * scale).fill({ color: i % 2 ? base : light, alpha: 0.75 });
			}
			g.ellipse(44 * scale, -38, 11 * scale, 8 * scale).fill({ color: light });
			g.circle(49 * scale, -40, 2.4).fill({ color: 0x111d25 });
			g.circle(50 * scale, -41, 0.9).fill({ color: glow });
			for (let i = 0; i < Math.min(6, morph.appendages[0]?.count ?? 3); i++) {
				const x = -26 * scale + i * 12 * scale;
				g.moveTo(x, -20).bezierCurveTo(x - 3, -10, x + 4, -6, x + 2, 2).stroke({ color: base, width: 2.6 });
			}
		} else if (morph.bodyPlan === 'filament') {
			for (let i = 0; i < Math.max(2, Math.min(6, segments)); i++) {
				const x = -24 + i * 10;
				const top = -60 - i * 6;
				g.moveTo(x, 6).bezierCurveTo(x - 10, -20, x + 12, top + 12, x - 3, top).stroke({ color: base, alpha: 0.65, width: Math.max(1.4, 2.4 - i * 0.15) });
				g.circle(x - 3, top, 2.8).fill({ color: glow, alpha: 0.7 });
			}
		} else {
			g.moveTo(-34 * scale, -46).bezierCurveTo(-40 * scale, -80, 40 * scale, -80, 34 * scale, -46).bezierCurveTo(26 * scale, -34, 12 * scale, -30, 0, -30).bezierCurveTo(-14 * scale, -30, -28 * scale, -36, -34 * scale, -46).fill({ color: light, alpha: 0.4 });
			g.moveTo(-34 * scale, -46).bezierCurveTo(-40 * scale, -80, 40 * scale, -80, 34 * scale, -46).stroke({ color: glow, alpha: 0.65, width: 1.5 });
			for (let i = 0; i < Math.max(3, Math.min(8, morph.appendages[0]?.count ?? 4)); i++) {
				const x = -20 * scale + i * (40 * scale) / 3;
				g.moveTo(x, -30).bezierCurveTo(x - 6, -12, x + 8, -2, x - 2, 12 + (i % 3) * 5).stroke({ color: base, alpha: 0.55, width: 1.4 });
			}
			g.circle(0, -58, 4.4).fill({ color: glow, alpha: 0.5 + morph.glow * 0.4 });
		}
	}

	/**
	 * Compose a generated organism from modular part textures when they exist.
	 * Returns false when no core texture is available (procedural fallback).
	 */
	private buildOrganismSprites(container: Container, morph: SpeciesMorphology): boolean {
		const art = this.art;
		if (!art) return false;
		const coreName =
			morph.bodyPlan === 'radial'
				? 'core-radial-center'
				: morph.bodyPlan === 'stalk'
					? 'core-stalk-bulb'
					: morph.bodyPlan === 'crawler'
						? 'core-crawler-head'
						: morph.bodyPlan === 'drift'
							? 'core-drift-bell'
							: 'core-filament-node';
		const core = art.get(`organism.${morph.bodyPlan}.${coreName}`);
		if (!core) return false;
		const tint = hslToHex(morph.hue, 0.34, 0.45);
		const light = hslToHex(morph.hue, 0.4, 0.64);
		const root = new Container();
		root.y = 4;
		const coreSprite = new Sprite(core);
		coreSprite.anchor.set(0.5, 1);
		coreSprite.tint = light;
		root.addChild(coreSprite);

		const segments = Math.max(1, Math.min(14, morph.segments));
		for (let i = 0; i < segments; i++) {
			const texture = art.get(`organism.${morph.bodyPlan}.segment-0${(i % 2) + 1}`);
			if (!texture) continue;
			const seg = new Sprite(texture);
			seg.anchor.set(0.5, 0.5);
			seg.x = (i - segments / 2) * 14;
			seg.y = -18 - Math.sin(i * 0.9) * 6;
			seg.scale.set(0.8 - i * 0.03);
			seg.tint = i % 2 ? tint : light;
			root.addChild(seg);
		}
		for (const appendage of morph.appendages) {
			const texture = art.get(`organism.appendage.${appendage.type}`);
			if (!texture) continue;
			for (let i = 0; i < Math.min(6, appendage.count); i++) {
				const sprite = new Sprite(texture);
				const side = i % 2 === 0 ? 1 : -1;
				sprite.anchor.set(0.5, 1);
				sprite.x = side * (14 + i * 5);
				sprite.y = -24 - i * 4;
				sprite.rotation = side * (0.4 + i * 0.08);
				sprite.scale.set(0.6 + appendage.lengthCm / 80);
				sprite.tint = tint;
				root.addChild(sprite);
			}
		}
		const glowTexture = art.get('organism.glow.organ-glow');
		if (glowTexture && morph.glow > 0.15) {
			const glow = new Sprite(glowTexture);
			glow.anchor.set(0.5, 0.5);
			glow.y = -30;
			glow.blendMode = 'add';
			glow.alpha = morph.glow * 0.7;
			glow.scale.set(1.2);
			root.addChild(glow);
		}
		container.addChild(root);
		return true;
	}

	private drawPoiArt(g: Graphics, kind: PoiKind): void {
		switch (kind) {
			case 'STATION': {
				g.ellipse(0, 8, 40, 12).fill({ color: 0x081116, alpha: 0.9 });
				g.arc(0, 6, 34, Math.PI, 0).fill({ color: 0x1d3a3b });
				g.arc(0, 6, 34, Math.PI, 0).stroke({ color: COLORS.mineral, alpha: 0.55, width: 1.2 });
				g.rect(-24, -6, 48, 5).fill({ color: 0x14282a, alpha: 0.9 });
				g.rect(-2, -32, 2.4, 30).fill({ color: COLORS.parchment, alpha: 0.55 });
				g.circle(0, -34, 3).fill({ color: COLORS.amber, alpha: 0.95 });
				g.rect(10, -14, 14, 12).fill({ color: 0x244a4b, alpha: 0.9 });
				g.rect(12, -12, 4, 4).fill({ color: COLORS.mineral, alpha: 0.5 });
				break;
			}
			case 'VEYRITE': {
				g.poly([-26, 12, -12, -50, 0, 12]).fill({ color: COLORS.mineral, alpha: 0.5 });
				g.poly([-4, 12, 10, -68, 24, 12]).fill({ color: 0xa9d3c4, alpha: 0.38 });
				g.poly([-46, 12, -34, -26, -22, 12]).fill({ color: COLORS.deepTeal, alpha: 0.95 });
				g.poly([18, 12, 30, -34, 42, 12]).fill({ color: COLORS.deepTeal, alpha: 0.9 });
				g.poly([-26, 12, -12, -50, 0, 12]).stroke({ color: COLORS.parchment, alpha: 0.3, width: 1 });
				g.poly([-4, 12, 10, -68, 24, 12]).stroke({ color: COLORS.parchment, alpha: 0.35, width: 1 });
				g.circle(10, -68, 2.6).fill({ color: COLORS.parchment, alpha: 0.7 });
				break;
			}
			case 'LITHARA': {
				g.ellipse(0, 8, 36, 13).fill({ color: COLORS.rust, alpha: 0.3 });
				for (let i = 0; i < 10; i++) {
					const x = -30 + i * 6.6;
					g.circle(x, 2 - (i % 3) * 5, 6 - (i % 2) * 1.5).fill({ color: i % 2 ? COLORS.amber : COLORS.rust, alpha: 0.5 });
					g.circle(x, 2 - (i % 3) * 5, 2).fill({ color: COLORS.parchment, alpha: 0.35 });
				}
				g.ellipse(0, 8, 36, 13).stroke({ color: COLORS.amber, alpha: 0.3, width: 1 });
				break;
			}
			case 'AURALIS': {
				g.moveTo(0, 20).bezierCurveTo(-6, -4, 8, -30, 0, -62).stroke({ color: COLORS.mineral, alpha: 0.8, width: 2.6 });
				g.moveTo(0, 20).bezierCurveTo(6, -2, -8, -22, 3, -46).stroke({ color: COLORS.mineral, alpha: 0.45, width: 1.6 });
				g.moveTo(0, 16).bezierCurveTo(-14, 12, -20, 2, -28, -2).stroke({ color: COLORS.mineral, alpha: 0.4, width: 1.2 });
				g.moveTo(0, 10).bezierCurveTo(16, 6, 22, -4, 30, -8).stroke({ color: COLORS.mineral, alpha: 0.4, width: 1.2 });
				g.ellipse(0, 22, 26, 6).fill({ color: COLORS.mineral, alpha: 0.14 });
				break;
			}
			case 'KORU': {
				g.ellipse(0, 4, 28, 18).fill({ color: 0x2b3f3a });
				g.ellipse(12, -6, 14, 11).fill({ color: 0x35514a });
				g.circle(19, -10, 2.8).fill({ color: COLORS.amber, alpha: 0.95 });
				g.circle(19, -10, 1.1).fill({ color: COLORS.void });
				for (let i = 0; i < 5; i++) g.circle(-16 + i * 9, 0 - (i % 2) * 5, 4.4).fill({ color: COLORS.deepTeal, alpha: 0.85 });
				g.moveTo(-24, 14).lineTo(-32, 24).stroke({ color: 0x2b3f3a, width: 3 });
				g.moveTo(20, 14).lineTo(28, 24).stroke({ color: 0x2b3f3a, width: 3 });
				break;
			}
			case 'SEALED_FAULT': {
				g.poly([-46, 18, -36, -44, -14, 18]).fill({ color: 0x0b1519 });
				g.poly([-12, 18, 0, -62, 14, 18]).fill({ color: 0x0e1b20 });
				g.poly([16, 18, 28, -40, 44, 18]).fill({ color: 0x0b1519 });
				g.poly([-12, 18, 0, -62, 14, 18]).stroke({ color: COLORS.amber, alpha: 0.3, width: 1 });
				g.circle(0, 0, 9).stroke({ color: COLORS.amber, alpha: 0.35, width: 1 });
				g.circle(0, 0, 16).stroke({ color: COLORS.amber, alpha: 0.15, width: 1 });
				break;
			}
		}
	}

	/* --------------------------------- input --------------------------------- */

	private onKeyDown = (e: KeyboardEvent): void => {
		const target = e.target as HTMLElement | null;
		if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
		if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'a', 'd', 'w', 'e', 'A', 'D', 'W', 'E'].includes(e.key)) {
			e.preventDefault();
		}
		this.keys.add(e.key.toLowerCase());
		if (e.key.toLowerCase() === 'e' && this.nearby && this.inputEnabled) {
			this.callbacks.onSelect(this.nearby);
		}
	};

	private onKeyUp = (e: KeyboardEvent): void => {
		this.keys.delete(e.key.toLowerCase());
	};

	private attachInput(): void {
		window.addEventListener('keydown', this.onKeyDown);
		window.addEventListener('keyup', this.onKeyUp);
		this.app.stage.eventMode = 'static';
		this.app.stage.hitArea = { contains: () => true };
		window.addEventListener('resize', this.layout);
	}

	/* --------------------------------- layout -------------------------------- */

	private layout = (): void => {
		if (this.destroyed) return;
		this.scale = this.app.screen.height / DESIGN_HEIGHT;
	};

	/* --------------------------------- public -------------------------------- */

	setSelected(id: string | null): void {
		this.selected = id;
		for (const [poiId, view] of this.views) {
			const on = poiId === id;
			view.ring.visible = on;
			if (on) view.label.alpha = 0.95;
			else if (poiId !== this.nearby) view.label.alpha = 0;
		}
	}

	setStates(states: Record<string, DiscoveryState>): void {
		this.states = states;
		for (const [id, view] of this.views) {
			const state = states[id] ?? 'undiscovered';
			view.container.alpha = state === 'undiscovered' ? 0.7 : 1;
			view.glow.alpha = state === 'undiscovered' ? 0.5 : 1;
		}
	}

	setSpeciesMorphology(map: Record<string, SpeciesMorphology>): void {
		this.speciesMorphology = map;
	}

	setNames(names: Record<string, string>): void {
		this.names = names;
		for (const [id, view] of this.views) {
			view.label.text = (names[id] ?? view.poi.name).toUpperCase();
		}
	}

	setInputEnabled(enabled: boolean): void {
		this.inputEnabled = enabled;
		if (!enabled) this.keys.clear();
	}

	setScanner(enabled: boolean): void {
		this.scanner = enabled;
		const fault = this.views.get('POI-FAULT');
		if (fault) fault.container.alpha = enabled ? 1 : 0.4;
	}

	/** Move the explorer to a point of interest (used by the map / journal links). */
	focusPoi(id: string): void {
		const view = this.views.get(id);
		if (!view) return;
		this.player.x = view.poi.position.x - 120;
		this.player.y = this.groundY(this.player.x);
		this.cameraX = Math.max(0, this.player.x - this.app.screen.width / (2 * this.scale));
	}

	/* -------------------------------- cleanup ------------------------------- */

	destroy(): void {
		if (this.destroyed) return;
		this.destroyed = true;
		window.removeEventListener('keydown', this.onKeyDown);
		window.removeEventListener('keyup', this.onKeyUp);
		window.removeEventListener('resize', this.layout);
		this.app.ticker.remove(this.tick);
		this.app.destroy(true, { children: true, texture: false });
	}

	/* ---------------------------------- tick --------------------------------- */

	private tick = (): void => {
		const dt = Math.min(this.app.ticker.deltaMS / 1000, 0.2);
		this.time += dt;
		this.updatePlayer(dt);
		this.updateCamera(dt);
		this.updateParallax();
		this.animateOrganisms();
		this.animatePlants();
		this.animateMotes(dt);
		this.updateNearby();
		this.drawPlayer();
	};

	private updatePlayer(dt: number): void {
		const left = this.inputEnabled && (this.keys.has('arrowleft') || this.keys.has('a'));
		const right = this.inputEnabled && (this.keys.has('arrowright') || this.keys.has('d'));
		const jump = this.inputEnabled && (this.keys.has(' ') || this.keys.has('arrowup') || this.keys.has('w'));
		const running = this.keys.has('shift');
		const accel = 1400;
		const maxSpeed = running ? 460 : 300;
		if (left) {
			this.player.vx = Math.max(this.player.vx - accel * dt, -maxSpeed);
			this.player.facing = -1;
		} else if (right) {
			this.player.vx = Math.min(this.player.vx + accel * dt, maxSpeed);
			this.player.facing = 1;
		} else {
			this.player.vx *= Math.pow(0.0015, dt);
			if (Math.abs(this.player.vx) < 1) this.player.vx = 0;
		}
		if (jump && this.player.grounded) {
			this.player.vy = -430;
			this.player.grounded = false;
		}
		this.player.vy += 1250 * dt;
		this.player.x = Math.max(40, Math.min(WORLD_WIDTH - 40, this.player.x + this.player.vx * dt));
		this.player.y += this.player.vy * dt;
		const gy = this.groundY(this.player.x);
		if (this.player.y >= gy) {
			this.player.y = gy;
			this.player.vy = 0;
			this.player.grounded = true;
		}
		if (Math.abs(this.player.vx) > 5 && this.player.grounded) this.player.walk += dt * Math.abs(this.player.vx) * 0.035;
		else this.player.walk *= 0.9;
	}

	private updateCamera(dt: number): void {
		const viewW = this.app.screen.width / this.scale;
		const target = Math.max(0, Math.min(WORLD_WIDTH - viewW, this.player.x - viewW / 2));
		this.cameraX += (target - this.cameraX) * Math.min(1, dt * 6);
	}

	private updateParallax(): void {
		const s = this.scale;
		this.farLayer.x = -this.cameraX * 0.08 * s;
		this.midLayer.x = -this.cameraX * 0.16 * s;
		this.ridgeLayer.x = -this.cameraX * 0.3 * s;
		this.worldLayer.x = -this.cameraX * s;
		this.worldLayer.scale.set(s);
		this.plantsLayer.x = 0;
		this.frontLayer.x = -this.cameraX * 1.12 * s;
		this.motesLayer.x = -this.cameraX * 1.05 * s;
		this.playerLayer.x = 0;
	}

	private animateOrganisms(): void {
		const t = this.time;
		for (const view of this.views.values()) {
			if (view.kind === 'AURALIS') {
				view.glow.alpha = 0.75 + 0.35 * Math.sin(t * 1.3 + view.phase);
			}
			if (view.kind === 'LITHARA') {
				view.glow.alpha = 0.7 + 0.2 * Math.sin(t * 0.7 + view.phase);
			}
			if (view.kind === 'VEYRITE') {
				view.glow.alpha = 0.8 + 0.2 * Math.sin(t * 2.1 + view.phase);
			}
			if (view.kind === 'SEALED_FAULT' && this.scanner) {
				view.glow.alpha = 0.6 + 0.4 * Math.sin(t * 3 + view.phase);
			}
			view.container.y = this.groundY(view.poi.position.x) + Math.sin(t * 0.6 + view.phase) * 1.5;
		}
		for (const { bulb } of this.auralisViews) {
			const p = 0.5 + 0.5 * Math.sin(t * 1.3);
			bulb.alpha = 0.45 + 0.55 * p;
			bulb.scale.set(0.9 + 0.2 * p);
		}
		for (const koru of this.koruViews) {
			koru.view.container.x += koru.direction * 0.25;
			if (Math.abs(koru.view.container.x - koru.originX) > 70) koru.direction *= -1;
		}
	}

	private animatePlants(): void {
		for (const plant of this.plants) {
			plant.container.rotation = Math.sin(this.time * plant.stiffness + plant.phase) * 0.035;
		}
		for (const tip of this.luminousPlantTips) {
			tip.g.alpha = tip.base + 0.4 * Math.sin(this.time * 1.1 + tip.phase);
		}
		for (const m of this.mist) {
			m.g.x = Math.sin(this.time * m.speed + m.phase) * 60;
		}
		for (let i = 0; i < this.shimmer.length; i++) {
			this.shimmer[i].alpha = 0.55 + 0.45 * Math.sin(this.time * 0.5 + i * 0.7);
		}
		this.starLayers.forEach((layer, i) => {
			layer.alpha = 0.8 + 0.2 * Math.sin(this.time * 0.3 + i * 2);
		});
	}

	private animateMotes(dt: number): void {
		for (const mote of this.motes) {
			mote.g.x += mote.vx * dt * 60;
			mote.g.y += mote.vy * dt * 60;
			if (mote.g.y < 180) mote.g.y = 860;
			if (mote.g.x < -40) mote.g.x = WORLD_WIDTH + 40;
			if (mote.g.x > WORLD_WIDTH + 40) mote.g.x = -40;
			mote.g.alpha = mote.baseAlpha * (0.55 + 0.45 * Math.sin(this.time * 0.7 + mote.phase));
		}
	}

	private updateNearby(): void {
		let best: string | null = null;
		let bestDist = 110;
		for (const view of this.views.values()) {
			const d = Math.abs(view.poi.position.x - this.player.x);
			if (d < bestDist) {
				bestDist = d;
				best = view.poi.id;
			}
		}
		if (best !== this.nearby) {
			const previous = this.nearby;
			this.nearby = best;
			if (previous && previous !== this.selected) {
				const prev = this.views.get(previous);
				if (prev) prev.label.alpha = 0;
			}
			if (best) {
				const v = this.views.get(best)!;
				v.label.alpha = 0.95;
			}
			this.callbacks.onNearby(best);
		}
	}

	private drawPlayer(): void {
		this.updateExplorerSprite();
		const g = this.playerArt;
		g.clear();
		const x = this.player.x;
		const y = this.player.y;
		g.x = x;
		g.y = y;
		g.scale.x = this.player.facing;
		const walking = Math.abs(this.player.vx) > 10 && this.player.grounded;
		const phase = this.player.walk;
		const legSwing = walking ? Math.sin(phase) : 0;
		const armSwing = walking ? Math.sin(phase + Math.PI) : 0;

		// shadow
		g.ellipse(0, 2, 19, 4.5).fill({ color: 0x000000, alpha: 0.35 });

		// dust
		if (walking) {
			for (let i = 0; i < 3; i++) {
				const dx = -12 - i * 7 - ((phase * 6) % 7);
				g.circle(dx, -1 - i, 1.4 + i * 0.6).fill({ color: COLORS.parchment, alpha: 0.06 - i * 0.015 });
			}
		}

		// legs with boots
		g.moveTo(-4, -17).lineTo(-4 + legSwing * 9, -2).stroke({ color: 0x1d3a3b, width: 5 });
		g.moveTo(4, -17).lineTo(4 - legSwing * 9, -2).stroke({ color: 0x244a4b, width: 5 });
		g.ellipse(-4 + legSwing * 9, -1, 4, 2).fill({ color: 0x0b171c });
		g.ellipse(4 - legSwing * 9, -1, 4, 2).fill({ color: 0x0b171c });

		// backpack tanks
		g.roundRect(-15, -43, 9, 21, 3).fill({ color: 0x14282a });
		g.roundRect(-13, -40, 5, 8, 2).fill({ color: COLORS.mineral, alpha: 0.35 });
		g.rect(-14, -28, 3, 4).fill({ color: COLORS.amber, alpha: 0.85 });

		// torso + chest panel
		g.roundRect(-9, -46, 18, 27, 5).fill({ color: 0x2f5a55 });
		g.roundRect(-6, -42, 12, 9, 2).fill({ color: 0x14282a });
		g.circle(-3, -38, 1.5).fill({ color: COLORS.amber, alpha: 0.9 });
		g.circle(2, -38, 1.5).fill({ color: COLORS.mineral, alpha: 0.8 });
		g.roundRect(-9, -24, 18, 4, 1).fill({ color: 0x244a4b });

		// arm
		g.moveTo(7, -40).lineTo(11 + armSwing * 5, -27).stroke({ color: 0x2f5a55, width: 4 });
		g.circle(11 + armSwing * 5, -26, 2.2).fill({ color: 0x3a6a63 });

		// helmet
		g.circle(1, -56, 10).fill({ color: 0x3a6a63 });
		g.circle(1, -56, 10).stroke({ color: COLORS.parchment, alpha: 0.18, width: 1 });
		g.circle(3, -56, 7).fill({ color: 0x0d1b20 });
		g.circle(4.5, -58, 2.6).fill({ color: COLORS.mineral, alpha: 0.5 });
		g.circle(2, -61, 1.2).fill({ color: COLORS.parchment, alpha: 0.5 });

		// helmet lamp
		g.circle(11, -57, 2.2).fill({ color: COLORS.amber, alpha: 0.95 });
		g.poly([11, -58, 64, -76, 64, -38]).fill({ color: COLORS.amber, alpha: 0.028 });

		// stable hooks for E2E tests and debugging (never gameplay logic)
		this.host.dataset.playerX = String(Math.round(x));
		this.host.dataset.playerY = String(Math.round(y));
		this.host.dataset.cameraX = String(Math.round(this.cameraX));
		this.host.dataset.nearby = this.nearby ?? '';
		this.host.dataset.poiPositions = JSON.stringify(
			[...this.views.entries()].map(([id, view]) => ({
				id,
				x: Math.round((view.container.x + this.poiLayer.x) * this.scale + this.worldLayer.x),
				y: Math.round((view.container.y + this.poiLayer.y) * this.scale + this.worldLayer.y)
			}))
		);
	}
}

function poiKindAsset(kind: PoiKind): string {
	switch (kind) {
		case 'STATION':
			return 'station';
		case 'SEALED_FAULT':
			return 'fault';
		case 'VEYRITE':
			return 'veyrite';
		case 'LITHARA':
			return 'lithara';
		case 'AURALIS':
			return 'auralis';
		case 'KORU':
			return 'koru';
	}
}

/** h, s, l in 0–1. */
function hslToHex(h: number, s: number, l: number): number {
	const hue = ((h % 1) + 1) % 1;
	const a = s * Math.min(l, 1 - l);
	const f = (n: number) => {
		const k = (n + hue * 12) % 12;
		return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))));
	};
	return (f(0) << 16) | (f(8) << 8) | f(4);
}

function lerpColor(a: number, b: number, t: number): number {
	const ar = (a >> 16) & 0xff;
	const ag = (a >> 8) & 0xff;
	const ab = a & 0xff;
	const br = (b >> 16) & 0xff;
	const bg = (b >> 8) & 0xff;
	const bb = b & 0xff;
	return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}
