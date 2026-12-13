<script lang="ts">
	import { audio } from '$lib/audio/engine';

	let open = $state(false);
	let settings = $state({ ...audio.settings });

	function update(partial: Partial<typeof settings>): void {
		settings = { ...settings, ...partial };
		audio.setSettings(partial);
	}
</script>

<div class="audio">
	<button class="mute" onclick={() => { audio.start(); update({ muted: !settings.muted }); }} aria-label={settings.muted ? 'Activer le son' : 'Couper le son'}>
		{settings.muted ? '♪̸' : '♪'}
	</button>
	<button class="gear" onclick={() => (open = !open)} aria-label="Réglages audio">⚙</button>
	{#if open}
		<div class="popover panel">
			<div class="label">AUDIO</div>
			<label>
				<span>Volume général</span>
				<input type="range" min="0" max="1" step="0.05" value={settings.master} oninput={(e) => update({ master: Number(e.currentTarget.value) })} />
			</label>
			<label>
				<span>Ambiance</span>
				<input type="range" min="0" max="1" step="0.05" value={settings.ambient} oninput={(e) => update({ ambient: Number(e.currentTarget.value) })} />
			</label>
			<label>
				<span>Effets</span>
				<input type="range" min="0" max="1" step="0.05" value={settings.effects} oninput={(e) => update({ effects: Number(e.currentTarget.value) })} />
			</label>
			<p class="note">Le son démarre après votre première interaction.</p>
		</div>
	{/if}
</div>

<style>
	.audio {
		position: relative;
		display: flex;
		gap: 2px;
	}
	.mute,
	.gear {
		border: 1px solid var(--line);
		padding: 5px 8px;
		font-size: 12px;
		line-height: 1;
		color: rgba(213, 201, 169, 0.65);
	}
	.popover {
		position: absolute;
		top: 34px;
		right: 0;
		width: 210px;
		padding: 12px;
		display: grid;
		gap: 8px;
		background: rgba(12, 22, 28, 0.98);
		z-index: 30;
	}
	label {
		display: grid;
		gap: 3px;
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: rgba(213, 201, 169, 0.5);
	}
	input[type='range'] {
		accent-color: #77a99a;
		border: 0;
		background: transparent;
		padding: 0;
	}
	.note {
		margin: 2px 0 0;
		font-size: 9px;
		color: rgba(213, 201, 169, 0.35);
		line-height: 1.4;
	}
</style>
