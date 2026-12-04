<script lang="ts">
  import type { HeadInput } from "hamur/app"
  import { useHead } from "./index.ts"

  let props: NonNullable<HeadInput["meta"]>[number] = $props()
  useHead(() => ({ meta: [{ ...props }] }))
</script>
