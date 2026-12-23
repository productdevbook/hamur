<script lang="ts">
  import { useResponseHeader } from "hamur/app"
  import { useAppState } from "./contexts.ts"

  let { name, value }: { name: string; value: string } = $props()
  useResponseHeader(useAppState("HttpHeader")().app, name).set(value)
</script>
