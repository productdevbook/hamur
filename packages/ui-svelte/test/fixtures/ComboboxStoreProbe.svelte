<script lang="ts">
  import { useComboboxRootContext } from '../../src/combobox'

  let { onStore }: { onStore: (store: ReturnType<typeof useComboboxRootContext>) => void } = $props()
  const store = useComboboxRootContext()
  // svelte-ignore state_referenced_locally
  onStore(store)
</script>
