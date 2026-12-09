<script lang="ts">
  import type { Snippet } from 'svelte'
  import { provideMenuRadioGroupContext } from '../../../src/menu/context.svelte'
  import type { MenuRadioGroupContext } from '../../../src/menu/context.svelte'

  let { value, children }: { value?: MenuRadioGroupContext; children?: Snippet } = $props()

  provideMenuRadioGroupContext({
    get value() {
      return value?.value
    },
    setValue: (next, details) => value?.setValue(next, details),
    get disabled() {
      return value?.disabled ?? false
    },
  })
</script>

{@render children?.()}
