import { cookies } from "$lib/cookies";
import { requestWakeLock, wakelockAvailable } from "$lib/wakelock";

export type WakeLockState = {
	supported: boolean;
	enabled: boolean;
	wakeLockSentinel?: WakeLockSentinel;
};

export const WAKELOCK_KEY = "wakelock";

export const wakeLockState = $state<WakeLockState>({
	enabled: false,
	supported: wakelockAvailable(),
});

type SerializedWakeLockState = Omit<WakeLockState, "wakeLockSentinel">;

function serializeWakelockState() {
	const serialized: SerializedWakeLockState = {
		enabled: wakeLockState.enabled,
		supported: wakeLockState.supported,
	};

	cookies.set(WAKELOCK_KEY, JSON.stringify(serialized));
}

export async function deserializeWakelockState(raw: string) {
	try {
		const value: unknown = JSON.parse(raw);
		if (!value || typeof value !== "object") return;

		const serialized = value as Partial<SerializedWakeLockState>;
		const supported = wakelockAvailable();
		wakeLockState.supported = supported;
		wakeLockState.enabled = false;

		if (supported && serialized.enabled === true) {
			const sentinel = await requestWakeLock();
			if (sentinel) {
				wakeLockState.wakeLockSentinel = sentinel;
				wakeLockState.enabled = true;
			}
		}
	} catch {
		// Ignore malformed cookies and unavailable browser wake-lock permissions.
	}
}

$effect.root(() => {
	$effect(() => {
		serializeWakelockState();
	});
});
