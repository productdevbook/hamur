<script lang="ts">
  let { label }: { label: string } = $props()
  throw new Error(`island ${label}`)
</script>

<p>never</p>
