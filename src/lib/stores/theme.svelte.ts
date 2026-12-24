import { cookies } from "$lib/cookies";
import { Themes } from "../../const/themes";

export type Theme = (typeof Themes)[number];

export const THEME_KEY = "theme";

const ThemeStateDefault = {
	lightTheme: "light",
	darkTheme: "dark",
	autoSwitching: true,
} as const;

export type ThemeState = {
	lightTheme: Theme;
	darkTheme: Theme;
	autoSwitching: boolean;
};

export const themeState = $state<ThemeState>(ThemeStateDefault);

export function deserializeThemeState(raw: string) {
	try {
		const value: unknown = JSON.parse(raw);
		if (!value || typeof value !== "object") return;

		const serialized = value as Partial<ThemeState>;
		const isTheme = (theme: unknown): theme is Theme =>
			typeof theme === "string" &&
			(Themes as readonly string[]).includes(theme);

		if (typeof serialized.autoSwitching === "boolean") {
			themeState.autoSwitching = serialized.autoSwitching;
		}
		if (isTheme(serialized.lightTheme)) {
			themeState.lightTheme = serialized.lightTheme;
		}
		if (isTheme(serialized.darkTheme)) {
			themeState.darkTheme = serialized.darkTheme;
		}
	} catch {
		// Ignore malformed persisted preferences and keep the defaults.
	}
}

$effect.root(() => {
	$effect(() => {
		cookies.set(THEME_KEY, JSON.stringify(themeState));
	});
});
