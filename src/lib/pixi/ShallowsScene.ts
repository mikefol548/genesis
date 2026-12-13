/**
 * PixiJS 8 scene for The Shallows.
 *
 * Browser-only. The Svelte wrapper owns the lifecycle and always destroys the
 * application, textures and listeners on unmount.
 */
import { Application, Container, Graphics, Text, type FederatedPointerEvent } from 'pixi.js';
import type { DiscoveryState, PoiKind, PointOfInterest } from '$lib/domain/types';
import { noise01 } from '$lib/sim/rng';
import { GENESIS_SEED } from '$lib/sim/world';

const W = 1600;
const H = 900;

const COLORS = {
	void: 0x111d25,
	voidDeep: 0x0a1218,
	deepTeal: 0x244a4b,
	mineral: 0x77a99a,
	parchment: 0xd5c9a9,
	amber: 0xd68b53,
	rust: 0xa35f3d
};

interface PoiView {
	poi: PointOfInterest;
	container: Container;
	ring: Graphics;
	label: Text;
	glow: Graphics;
	baseY: number;
	phase: number;
	state: DiscoveryState;
}

interface Mote {
	g: Graphics;
	vx: number;
	vy: number;
	baseAlpha: number;
	phase: number;
}

export interface SceneCallbacks {
	onSelect: (poiId: string) => void;
}

export class ShallowsScene {
	private app: Application;
	private root: Container;
	private world: Container;
	private poiLayer: Container;
	private motesLayer: Container;
	private views = new Map<string, PoiView>();
	private motes: Mote[] = [];
	private selected: string | null = null;
	private states: Record<string, DiscoveryState> = {};
	private scanner = false;
	private pointer = { x: 0, y: 0 };
	private time = 0;
	private destroyed = false;
	private callbacks: SceneCallbacks;
	private resizeObserver?: ResizeObserver;
	private host: HTMLElement;

	private constructor(app: Application, host: HTMLElement, pois: PointOfInterest[], callbacks: SceneCallbacks) {
		this.app = app;
		this.host = host;
		this.callbacks = callbacks;
		this.root = new Container();
		this.world = new Container();
		this.poiLayer = new Container();
		this.motesLayer = new Container();
		app.stage.addChild(this.root);
		this.root.addChild(this.world);
		this.buildBackground();
		this.world.addChild(this.poiLayer);
		this.world.addChild(this.motesLayer);
		this.buildMotes();
		for (const poi of pois) this.createPoi(poi);
		this.layout();
		this.attach();
		app.ticker.add(this.tick);
	}

	static async create(host: HTMLElement, pois: PointOfInterest[], callbacks: SceneCallbacks): Promise<ShallowsScene> {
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
		return new ShallowsScene(app, host, pois, callbacks);
	}

	/* ------------------------------ background ------------------------------ */

	private buildBackground(): void {
		const sky = new Graphics();
		const bands = 24;
		for (let i = 0; i < bands; i++) {
			const t = i / (bands - 1);
			const color = lerpColor(COLORS.voidDeep, COLORS.deepTeal, Math.pow(t, 1.4));
			sky.rect(0, (H * 0.62 * i) / bands, W, H * 0.62 / bands + 2).fill({ color, alpha: 1 });
		}
		this.world.addChild(sky);

		// stars
		const stars = new Graphics();
		for (let i = 0; i < 90; i++) {
			const x = noise01(GENESIS_SEED, `starx:${i}`) * W;
			const y = noise01(GENESIS_SEED, `stary:${i}`) * H * 0.42;
			const r = 0.5 + noise01(GENESIS_SEED, `starr:${i}`) * 1.3;
			stars.circle(x, y, r).fill({ color: COLORS.parchment, alpha: 0.18 + noise01(GENESIS_SEED, `staro:${i}`) * 0.4 });
		}
		this.world.addChild(stars);

		// moon
		const moon = new Graphics();
		moon.circle(1240, 170, 74).fill({ color: COLORS.parchment, alpha: 0.05 });
		moon.circle(1240, 170, 74).stroke({ color: COLORS.parchment, alpha: 0.12, width: 1 });
		this.world.addChild(moon);

		// far ridges
		this.ridge(430, 0x1b3436, 0.5, 0);
		this.ridge(500, 0x16302f, 0.72, 40);
		this.ridge(560, 0x102428, 0.9, 80);

		// water
		const water = new Graphics();
		water.rect(0, H * 0.62, W, H * 0.38).fill({ color: 0x132a2c, alpha: 1 });
		for (let i = 0; i < 16; i++) {
			const y = H * 0.63 + i * 18;
			const alpha = 0.11 - i * 0.005;
			water
				.moveTo(0, y)
				.bezierCurveTo(W * 0.25, y - 5, W * 0.5, y + 5, W, y)
				.stroke({ color: COLORS.mineral, alpha: Math.max(alpha, 0.02), width: 1 });
		}
		this.world.addChild(water);

		// shore shelf
		const shelf = new Graphics();
		shelf
			.moveTo(0, 600)
			.lineTo(180, 580)
			.lineTo(360, 606)
			.lineTo(560, 584)
			.lineTo(760, 608)
			.lineTo(980, 582)
			.lineTo(1200, 606)
			.lineTo(1400, 584)
			.lineTo(W, 600)
			.lineTo(W, H)
			.lineTo(0, H)
			.closePath()
			.fill({ color: 0x0b171c, alpha: 0.96 });
		shelf
			.moveTo(0, 640)
			.lineTo(220, 622)
			.lineTo(440, 646)
			.lineTo(680, 620)
			.lineTo(920, 648)
			.lineTo(1160, 622)
			.lineTo(1400, 646)
			.lineTo(W, 628)
			.lineTo(W, H)
			.lineTo(0, H)
			.closePath()
			.fill({ color: 0x081116, alpha: 0.9 });
		this.world.addChild(shelf);

		// foreground reeds
		const reeds = new Graphics();
		for (let i = 0; i < 26; i++) {
			const x = noise01(GENESIS_SEED, `reedx:${i}`) * W;
			const h = 70 + noise01(GENESIS_SEED, `reedh:${i}`) * 130;
			reeds
				.moveTo(x, H)
				.bezierCurveTo(x + 6, H - h * 0.5, x - 8, H - h * 0.8, x + 4, H - h)
				.stroke({ color: COLORS.deepTeal, alpha: 0.55, width: 1.4 });
		}
		this.world.addChild(reeds);
	}

	private ridge(y: number, color: number, alpha: number, offset: number): void {
		const g = new Graphics();
		g.moveTo(0, y);
		const points = 9;
		for (let i = 0; i <= points; i++) {
			const x = (W * i) / points;
			const peak = y - 40 - noise01(GENESIS_SEED, `ridge:${y}:${i}`) * 110;
			g.lineTo(x, peak);
			if (i < points) g.lineTo(x + W / points / 2, y - 10 - noise01(GENESIS_SEED, `valley:${y}:${i}`) * 40);
		}
		g.lineTo(W, H);
		g.lineTo(0, H);
		g.closePath().fill({ color, alpha });
		g.y = offset;
		this.world.addChild(g);
	}

	private buildMotes(): void {
		for (let i = 0; i < 42; i++) {
			const g = new Graphics();
			const r = 1 + noise01(GENESIS_SEED, `moter:${i}`) * 2.2;
			const amber = noise01(GENESIS_SEED, `motehue:${i}`) > 0.78;
			g.circle(0, 0, r).fill({ color: amber ? COLORS.amber : COLORS.mineral, alpha: 0.4 });
			g.x = noise01(GENESIS_SEED, `motex:${i}`) * W;
			g.y = 240 + noise01(GENESIS_SEED, `motey:${i}`) * 560;
			this.motesLayer.addChild(g);
			this.motes.push({
				g,
				vx: (noise01(GENESIS_SEED, `motovx:${i}`) - 0.5) * 0.18,
				vy: -0.04 - noise01(GENESIS_SEED, `motovy:${i}`) * 0.12,
				baseAlpha: 0.2 + noise01(GENESIS_SEED, `motea:${i}`) * 0.4,
				phase: noise01(GENESIS_SEED, `motep:${i}`) * Math.PI * 2
			});
		}
	}

	/* -------------------------------- POIs --------------------------------- */

	private createPoi(poi: PointOfInterest): void {
		const container = new Container();
		container.x = poi.position.x;
		container.y = poi.position.y;
		container.eventMode = 'static';
		container.cursor = 'pointer';
		container.hitArea = { contains: (x: number, y: number) => x * x + y * y <= (poi.radius + 18) ** 2 };

		const glow = new Graphics();
		glow.circle(0, 0, poi.radius + 26).fill({ color: poi.kind === 'AURALIS' ? COLORS.mineral : COLORS.amber, alpha: 0.05 });
		glow.circle(0, 0, poi.radius + 10).fill({ color: poi.kind === 'AURALIS' ? COLORS.mineral : COLORS.amber, alpha: 0.05 });
		container.addChild(glow);

		const art = new Graphics();
		this.drawPoiArt(art, poi.kind);
		art.scale.set(1.35);
		container.addChild(art);

		const ring = new Graphics();
		ring.circle(0, 0, poi.radius + 6).stroke({ color: COLORS.parchment, alpha: 0.5, width: 1 });
		ring.visible = false;
		container.addChild(ring);

		const label = new Text({
			text: poi.name.toUpperCase(),
			style: {
				fontFamily: 'JetBrains Mono, monospace',
				fontSize: 11,
				letterSpacing: 3,
				fill: COLORS.parchment,
				align: 'center'
			}
		});
		label.anchor.set(0.5);
		label.y = poi.radius + 26;
		label.alpha = 0;
		container.addChild(label);

		container.on('pointerover', () => {
			label.alpha = 0.9;
			glow.alpha = 1.6;
			this.app.canvas.style.cursor = 'pointer';
		});
		container.on('pointerout', () => {
			label.alpha = this.selected === poi.id ? 0.9 : 0;
			glow.alpha = 1;
			this.app.canvas.style.cursor = 'default';
		});
		container.on('pointertap', () => this.callbacks.onSelect(poi.id));

		this.poiLayer.addChild(container);
		this.views.set(poi.id, {
			poi,
			container,
			ring,
			label,
			glow,
			baseY: poi.position.y,
			phase: noise01(GENESIS_SEED, `phase:${poi.id}`) * Math.PI * 2,
			state: 'undiscovered'
		});
	}

	private drawPoiArt(g: Graphics, kind: PoiKind): void {
		switch (kind) {
			case 'STATION':
				g.ellipse(0, 8, 34, 14).fill({ color: 0x0a1418, alpha: 0.8 });
				g.arc(0, 6, 30, Math.PI, 0).fill({ color: 0x1d3a3b, alpha: 0.95 });
				g.arc(0, 6, 30, Math.PI, 0).stroke({ color: COLORS.mineral, alpha: 0.5, width: 1 });
				g.rect(-6, -18, 2, 24).fill({ color: COLORS.parchment, alpha: 0.5 });
				g.circle(0, -20, 2.4).fill({ color: COLORS.amber, alpha: 0.9 });
				break;
			case 'VEYRITE':
				g.poly([-18, 16, -8, -34, 2, 16]).fill({ color: COLORS.mineral, alpha: 0.55 });
				g.poly([2, 16, 12, -46, 22, 16]).fill({ color: 0xa9d3c4, alpha: 0.4 });
				g.poly([-30, 16, -22, -16, -14, 16]).fill({ color: COLORS.deepTeal, alpha: 0.9 });
				g.poly([-18, 16, -8, -34, 2, 16]).stroke({ color: COLORS.parchment, alpha: 0.28, width: 1 });
				g.poly([2, 16, 12, -46, 22, 16]).stroke({ color: COLORS.parchment, alpha: 0.28, width: 1 });
				break;
			case 'LITHARA':
				g.ellipse(0, 10, 30, 12).fill({ color: COLORS.rust, alpha: 0.35 });
				for (let i = 0; i < 7; i++) {
					const x = -22 + i * 7.4;
					g.circle(x, 4 - (i % 3) * 4, 5.4 - (i % 2) * 1.3).fill({ color: i % 2 ? COLORS.amber : COLORS.rust, alpha: 0.5 });
				}
				g.ellipse(0, 10, 30, 12).stroke({ color: COLORS.amber, alpha: 0.25, width: 1 });
				break;
			case 'AURALIS':
				g.moveTo(0, 26).bezierCurveTo(-4, 6, 6, -10, 0, -34).stroke({ color: COLORS.mineral, alpha: 0.7, width: 2 });
				g.moveTo(0, 26).bezierCurveTo(4, 8, -6, -6, 2, -26).stroke({ color: COLORS.mineral, alpha: 0.4, width: 1.4 });
				g.ellipse(0, -34, 9, 13).fill({ color: 0xa9e4d2, alpha: 0.35 });
				g.circle(0, -40, 3).fill({ color: 0xd8fff2, alpha: 0.9 });
				g.ellipse(0, 24, 20, 6).fill({ color: COLORS.mineral, alpha: 0.15 });
				break;
			case 'KORU':
				g.ellipse(0, 4, 22, 15).fill({ color: 0x2b3f3a, alpha: 0.95 });
				g.ellipse(8, -4, 11, 9).fill({ color: 0x35514a, alpha: 0.95 });
				g.circle(14, -8, 2.2).fill({ color: COLORS.amber, alpha: 0.9 });
				for (let i = 0; i < 4; i++) g.circle(-12 + i * 8, 2 - (i % 2) * 4, 3.4).fill({ color: COLORS.deepTeal, alpha: 0.8 });
				g.moveTo(-20, 10).lineTo(-26, 18).stroke({ color: 0x2b3f3a, width: 2 });
				g.moveTo(18, 10).lineTo(24, 18).stroke({ color: 0x2b3f3a, width: 2 });
				break;
			case 'SEALED_FAULT':
				g.poly([-34, 22, -28, -24, -12, 22]).fill({ color: 0x0b1519, alpha: 0.95 });
				g.poly([-10, 22, 0, -38, 12, 22]).fill({ color: 0x0e1b20, alpha: 0.95 });
				g.poly([14, 22, 22, -26, 34, 22]).fill({ color: 0x0b1519, alpha: 0.95 });
				g.poly([-10, 22, 0, -38, 12, 22]).stroke({ color: COLORS.amber, alpha: 0.35, width: 1 });
				g.circle(0, 2, 6).stroke({ color: COLORS.amber, alpha: 0.5, width: 1 });
				break;
		}
	}

	/* ------------------------------ interaction ----------------------------- */

	private attach(): void {
		this.app.stage.eventMode = 'static';
		this.app.stage.hitArea = { contains: () => true };
		this.app.stage.on('pointermove', (e: FederatedPointerEvent) => {
			const p = e.global;
			this.pointer.x = (p.x / this.app.screen.width - 0.5) * 2;
			this.pointer.y = (p.y / this.app.screen.height - 0.5) * 2;
		});
		this.resizeObserver = new ResizeObserver(() => this.layout());
		this.resizeObserver.observe(this.host);
		window.addEventListener('resize', this.layout);
	}

	private layout = (): void => {
		if (this.destroyed) return;
		const scale = Math.max(this.app.screen.width / W, this.app.screen.height / H);
		this.world.scale.set(scale);
		this.world.x = (this.app.screen.width - W * scale) / 2;
		this.world.y = (this.app.screen.height - H * scale) / 2;
	};

	/* -------------------------------- public -------------------------------- */

	setSelected(id: string | null): void {
		this.selected = id;
		for (const [poiId, view] of this.views) {
			const on = poiId === id;
			view.ring.visible = on;
			view.label.alpha = on ? 0.9 : 0;
		}
	}

	setStates(states: Record<string, DiscoveryState>): void {
		this.states = states;
		for (const [id, view] of this.views) {
			const state = states[id] ?? 'undiscovered';
			view.state = state;
			const discovered = state !== 'undiscovered';
			view.container.alpha = discovered ? 1 : 0.55;
			view.glow.alpha = discovered ? 1 : 0.45;
		}
	}

	setScanner(enabled: boolean): void {
		this.scanner = enabled;
		const fault = this.views.get('POI-FAULT');
		if (fault) {
			fault.container.alpha = enabled ? 1 : 0.3;
			fault.container.eventMode = 'static';
		}
	}

	/* --------------------------------- tick --------------------------------- */

	private tick = (): void => {
		this.time += this.app.ticker.deltaMS / 1000;
		const t = this.time;
		for (const mote of this.motes) {
			mote.g.x += mote.vx * 0.6;
			mote.g.y += mote.vy * 0.6;
			if (mote.g.y < 200) mote.g.y = 820;
			if (mote.g.x < -10) mote.g.x = W + 10;
			if (mote.g.x > W + 10) mote.g.x = -10;
			mote.g.alpha = mote.baseAlpha * (0.6 + 0.4 * Math.sin(t * 0.6 + mote.phase));
		}
		for (const view of this.views.values()) {
			view.container.y = view.baseY + Math.sin(t * 0.5 + view.phase) * 2.2;
			if (view.poi.kind === 'AURALIS') {
				view.glow.alpha = 0.8 + 0.35 * Math.sin(t * 1.4 + view.phase);
			}
			if (view.poi.kind === 'KORU') {
				view.container.x = view.poi.position.x + Math.sin(t * 0.3 + view.phase) * 6;
			}
		}
		// parallax
		this.poiLayer.x += (this.pointer.x * -14 - this.poiLayer.x) * 0.03;
		this.poiLayer.y += (this.pointer.y * -8 - this.poiLayer.y) * 0.03;
		this.motesLayer.x += (this.pointer.x * -26 - this.motesLayer.x) * 0.03;
		this.motesLayer.y += (this.pointer.y * -14 - this.motesLayer.y) * 0.03;
	};

	/* -------------------------------- cleanup ------------------------------- */

	destroy(): void {
		if (this.destroyed) return;
		this.destroyed = true;
		this.resizeObserver?.disconnect();
		window.removeEventListener('resize', this.layout);
		this.app.ticker.remove(this.tick);
		this.app.destroy(true, { children: true, texture: true });
	}
}

function lerpColor(a: number, b: number, t: number): number {
	const ar = (a >> 16) & 0xff;
	const ag = (a >> 8) & 0xff;
	const ab = a & 0xff;
	const br = (b >> 16) & 0xff;
	const bg = (b >> 8) & 0xff;
	const bb = b & 0xff;
	const r = Math.round(ar + (br - ar) * t);
	const g = Math.round(ag + (bg - ag) * t);
	const bl = Math.round(ab + (bb - ab) * t);
	return (r << 16) | (g << 8) | bl;
}
