<script lang="ts">
  import { createUseAsyncData } from "../index.ts"

  const useDoubled = createUseAsyncData({ transform: (n: number) => n * 2 })
  const a = useDoubled<number>("a", async () => 21)
  const b = useDoubled<number>("b", async () => 21, { transform: (n: number) => n + 1 })
</script>

<p>{a.data}|{b.data}</p>
