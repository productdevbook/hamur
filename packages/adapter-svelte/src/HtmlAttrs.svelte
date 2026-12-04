<script lang="ts">
  import type { HeadInput } from "hamur/app"
  import { useHead } from "./index.ts"

  let props: Record<string, string> = $props()
  useHead(() => ({ htmlAttrs: { ...props } }))
</script>
