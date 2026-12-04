<script lang="ts">
  import { setContext } from "svelte"
  import { useHead } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let { head }: { head: unknown } = $props()
  setContext(APP_KEY, createSource({ head }))
  useHead({ title: "Layout", meta: [{ name: "layout" }] })
</script>
