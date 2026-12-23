<script lang="ts">
  import type { HeadInput } from "hamur/app"
  import { useHead } from "./hooks/head.ts"

  let props: Record<string, string> = $props()
  useHead(() => ({ bodyAttrs: { ...props } }))
</script>
