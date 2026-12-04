<script lang="ts">
  import { useHead } from "./index.ts"

  let { title, template }: { title: string; template?: string } = $props()
  useHead(() => ({ title, titleTemplate: template }))
</script>
