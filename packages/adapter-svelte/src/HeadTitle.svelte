<script lang="ts">
  import { useHead } from "./hooks/head.ts"

  let { title, template }: { title: string; template?: string } = $props()
  useHead(() => ({ title, titleTemplate: template }))
</script>
