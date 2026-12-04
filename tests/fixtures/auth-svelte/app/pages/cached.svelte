<script lang="ts">
  import { AuthState } from "@hamur/auth/svelte"
</script>

<main>
  <h1>Cached</h1>
  <AuthState>
    {#snippet children({ loggedIn, user })}
      <p>{loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p>
    {/snippet}
    {#snippet placeholder()}
      <p>Loading session</p>
    {/snippet}
  </AuthState>
</main>
