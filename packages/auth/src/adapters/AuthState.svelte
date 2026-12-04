<script lang="ts">
  import type { Snippet } from "svelte"
  import type { AuthStateSlot } from "../runtime/store.ts"
  import { useUserSession } from "./svelte-session.ts"

  let { children, placeholder }: { children?: Snippet<[AuthStateSlot]>; placeholder?: Snippet } = $props()
  const session = useUserSession()
</script>

{#if $session.ready}
  {@render children?.({ loggedIn: $session.loggedIn, user: $session.user, clear: session.clear })}
{:else}
  {@render placeholder?.()}
{/if}
