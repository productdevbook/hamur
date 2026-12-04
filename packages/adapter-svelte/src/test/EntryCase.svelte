<script lang="ts">
  import { useAsyncDataEntry } from "../index.ts"
  import { probe } from "./probe.ts"

  const entry = useAsyncDataEntry<number[]>("todos")
  probe.write = (next) => void (entry.data = next)
  const missing = useAsyncDataEntry("none")
</script>

<p>{JSON.stringify(entry.data)}|{String(missing.data)}</p>
