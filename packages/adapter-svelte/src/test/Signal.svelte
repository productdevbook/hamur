<script lang="ts">
  import { setContext } from "svelte"
  import { useFetch } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let { app, slug, seen }: { app: unknown; slug: { value: string }; seen: string[] } = $props()
  setContext(APP_KEY, createSource({ app }))
  const item = useFetch(() => `/slow/${slug.value}`)
  const later = useFetch("/api/later", { immediate: false, dedupe: "defer" })
  $effect(() => {
    seen.push(`${item.status} ${later.status}`)
  })
  export const execute = () => later.execute()
</script>
