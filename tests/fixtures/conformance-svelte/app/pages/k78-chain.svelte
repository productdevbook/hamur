<script module lang="ts">
  import { loadK78Chain } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k78Chain: read(loadK78Chain) }
</script>

<script lang="ts">
  import { Form, Link, Outlet, useData } from "@hamur/adapter-svelte"
  import { k78SignOut } from "#server"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.k78Chain
    },
  }
</script>

<main>
  <h1>K78 chain</h1>
  <p>Data: {JSON.stringify(data.value)}</p>
  <p><Link to="/k78-chain/a">Chain a</Link></p>
  <p><Link to="/k78-chain/b">Chain b</Link></p>
  <p><Link to="/k78">K78 hub</Link></p>
  <Form action={k78SignOut}><button>Sign out</button></Form>
  <Outlet />
</main>
