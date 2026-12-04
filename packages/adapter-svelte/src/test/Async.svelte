<script lang="ts">
  import { useAsyncData } from "../index.ts"

  let { calls, lazy = false }: { calls: string[]; lazy?: boolean } = $props()
  const result = useAsyncData(
    "a",
    async () => {
      calls.push("a")
      return "A"
    },
    { default: () => "none", lazy },
  )
</script>

<p>{result.data} {result.status}</p>
