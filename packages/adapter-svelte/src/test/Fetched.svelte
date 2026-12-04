<script lang="ts">
  import { useFetch } from "../index.ts"

  type Post = { id: number; secret: string }
  let { out }: { out: { clear?: () => void } } = $props()
  const result = useFetch<Post, Post, "id">("/api/x", { key: "k", pick: ["id"] })
  out.clear = result.clear
  // @ts-expect-error secret is not picked
  void result.data?.secret
</script>

<p>{result.data?.id ?? "loading"}</p>
