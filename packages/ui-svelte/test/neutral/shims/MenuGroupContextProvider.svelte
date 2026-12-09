<script lang="ts">
  import type { Snippet } from 'svelte'
  import { provideMenuGroupContext } from '../../../src/menu/context.svelte'
  import type { MenuGroupRegister } from '../../../src/menu/context.svelte'

  let { value, children }: { value?: MenuGroupRegister; children?: Snippet } = $props()

  provideMenuGroupContext((next) => value?.(next))
</script>

{@render children?.()}
