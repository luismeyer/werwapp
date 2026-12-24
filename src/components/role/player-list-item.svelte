<script lang="ts">
import type { PlayerRole } from "$lib/stores/game.svelte";
import { t } from "$lib/stores/translations.svelte";

interface Props {
	role: PlayerRole;
	disabled?: boolean;
	onAdd?: () => void;
}

const { role, disabled = false, onAdd }: Props = $props();
</script>

<button class="avatar indicator w-full p-2 disabled:cursor-not-allowed disabled:opacity-50" {disabled} onclick={onAdd}>
	<div class="rounded w-8">
		<img alt="{role.name} character image" src={role.image} />
	</div>

	<span>
		{t(`narrator.${role.name}.name`)}
	</span>
</button>
