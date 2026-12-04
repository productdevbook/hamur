<script lang="ts">
  let { ...rest }: { [attribute: string]: unknown } = $props()
</script>

<svelte:element this="img" {...rest} />
