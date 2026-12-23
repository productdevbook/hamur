<script lang="ts">
  import { setResponseStatus } from "hamur/app"
  import { useAppState } from "./contexts.ts"

  let { code, text }: { code: number; text?: string } = $props()
  setResponseStatus(useAppState("HttpStatusCode")().app, code, text)
</script>
