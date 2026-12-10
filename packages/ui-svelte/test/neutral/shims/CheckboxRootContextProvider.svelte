<script lang="ts">
  import type { Snippet } from 'svelte'
  import { setCheckboxRootContext } from '../../../src/checkbox/context'
  import type { CheckboxRootState } from '../../../src/checkbox/context'

  let { value, children }: { value: CheckboxRootState; children?: Snippet } = $props()

  setCheckboxRootContext({
    get state() {
      return value
    },
  })
</script>

{@render children?.()}
