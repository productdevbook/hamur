<script module>
  import { guest } from "@hamur/auth/route-middleware"

  export const meta = { middleware: [guest] }
</script>

<script lang="ts">
  import { useUserSession } from "@hamur/auth/svelte"
  import { $fetch as request, navigateTo } from "hamur/app"

  const session = useUserSession()
  const login = async () => {
    await request("/login", { method: "POST" })
    await session.fetch()
    await navigateTo(location.pathname + location.search, { replace: true })
  }
</script>

<main>
  <h1>Login</h1>
  <button type="button" onclick={() => login()}>Log in</button>
</main>
