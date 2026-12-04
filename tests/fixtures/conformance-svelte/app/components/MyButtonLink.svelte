<script lang="ts">
  import { useLink } from "@hamur/adapter-svelte"

  let { to, label }: { to: string; label: string } = $props()
  const link = useLink(() => to)
</script>

<div>
  <p><a {...link.attrs}>{label}</a></p>
  <p><button onclick={link.navigate}>{label} button</button></p>
</div>
