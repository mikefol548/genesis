import { messages, type Locale } from './messages';

const STORAGE_KEY = 'genesis.locale';

/**
 * Reactive locale (Svelte 5 runes). French is the default; the choice is
 * persisted locally.
 */
class LocaleStore {
	current = $state<Locale>('fr');
	private initialized = false;

	init(): void {
		if (this.initialized || typeof localStorage === 'undefined') return;
		this.initialized = true;
		const saved = localStorage.getItem(STORAGE_KEY);
		if (saved === 'fr' || saved === 'en') this.current = saved;
	}

	set(locale: Locale): void {
		this.current = locale;
		if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, locale);
	}

	t(key: string, params?: Record<string, string | number>): string {
		const raw = messages[this.current][key] ?? messages.en[key] ?? key;
		if (!params) return raw;
		return raw.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
	}
}

export const i18n = new LocaleStore();
export type { Locale };
