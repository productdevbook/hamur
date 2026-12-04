<script lang="ts">
  import { useUserSession } from "@hamur/auth/svelte"
  import { Link } from "@hamur/adapter-svelte"

  const session = useUserSession()
</script>

<main>
  <h1>Home</h1>
  <p>{$session.loggedIn ? `Welcome ${$session.user?.name}` : "Logged out"}</p>
  <button type="button" onclick={() => session.clear()}>Log out</button>
  <Link to="/admin">Admin</Link>
</main>
