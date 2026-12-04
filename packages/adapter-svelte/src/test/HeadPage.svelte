<script lang="ts">
  import { setContext } from "svelte"
  import { useHead } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let { head, title }: { head: unknown; title: { value: string } } = $props()
  setContext(APP_KEY, createSource({ head }))
  useHead(() => ({ title: title.value }))
</script>
