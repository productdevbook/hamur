<script lang="ts">
  import { AuthState, useUserSession } from "@hamur/auth/svelte"

  const session = useUserSession()
</script>

{#if $session.loggedIn}
  <button type="button" onclick={() => session.clear()}>Log out {$session.user?.name}</button>
{:else}
  <a href="/login">Log in</a>
{/if}

<AuthState>
  {#snippet children({ loggedIn, user })}<p>{loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p>{/snippet}
  {#snippet placeholder()}<p>Loading session</p>{/snippet}
</AuthState>
