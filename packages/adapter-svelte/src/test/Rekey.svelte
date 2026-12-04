<script lang="ts">
  import { setContext } from "svelte"
  import { useAsyncData } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let { app, slug, seen, calls }: { app: unknown; slug: { value: string }; seen: string[]; calls: string[] } = $props()
  setContext(APP_KEY, createSource({ app }))
  const result = useAsyncData(
    () => `post:${slug.value}`,
    async () => {
      calls.push(slug.value)
      return `data of ${slug.value}`
    },
  )
  $effect(() => {
    seen.push(`${result.status} ${result.data}`)
  })
  export const refresh = () => result.refresh()
</script>
