<script lang="ts">
  import type { HeadInput } from "hamur/app"
  import { useHead } from "./index.ts"

  let props: NonNullable<HeadInput["link"]>[number] = $props()
  useHead(() => ({ link: [{ ...props }] }))
</script>
