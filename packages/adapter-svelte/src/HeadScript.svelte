<script lang="ts">
  import type { HeadInput } from "hamur/app"
  import { useHead } from "./index.ts"

  let props: NonNullable<HeadInput["script"]>[number] = $props()
  useHead(() => ({ script: [{ ...props }] }))
</script>
