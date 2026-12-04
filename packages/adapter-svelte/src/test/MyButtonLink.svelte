<script lang="ts">
  import { useLink } from "../index.ts"
  import { keep } from "./link-probe.ts"

  let { to }: { to: string } = $props()
  const link = useLink(() => to, { replace: true })
  keep(link)
</script>

<a {...link.attrs} onclick={link.navigate}>Go</a>
