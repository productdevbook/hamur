<script lang="ts">
  let { ...rest }: { [attribute: string]: unknown } = $props()
</script>

<hr {...rest} />
