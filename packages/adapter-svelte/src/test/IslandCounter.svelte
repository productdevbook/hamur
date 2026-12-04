<script lang="ts">
  let { start }: { start: number } = $props()
  const id = $props.id()
</script>

<button type="button" {id}>{`count ${start}`}</button>
