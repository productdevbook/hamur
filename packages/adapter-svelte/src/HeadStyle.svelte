<script lang="ts">
  import type { HeadInput } from "hamur/app"
  import { useHead } from "./hooks/head.ts"

  let props: NonNullable<HeadInput["style"]>[number] = $props()
  useHead(() => ({ style: [{ ...props }] }))
</script>
