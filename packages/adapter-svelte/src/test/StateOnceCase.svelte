<script lang="ts">
  import { callOnce, clearState, useState } from "../index.ts"
  import { probe } from "./probe.ts"

  const count = useState("count", () => 0)
  count.value = 5
  clearState("count")
  void callOnce("k", () => void probe.calls.push("a"))
  void callOnce("k", () => void probe.calls.push("b"))
</script>

<p>x</p>
