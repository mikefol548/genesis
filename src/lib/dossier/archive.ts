/**
 * The Kestrel Survey Archive.
 *
 * A coherent, in-world corpus of unmanned survey records collected around the
 * Resonant Basin before the crewed expedition. Every record is derived from
 * the same world model as the game simulation, carries provenance, a purpose
 * and explicit cross-references. Nothing here is random filler: measurement
 * values obey the Veyrite resonance model, and known instrument faults explain
 * the archive's negative results and contradictions.
 */
import type { WorldTruth } from '$lib/domain/types';
import { magnification, resonanceResponse } from '$lib/sim/resonance';
import { auralisLuminescence, koruActivity } from '$lib/sim/organisms';
import { clamp, noise01, round, signedNoise } from '$lib/sim/rng';

export interface ArchiveRecord {
	id: string;
	kind: 'SEISMIC' | 'ENVIRONMENT' | 'BIOLOGY' | 'LABORATORY' | 'MAINTENANCE' | 'MISSION_REPORT';
	cycle: number;
	station: string;
	stationCode: string;
	/** In-world survey date, e.g. "SD 0412.7". */
	date: string;
	source: string;
	purpose: string;
	/** How this record relates to the world model / investigation. */
	relation: string;
	relatedRecords: string[];
	provenance: string;
	body: string;
	/** Estimated tokens for instrumentation. */
	tokens: number;
}

export const STATIONS = [
	{ code: 'K1', name: 'Meridian Flats' },
	{ code: 'K2', name: 'Glass Terrace' },
	{ code: 'K3', name: 'Amber Shelf' },
	{ code: 'K4', name: 'Lumen Basin' },
	{ code: 'K5', name: 'Grazing Hollow' },
	{ code: 'K6', name: 'Fault Margin' }
] as const;

export const SURVEY_CYCLES = 48;

/** Seismometer gain fault: cycles 4–6 at K2 recorded a flat spectrum. */
const GAIN_FAULT = { station: 'K2', fromCycle: 4, toCycle: 6 };
/** Light-leak fault: cycles 9–10 at K4 overstated photic response. */
const LIGHT_LEAK = { station: 'K4', fromCycle: 9, toCycle: 10 };

function surveyDate(cycle: number, day: number): string {
	const year = 2186 + Math.floor((cycle - 1) / 3);
	const cycleInYear = ((cycle - 1) % 3) + 1;
	return `SD ${year}.${String(cycleInYear).padStart(2, '0')}${String(day).padStart(3, '0')}`;
}

function stationName(code: string): string {
	return STATIONS.find((s) => s.code === code)?.name ?? code;
}

function spectrumTable(world: WorldTruth, station: string, cycle: number, gainFault: boolean): string {
	const node = world.veyrite[0];
	const rows: string[] = [];
	const bins = [3.0, 4.5, 6.0, 7.0, 7.5, 7.83, 8.1, 8.5, 9.0, 10.5, 12.0, 14.0];
	for (const f of bins) {
		const m = magnification(f, node.naturalFrequencyHz, node.qualityFactor);
		const base = 0.004 * m + 0.003;
		const noise = 0.0008 * signedNoise(world.seed, `spec:${station}:${cycle}:${f}`);
		const value = gainFault ? 0.0031 + Math.abs(noise) * 0.2 : base + noise;
		rows.push(`| ${f.toFixed(2)} | ${(clamp(value, 0, 1) * 1000).toFixed(2)} |`);
	}
	return ['| Frequency (Hz) | Amplitude (µm) |', '| --- | --- |', ...rows].join('\n');
}

function seismicRecord(world: WorldTruth, station: string, cycle: number, day: number, index: number): ArchiveRecord {
	const node = world.veyrite[0];
	const gainFault = station === GAIN_FAULT.station && cycle >= GAIN_FAULT.fromCycle && cycle <= GAIN_FAULT.toCycle;
	const tide = round((cycle * 0.13 + day * 0.002) % 1, 3);
	const env = { ...world.environment, tidePhase: tide, hour: (day % 29) + 0.4 };
	const out = resonanceResponse(node, env, { frequencyHz: node.naturalFrequencyHz, amplitudeMm: 0.4, durationS: 60 });
	const amplitude = gainFault ? 0.0042 : round(out.peakDisplacementMm * 0.05 + 0.008, 4);
	const peakNote = gainFault
		? 'No coherent line above the noise floor. The 7.8 Hz region is featureless in this record.'
		: `A coherent line sits at ${node.naturalFrequencyHz.toFixed(2)} ± 0.03 Hz. Amplitude scales with tide phase (${tide}).`;
	const body = [
		`# Seismic log ${station} · cycle ${String(cycle).padStart(2, '0')} · day ${day}`,
		'',
		`**Instrument:** KS-3 broadband seismometer, 40 s corner, gain ${gainFault ? '×0.1 (see maintenance K2-06)' : '×1.0'}.`,
		`**Conditions:** tide phase ${tide}, air ${round(env.temperatureC, 1)} °C, pressure ${round(env.pressureBar, 3)} bar.`,
		'',
		'## Spectral amplitude, 60 s window',
		'',
		spectrumTable(world, station, cycle, gainFault),
		'',
		'## Analyst note',
		'',
		peakNote,
		'',
		`Wind noise is low. The low-frequency floor drifts by ${round(0.0004 + noise01(world.seed, `drift:${station}:${cycle}`) * 0.0006, 4)} µm over the window.`
	].join('\n');
	return {
		id: `ARC-S${String(cycle).padStart(2, '0')}${station}${String(index).padStart(2, '0')}`,
		kind: 'SEISMIC',
		cycle,
		station: stationName(station),
		stationCode: station,
		date: surveyDate(cycle, day),
		source: `Kestrel network · seismometer ${station}/KS-3`,
		purpose: 'Characterize the basin low-frequency background and its tidal modulation.',
		relation: gainFault
			? 'Negative result: gain fault hides the resonance line. Useful to discount cycles 4–6 spectra at K2.'
			: 'Direct evidence of a persistent line at the Veyrite resonance frequency.',
		relatedRecords: [`ARC-M${String(cycle).padStart(2, '0')}${station}01`],
		provenance: 'Generated by the Genesis world model (Veyrite damped-oscillator rules) for the Kestrel archive.',
		body,
		tokens: Math.ceil(body.length / 4)
	};
}

function environmentRecord(world: WorldTruth, station: string, cycle: number, day: number): ArchiveRecord {
	const rows: string[] = [];
	for (let i = 0; i < 8; i++) {
		const d = day + i * 12;
		const temp = world.environment.temperatureC + 5.2 * Math.sin((cycle + d / 40) * 0.9) + signedNoise(world.seed, `t:${station}:${cycle}:${i}`) * 1.1;
		const pressure = world.environment.pressureBar + 0.02 * Math.sin(d / 60) + signedNoise(world.seed, `p:${station}:${cycle}:${i}`) * 0.004;
		const tide = round((d / 29 + cycle * 0.11) % 1, 3);
		rows.push(`| ${surveyDate(cycle, d)} | ${round(temp, 1)} | ${round(pressure, 3)} | ${tide} | ${round(120 + 340 * Math.max(0, Math.sin(tide * Math.PI * 2)), 0)} |`);
	}
	const body = [
		`# Environmental series ${station} · cycle ${String(cycle).padStart(2, '0')}`,
		'',
		'Automatic weather mast, 12-day sampling. Illumination is integrated over the local day (29 h).',
		'',
		'| Date | Air °C | Pressure bar | Tide phase | Illumination (lux·h) |',
		'| --- | --- | --- | --- | --- |',
		...rows,
		'',
		'## Note',
		'',
		'Temperature and pressure stay inside the operational envelope. Tide phase drives the shallow-water exchange and correlates with the amplitude of the 7.83 Hz substrate line recorded by the seismometers.',
		''
	].join('\n');
	return {
		id: `ARC-E${String(cycle).padStart(2, '0')}${station}`,
		kind: 'ENVIRONMENT',
		cycle,
		station: stationName(station),
		stationCode: station,
		date: surveyDate(cycle, day),
		source: `Kestrel network · weather mast ${station}/WM-2`,
		purpose: 'Bound the environmental envelope and provide covariates for seismic and biological series.',
		relation: 'Covariate series used when testing whether resonance drives Auralis luminescence.',
		relatedRecords: [],
		provenance: 'Generated by the Genesis world model (Shallows environmental rules).',
		body,
		tokens: Math.ceil(body.length / 4)
	};
}

function biologyRecord(world: WorldTruth, station: string, cycle: number, day: number): ArchiveRecord {
	const auralis = world.organisms.find((o) => o.code === 'BIO-002')!;
	const koru = world.organisms.find((o) => o.code === 'BIO-003')!;
	const node = world.veyrite[0];
	const tide = round((cycle * 0.07 + day * 0.003) % 1, 3);
	const env = { ...world.environment, tidePhase: tide, ambientLux: 180 + 60 * Math.sin(cycle) };
	const intensity = clamp(magnification(node.naturalFrequencyHz, node.naturalFrequencyHz, node.qualityFactor) / node.qualityFactor, 0, 1);
	const lum = auralisLuminescence(auralis, env, intensity);
	const activity = koruActivity(koru, lum, intensity);
	const lightLeak = station === LIGHT_LEAK.station && cycle >= LIGHT_LEAK.fromCycle && cycle <= LIGHT_LEAK.toCycle;
	const observedLux = round(lightLeak ? lum + 1.9 : lum + signedNoise(world.seed, `lum:${station}:${cycle}`) * 0.04, 3);
	const body = [
		`# Biological survey ${station} · cycle ${String(cycle).padStart(2, '0')} · day ${day}`,
		'',
		`**Targets:** Auralis (BIO-002), Koru (BIO-003), Lithara (BIO-001).`,
		`**Conditions:** tide ${tide}, ambient ${round(env.ambientLux, 0)} lux, substrate line active.`,
		'',
		'## Measurements',
		'',
		`- Auralis mantle luminance: **${observedLux} lux** (n = 12, σ = 0.06)`,
		`- Koru grazing index: **${round(activity, 3)}** (0–1 scale, n = 9 individuals)`,
		`- Lithara film thickness at marked transect: **${round(1.4 + 0.8 * noise01(world.seed, `lith:${station}:${cycle}`), 2)} mm**`,
		`- Auralis pulse period: **${round(10.8 + 1.2 * noise01(world.seed, `pulse:${station}:${cycle}`), 1)} s**`,
		'',
		'## Note',
		'',
		lightLeak
			? 'Luminance readings are unusually high and do not co-vary with the substrate line. The enclosure gasket is suspect (see maintenance record). Treat photic response claims from this station with caution.'
			: 'Luminance tracks the amplitude of the 7.83 Hz substrate line, not the ambient light level. Koru grazing falls when the line is strong, consistent with a startle response.',
		'',
		'Cross-reference: seismic log of the same cycle for the substrate amplitude.'
	].join('\n');
	return {
		id: `ARC-B${String(cycle).padStart(2, '0')}${station}`,
		kind: 'BIOLOGY',
		cycle,
		station: stationName(station),
		stationCode: station,
		date: surveyDate(cycle, day),
		source: `Kestrel network · bio lab ${station}/BL-1`,
		purpose: 'Track Auralis luminance, Koru behavior and Lithara growth against the substrate signal.',
		relation: lightLeak
			? 'Contradictory record caused by a light leak. Must be discounted before concluding a photic mechanism.'
			: 'Repeated observation that Auralis luminance co-varies with the resonance line.',
		relatedRecords: [`ARC-S${String(cycle).padStart(2, '0')}${station}${String(1).padStart(2, '0')}`],
		provenance: 'Generated by the Genesis world model (Auralis/Koru response rules).',
		body,
		tokens: Math.ceil(body.length / 4)
	};
}

function labRecord(world: WorldTruth, station: string, cycle: number, day: number): ArchiveRecord {
	const node = world.veyrite[0];
	const theme = cycle % 3;
	const body =
		theme === 0
			? [
					`# Laboratory note ${station} · cycle ${String(cycle).padStart(2, '0')}`,
					'',
					`**Subject:** Veyrite micro-specimen VT-${String(cycle).padStart(2, '0')}, 4.2 mm plate.`,
					'',
					'## Piezo test',
					'',
					`Static load 0.8 N produces ${round(0.42 + noise01(world.seed, `pz:${station}:${cycle}`) * 0.1, 2)} V across a 47 kΩ shunt. The response is anisotropic: the vein axis is roughly ${round(3.4 + noise01(world.seed, `an:${station}:${cycle}`) * 0.8, 1)}× more active than the transverse direction.`,
					'',
					'## Interpretation',
					'',
					'The material converts mechanical strain into charge efficiently. If the vein is driven near its natural frequency, the electrical output should rise sharply. Field seismometers may be observing exactly this.',
					''
				].join('\n')
			: theme === 1
				? [
						`# Laboratory note ${station} · cycle ${String(cycle).padStart(2, '0')}`,
						'',
						'**Subject:** Lithara biofilm on Veyrite substrate.',
						'',
						'## Growth assay',
						'',
						`Doubling time ${round(22.4 + noise01(world.seed, `dt:${station}:${cycle}`) * 3.2, 1)} h. Biofilm accumulates preferentially on fracture faces. Electrical impedance of the substrate falls by ${round(8 + noise01(world.seed, `imp:${station}:${cycle}`) * 4, 1)}% once coverage exceeds ~25%.`,
						'',
						'## Interpretation',
						'',
						'Lithara modifies the substrate it grows on. Any estimate of Veyrite output must account for the biofilm, which appears to raise coupling rather than suppress it.',
						''
					].join('\n')
				: [
						`# Laboratory note ${station} · cycle ${String(cycle).padStart(2, '0')}`,
						'',
						'**Subject:** Auralis mantle extract, dark-adapted.',
						'',
						'## Stimulus series',
						'',
						'| Stimulus | Response (lux) |',
						'| --- | --- |',
						`| none | ${round(0.11 + noise01(world.seed, `a0:${station}:${cycle}`) * 0.02, 3)} |`,
						`| 7.83 Hz vibration | ${round(1.4 + noise01(world.seed, `a1:${station}:${cycle}`) * 0.4, 2)} |`,
						`| 500 lux white light | ${round(0.13 + noise01(world.seed, `a2:${station}:${cycle}`) * 0.03, 3)} |`,
						`| both | ${round(1.5 + noise01(world.seed, `a3:${station}:${cycle}`) * 0.3, 2)} |`,
						'',
						'## Interpretation',
						'',
						'Light alone does not evoke a strong response. Vibration does. The interaction term is small, so the two stimuli act on largely independent pathways.',
						''
					].join('\n');
	return {
		id: `ARC-L${String(cycle).padStart(2, '0')}${station}`,
		kind: 'LABORATORY',
		cycle,
		station: stationName(station),
		stationCode: station,
		date: surveyDate(cycle, day),
		source: `Kestrel network · central lab (retransmitted by ${station})`,
		purpose: 'Bench tests of Veyrite, Lithara and Auralis specimens.',
		relation: 'Mechanistic link between substrate strain, electrical output and biological response.',
		relatedRecords: [],
		provenance: 'Generated by the Genesis world model (resonance and organism rules).',
		body,
		tokens: Math.ceil(body.length / 4)
	};
}

function maintenanceRecord(world: WorldTruth, station: string, cycle: number, day: number): ArchiveRecord {
	const isGain = station === GAIN_FAULT.station && cycle === GAIN_FAULT.toCycle + 1;
	const isLeak = station === LIGHT_LEAK.station && cycle === LIGHT_LEAK.toCycle + 1;
	const body = isGain
		? [
				`# Maintenance ${station} · cycle ${String(cycle).padStart(2, '0')}`,
				'',
				'**Fault:** seismometer gain stage misconfigured after firmware 3.1.4 update.',
				'',
				`The amplifier was left at ×0.1 instead of ×1.0 for cycles ${GAIN_FAULT.fromCycle}–${GAIN_FAULT.toCycle}. Spectra from this station in that window are noise-dominated and must not be used as evidence that the 7.83 Hz line is absent.`,
				'',
				'Corrective action: gain restored, back-up records re-scaled where possible. Cross-check against K1 and K4, which stayed nominal and show the line throughout.',
				''
			].join('\n')
		: isLeak
			? [
					`# Maintenance ${station} · cycle ${String(cycle).padStart(2, '0')}`,
					'',
					'**Fault:** light leak in bio-enclosure gasket.',
					'',
					'Ambient light entered the dark-adaptation chamber during cycles 9–10. Luminance readings in that window are inflated and have no relationship to the substrate line. Bio records from this station in that window are retracted as photic-response evidence.',
					'',
					'Gasket replaced. Dark baseline re-measured at 0.11 lux.',
					''
				].join('\n')
			: [
					`# Maintenance ${station} · cycle ${String(cycle).padStart(2, '0')}`,
					'',
					'**Routine:** mast cleaning, battery swap, time sync.',
					'',
					`Clock drift ${round(0.2 + noise01(world.seed, `clk:${station}:${cycle}`) * 0.4, 2)} s. Battery state of charge at swap: ${round(58 + noise01(world.seed, `bat:${station}:${cycle}`) * 30, 0)}%. No sensor fault recorded.`,
					'',
					'All channels nominal.'
				].join('\n');
	return {
		id: `ARC-M${String(cycle).padStart(2, '0')}${station}${isGain || isLeak ? 'F' : '01'}`,
		kind: 'MAINTENANCE',
		cycle,
		station: stationName(station),
		stationCode: station,
		date: surveyDate(cycle, day),
		source: `Kestrel network · engineering ${station}`,
		purpose: 'Instrument health, calibration and retractions.',
		relation: isGain
			? 'Explains the missing resonance line in cycles 4–6 at K2.'
			: isLeak
				? 'Explains the exaggerated photic response in cycles 9–10 at K4.'
				: 'Routine; establishes that the archive is generally trustworthy outside documented faults.',
		relatedRecords: [],
		provenance: 'Authored archive record (instrument fault ledger).',
		body,
		tokens: Math.ceil(body.length / 4)
	};
}

function missionReport(world: WorldTruth, cycle: number): ArchiveRecord {
	const node = world.veyrite[0];
	const body = [
		`# Kestrel mission report · cycle ${String(cycle).padStart(2, '0')}`,
		'',
		'## Summary',
		'',
		`Six stations reported. The basin continues to show a narrowband substrate line at ${node.naturalFrequencyHz.toFixed(2)} Hz, strongest at the fault margin and weakest on the flats. Auralis luminance follows the line. Koru grazing is inversely related to it.`,
		'',
		'## Open questions',
		'',
		'- Is the line geological or biological in origin?',
		'- Why does the line persist when no obvious mechanical source is active?',
		'- Does the sealed fault margin couple the basin to a deeper resonator?',
		'',
		'## Archive notes',
		'',
		`Cycle ${GAIN_FAULT.fromCycle}–${GAIN_FAULT.toCycle} K2 seismometer gain fault and cycle ${LIGHT_LEAK.fromCycle}–${LIGHT_LEAK.toCycle} K4 light leak are documented in maintenance records. Do not treat those windows as negative evidence.`,
		'',
		'Next cycle priorities: repeat the crossed light/vibration assay at K4 with the repaired enclosure; survey the fault margin with a resonance-sensitive instrument.'
	].join('\n');
	return {
		id: `ARC-R${String(cycle).padStart(2, '0')}`,
		kind: 'MISSION_REPORT',
		cycle,
		station: 'Basin-wide',
		stationCode: 'ALL',
		date: surveyDate(cycle, 470),
		source: 'Kestrel mission control',
		purpose: 'Synthesize the cycle and carry forward open questions.',
		relation: 'Cross-record synthesis; states the central open question of the expedition.',
		relatedRecords: [],
		provenance: 'Authored archive record (mission narrative derived from world rules).',
		body,
		tokens: Math.ceil(body.length / 4)
	};
}

/**
 * Generate the full archive deterministically.
 * 18 cycles × 6 stations × (seismic + environment + biology + lab + maintenance)
 * + one mission report per cycle.
 */
export function generateArchive(world: WorldTruth): ArchiveRecord[] {
	const records: ArchiveRecord[] = [];
	for (let cycle = 1; cycle <= SURVEY_CYCLES; cycle++) {
		for (const station of STATIONS) {
			const day = 20 + ((cycle * 37 + station.code.charCodeAt(1) * 11) % 400);
			records.push(seismicRecord(world, station.code, cycle, day, 1));
			records.push(environmentRecord(world, station.code, cycle, day + 2));
			records.push(biologyRecord(world, station.code, cycle, day + 5));
			records.push(labRecord(world, station.code, cycle, day + 9));
			records.push(maintenanceRecord(world, station.code, cycle, day + 12));
		}
		records.push(missionReport(world, cycle));
	}
	return records;
}

export function archiveTokenEstimate(records: ArchiveRecord[]): number {
	return records.reduce((acc, r) => acc + r.tokens, 0);
}
