import type { Locale } from './messages';
import type { Instrument } from '$lib/domain/types';
import type { PointOfInterest } from '$lib/domain/types';

/** French in-game content. English falls back to the canonical world data. */
const POI_FR: Record<string, { name: string; description: string; hint: string }> = {
	'POI-STATION': {
		name: 'Station de Terrain Méridienne',
		description:
			'Un abri de recherche préfabriqué ancré sur une dalle de basalte. Sa baie d’instruments est encore chargée et un casier scellé attend la première expédition.',
		hint: 'Baie d’équipement, casier à spécimens, liaison laboratoire.'
	},
	'POI-VEYRITE': {
		name: 'La Veine de Verre',
		description:
			'Un affleurement minéral translucide qui traverse le basalte comme un éclair figé. La surface bourdonne faiblement quand la marée tourne.',
		hint: 'Veine cristalline, bourdonnement mécanique, réponse piézoélectrique inconnue.'
	},
	'POI-LITHARA': {
		name: 'Croûte d’Ambre',
		description:
			'Un biofilm rouille-or s’étend sur une fracture du Veyrite, ses bords scintillants de grains minéraux piégés.',
		hint: 'Biofilm associé aux minéraux, éclat métallique, pousse le long des fractures.'
	},
	'POI-AURALIS': {
		name: 'Racines Lumineuses',
		description:
			'Un organisme translucide s’élève depuis les haut-fonds sur de profonds filaments racinaires. Son manteau luit doucement, en décalage avec l’eau.',
		hint: 'Flore translucide, manteau bioluminescent, système racinaire profond.'
	},
	'POI-KORU': {
		name: 'Creux de Pâture',
		description:
			'Un herbivore mobile broute la lisière d’Auralis, son dos cuirassé accrochant la lumière ambrée. Il se fige quand le sol vibre.',
		hint: 'Faune mobile, carapace articulée, se nourrit d’Auralis, réagit aux vibrations.'
	},
	'POI-FAULT': {
		name: 'Faille de Résonance',
		description:
			'Une bouche de caverne effondrée, scellée par un rideau de minéral sombre. Derrière, quelque chose émet une impulsion lente et régulière que les instruments ordinaires perçoivent à peine.',
		hint: 'Caverne scellée, signal basse fréquence périodique, équipement sensible requis.'
	}
};

export function poiName(poi: PointOfInterest, locale: Locale): string {
	return locale === 'fr' ? (POI_FR[poi.id]?.name ?? poi.name) : poi.name;
}

export function poiDescription(poi: PointOfInterest, locale: Locale): string {
	return locale === 'fr' ? (POI_FR[poi.id]?.description ?? poi.description) : poi.description;
}

export function poiHint(poi: PointOfInterest, locale: Locale): string {
	return locale === 'fr' ? (POI_FR[poi.id]?.hint ?? poi.observedHint) : poi.observedHint;
}

const INSTRUMENTS_FR: Record<Instrument, string> = {
	SCANNER: 'Scanner multispectral',
	SEISMOMETER: 'Sismomètre',
	SPECTROMETER: 'Spectromètre',
	LUMINOMETER: 'Luminomètre',
	BIOASSAY: 'Kit de bio-essai',
	RESONANCE_SCANNER: 'Scanner de résonance'
};

const INSTRUMENTS_EN: Record<Instrument, string> = {
	SCANNER: 'Multispectral scanner',
	SEISMOMETER: 'Seismometer',
	SPECTROMETER: 'Spectrometer',
	LUMINOMETER: 'Luminometer',
	BIOASSAY: 'Bioassay kit',
	RESONANCE_SCANNER: 'Resonance scanner'
};

export function instrumentLabel(instrument: Instrument, locale: Locale): string {
	return locale === 'fr' ? INSTRUMENTS_FR[instrument] : INSTRUMENTS_EN[instrument];
}

const SPECIMEN_FR: Record<string, string> = {
	MINERAL: 'minéral',
	BIOFILM: 'biofilm',
	FLORA: 'flore',
	FAUNA: 'faune'
};

export function specimenKindLabel(kind: string, locale: Locale): string {
	if (locale !== 'fr') return kind.toLowerCase();
	return SPECIMEN_FR[kind] ?? kind.toLowerCase();
}

/* ----------------------------- experiments ----------------------------- */

const EXPERIMENTS_FR: Record<string, { title: string; subtitle: string; description: string; target: string; params: Record<string, string> }> = {
	'EXP-E001': {
		title: 'Réponse mécanique du Veyrite',
		subtitle: 'Excitez un spécimen de Veyrite et mesurez sa réponse électrique.',
		description:
			'Balayez une excitation mécanique sur le spécimen et enregistrez le déplacement crête, la tension générée, le courant et l’échauffement. Cherchez une bande de résonance.',
		target: 'La Veine de Verre',
		params: { frequencyHz: 'Fréquence d’excitation', amplitudeMm: 'Amplitude d’excitation', durationS: 'Durée' }
	},
	'EXP-E002': {
		title: 'Réponse biologique d’Auralis',
		subtitle: 'Exposez un spécimen d’Auralis à une vibration et mesurez sa lumière.',
		description:
			'Appliquez une vibration contrôlée à un spécimen d’Auralis à une fréquence et un niveau de lumière choisis. Enregistrez la luminescence, la latence et la saturation.',
		target: 'Racines Lumineuses',
		params: { frequencyHz: 'Fréquence du stimulus', amplitudeMm: 'Amplitude du stimulus', lightPct: 'Lumière ambiante' }
	},
	'EXP-E003': {
		title: 'Comparaison de stimulus contrôlée',
		subtitle: 'Séparez la luminescence due à la lumière de celle due à la vibration.',
		description:
			'Quatre conditions croisées (aucun stimulus, vibration seule, lumière seule, les deux) et comparaison de la réponse lumineuse. Isole la variable réellement responsable.',
		target: 'Racines Lumineuses',
		params: { frequencyHz: 'Fréquence de vibration', amplitudeMm: 'Amplitude de vibration', lightPct: 'Condition lumineuse' }
	}
};

export function experimentTitle(defId: string, fallback: string, locale: Locale): string {
	return locale === 'fr' ? (EXPERIMENTS_FR[defId]?.title ?? fallback) : fallback;
}

export function experimentDescription(defId: string, fallback: string, locale: Locale): string {
	return locale === 'fr' ? (EXPERIMENTS_FR[defId]?.description ?? fallback) : fallback;
}

export function experimentTarget(defId: string, fallback: string, locale: Locale): string {
	return locale === 'fr' ? (EXPERIMENTS_FR[defId]?.target ?? fallback) : fallback;
}

export function parameterLabel(defId: string, key: string, fallback: string, locale: Locale): string {
	return locale === 'fr' ? (EXPERIMENTS_FR[defId]?.params[key] ?? fallback) : fallback;
}

const MEASUREMENTS_FR: Record<string, string> = {
	baselineLux: 'Référence',
	vibrationOnlyLux: 'Vibration seule',
	lightOnlyLux: 'Lumière seule',
	bothLux: 'Vibration + lumière',
	vibrationEffectLux: 'Effet vibration',
	lightEffectLux: 'Effet lumière',
	interactionLux: 'Interaction',
	peakDisplacementMm: 'Déplacement crête',
	voltageV: 'Tension',
	currentMicroA: 'Courant',
	resonanceIntensity: 'Intensité de résonance',
	heatingC: 'Échauffement',
	luminescenceLux: 'Luminescence',
	latencyMs: 'Latence',
	saturationPct: 'Saturation',
	surfaceTemperature: 'Température de surface',
	ambientPressure: 'Pression atmosphérique',
	ambientLight: 'Éclairement ambiant',
	hardness: 'Dureté de surface',
	piezoEstimate: 'Réponse piézoélectrique (estimée)',
	coverage: 'Couverture du biofilm',
	thickness: 'Épaisseur du biofilm',
	height: 'Hauteur du manteau',
	rootDepth: 'Profondeur racinaire observée',
	mass: 'Masse estimée',
	carapaceTemp: 'Température de la carapace',
	sealThickness: 'Épaisseur du scellement',
	vibrationAmplitude: 'Vibration du sol',
	dominantFrequency: 'Fréquence dominante',
	tidePhase: 'Phase de marée',
	veyrium: 'Veyrium',
	basalt: 'Verre basaltique',
	traceMetals: 'Métaux traces',
	refractiveIndex: 'Indice de réfraction',
	spectralPeak: 'Pic spectral',
	pulsePeriod: 'Période d’impulsion',
	growthRate: 'Taux de croissance',
	metabolicIndex: 'Indice métabolique',
	feedingRate: 'Taux de pâture',
	stressIndex: 'Indice de stress',
	signalFrequency: 'Fréquence du signal',
	signalAmplitude: 'Amplitude du signal',
	bearing: 'Relèvement vers la source'
};

export function measurementLabel(key: string, fallback: string, locale: Locale): string {
	return locale === 'fr' ? (MEASUREMENTS_FR[key] ?? fallback) : fallback;
}
