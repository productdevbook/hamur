<script module lang="ts">
  import type { PageMeta } from "hamur/app"
  import auth from "../middleware/auth.ts"

  export const meta = { layout: "admin", middleware: [auth] } satisfies PageMeta
</script>

<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"

  useHead({ title: "Admin" })
</script>

<h1>Admin</h1>
