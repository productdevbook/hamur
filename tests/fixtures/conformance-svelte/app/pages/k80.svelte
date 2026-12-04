<script module>
  import k80ctx from "../middleware/k80ctx.ts"

  export const meta = { middleware: [k80ctx] }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  const data = useData()
  const value = $derived(data.value as { user: string; greeting: string; side: string })
</script>

<main>
  <h1>K80</h1>
  <p>{`K80 user: ${value.user} · ${value.greeting} · set on ${value.side}`}</p>
  <p><Link to="/k80?again=1">K80 again</Link></p>
</main>
