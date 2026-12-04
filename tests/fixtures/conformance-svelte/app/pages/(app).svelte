<script module lang="ts">
  import type { PageMeta } from "hamur/app"
  import k78auth from "../middleware/k78auth.ts"

  export const meta = { middleware: k78auth } satisfies PageMeta
</script>

<script lang="ts">
  import { Outlet, useData } from "@hamur/adapter-svelte"

  const data = useData()
</script>

<section>
  <p>K62 group layout</p>
  <p>K62 group data: {JSON.stringify(data.value)}</p>
  <Outlet />
</section>
