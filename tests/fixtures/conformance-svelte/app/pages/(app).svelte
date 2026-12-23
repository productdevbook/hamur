<script module lang="ts">
  import type { PageMeta } from "hamur/app"
  import k78auth from "../middleware/k78auth.ts"
  import { loadK62App } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k62App: read(loadK62App) }

  export const meta = { middleware: k78auth } satisfies PageMeta
</script>

<script lang="ts">
  import { Outlet, useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.k62App
    },
  }
</script>

<section>
  <p>K62 group layout</p>
  <p>K62 group data: {JSON.stringify(data.value)}</p>
  <Outlet />
</section>
