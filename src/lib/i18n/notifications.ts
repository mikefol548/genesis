import type { Locale } from './messages';
import type { Instrument } from '$lib/domain/types';
import { instrumentLabel, specimenKindLabel } from './content';

/**
 * Localizes notifications produced by the deterministic engine.
 * The engine keeps canonical English strings (used by tests and logs);
 * this layer is presentation only.
 */
export function localizeNotification(message: string, locale: Locale): string {
	if (locale !== 'fr') return message;

	const exact: Record<string, string> = {
		'Unknown location.': 'Lieu inconnu.',
		'Equipment energy too low. Return to the station to recharge.':
			'Énergie insuffisante. Retournez à la station pour recharger.',
		'Use the Resonance Scanner on this aperture.': 'Utilisez le Scanner de Résonance sur cette ouverture.',
		'The Resonance Scanner is not installed.': 'Le Scanner de Résonance n’est pas installé.',
		'Nothing collectable here.': 'Rien à prélever ici.',
		'Collection failed.': 'Prélèvement échoué.',
		'Sample capacity reached. Return to the station or discard a specimen.':
			'Capacité d’échantillons atteinte. Retournez à la station ou défaussez un spécimen.',
		'Equipment energy too low to collect a sample.': 'Énergie insuffisante pour prélever un échantillon.',
		'Equipment already fully charged.': 'L’équipement est déjà complètement chargé.',
		'Equipment recharged at Field Station Meridian.': 'Équipement rechargé à la Station de Terrain Méridienne.',
		'Unknown experiment.': 'Expérience inconnue.',
		'Equipment energy too low to run an experiment.': 'Énergie insuffisante pour lancer une expérience.',
		'Unknown hypothesis.': 'Hypothèse inconnue.',
		'Evidence source not found in the expedition record.': 'Source de preuve introuvable dans le dossier d’expédition.',
		'Discovery already validated.': 'Découverte déjà validée.',
		'Discovery validated. Resonance Scanner unlocked.': 'Découverte validée. Scanner de Résonance débloqué.'
	};
	if (exact[message]) return exact[message];

	let match = message.match(/^(\w+) survey recorded at (.+)\.$/);
	if (match) return `${instrumentLabel(match[1] as Instrument, 'fr')} : relevé enregistré à ${match[2]}.`;

	match = message.match(/^Specimen (.+) stored\.$/);
	if (match) return `Échantillon ${match[1]} stocké.`;

	match = message.match(/^Run (.+) recorded\.$/);
	if (match) return `Essai ${match[1]} enregistré.`;

	match = message.match(/^Hypothesis (.+) created\.$/);
	if (match) return `Hypothèse ${match[1]} créée.`;

	match = message.match(/^Evidence linked\. Hypothesis state: (\w+)\.$/);
	if (match) return `Preuve liée. État de l’hypothèse : ${match[1]}.`;

	match = message.match(/^This experiment requires a (\w+) specimen\. Collect one in the field\.$/);
	if (match) return `Cette expérience requiert un échantillon de type ${specimenKindLabel(match[1], 'fr')}. Récoltez-en un sur le terrain.`;

	match = message.match(/^Hypothesis must be here/);
	if (match) return message;

	return message;
}
