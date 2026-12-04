<script lang="ts">
  let { result, seen }: { result: { status: string; data: unknown }; seen: string[] } = $props()
  $effect(() => {
    seen.push(`${result.status} ${result.data}`)
  })
</script>
