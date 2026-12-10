<script lang="ts">
  import { useSelectRootContext } from '../../src/select'

  let { onStore }: { onStore: (store: ReturnType<typeof useSelectRootContext>) => void } = $props()
  const store = useSelectRootContext()
  // svelte-ignore state_referenced_locally
  onStore(store)
</script>
