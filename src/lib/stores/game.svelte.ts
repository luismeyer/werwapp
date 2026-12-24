import { cookies } from "$lib/cookies";
import {
	type PlayerRoleDef,
	RoleDefinitions,
	type UtilityRoleDef,
} from "../../const/roles";

export const GAME_KEY = "werwapp-game";
export const MAX_PLAYERS = 99;

export type PlayerRole = PlayerRoleDef & {
	amount: number;
};

export type UtilityRole = UtilityRoleDef;

export type Role = PlayerRole | UtilityRoleDef;

export type GameSate = {
	state: "setup" | "running" | "finished";
	phase: "day" | "night";
	isFading: boolean;
	nightCount: number;
	roles: Role[];
	currentRoleId?: string;
};

function createDefaultRoles(): Role[] {
	return RoleDefinitions.map((role) =>
		role.type === "player" ? { ...role, amount: 1 } : { ...role },
	);
}

const GameStateDefault: GameSate = {
	state: "setup",
	phase: "day",
	nightCount: 0,
	isFading: false,
	roles: createDefaultRoles(),
	currentRoleId: undefined,
};

export const gameState = $state<GameSate>({
	...GameStateDefault,
	roles: createDefaultRoles(),
});

export function resetGame() {
	gameState.state = GameStateDefault.state;
	gameState.phase = GameStateDefault.phase;
	gameState.nightCount = GameStateDefault.nightCount;
	gameState.roles = createDefaultRoles();
	gameState.currentRoleId = GameStateDefault.currentRoleId;
	gameState.isFading = GameStateDefault.isFading;
}

type SerializedGameState = Omit<GameSate, "roles" | "currentRole"> & {
	currentRoleId?: string;
	roles: Record<string, number>;
};

function serializeGameState() {
	const roles: Record<string, number> = {};
	for (const role of gameState.roles.filter((role) => role.type === "player")) {
		roles[role.id] = role.amount;
	}

	const serializedGame: SerializedGameState = {
		...gameState,
		currentRoleId: gameState.currentRoleId,
		roles,
	};

	cookies.set(GAME_KEY, JSON.stringify(serializedGame));
}

export function parseGameState(raw: string): SerializedGameState {
	const fallback: SerializedGameState = {
		state: "setup",
		phase: "day",
		isFading: false,
		nightCount: 0,
		roles: {},
	};

	try {
		const value: unknown = JSON.parse(raw);
		if (!value || typeof value !== "object") return fallback;

		const candidate = value as Partial<SerializedGameState>;
		if (
			(candidate.state !== "setup" &&
				candidate.state !== "running" &&
				candidate.state !== "finished") ||
			(candidate.phase !== "day" && candidate.phase !== "night") ||
			!Number.isSafeInteger(candidate.nightCount) ||
			(candidate.nightCount as number) < 0 ||
			!candidate.roles ||
			typeof candidate.roles !== "object" ||
			Array.isArray(candidate.roles)
		) {
			return fallback;
		}

		const roles: Record<string, number> = {};
		let remainingPlayers = MAX_PLAYERS;

		for (const role of RoleDefinitions) {
			if (role.type !== "player") continue;

			const amount = candidate.roles[role.id];
			const validAmount =
				typeof amount === "number" &&
				Number.isSafeInteger(amount) &&
				amount >= 0;
			const boundedAmount = Math.min(
				validAmount ? amount : 1,
				remainingPlayers,
			);

			roles[role.id] = boundedAmount;
			remainingPlayers -= boundedAmount;
		}

		return {
			state: candidate.state,
			phase: candidate.phase,
			isFading: false,
			nightCount: candidate.nightCount as number,
			currentRoleId:
				typeof candidate.currentRoleId === "string" &&
				RoleDefinitions.some((role) => role.id === candidate.currentRoleId)
					? candidate.currentRoleId
					: undefined,
			roles,
		};
	} catch {
		return fallback;
	}
}

export function deserializeGameState(raw: string) {
	const serializedGameState = parseGameState(raw);

	gameState.state = serializedGameState.state;
	gameState.phase = serializedGameState.phase;
	gameState.nightCount = serializedGameState.nightCount;
	gameState.isFading = false;
	gameState.currentRoleId = serializedGameState.currentRoleId;

	for (const role of gameState.roles) {
		if (role.type === "player") {
			const amount = serializedGameState.roles[role.id];
			role.amount = Number.isSafeInteger(amount) ? amount : 1;
		}
	}
}

$effect.root(() => {
	$effect(() => {
		serializeGameState();
	});
});
