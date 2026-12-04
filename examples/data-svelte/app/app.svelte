<script lang="ts">
  import { Outlet } from "@hamur/adapter-svelte"
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query"

  const client = new QueryClient()
</script>

<QueryClientProvider {client}>
  <Outlet />
</QueryClientProvider>
