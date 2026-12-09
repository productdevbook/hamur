<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte'
  import { Drawer, DrawerContent } from '../../../svelte/drawer'

  // An open drawer's content around `children` (its title, description or overlay).
  let {
    children,
    ...props
  }: Omit<ComponentProps<typeof Drawer>, 'children'> & { children?: Snippet } = $props()
</script>

<Drawer defaultOpen {...props}>
  <DrawerContent>{@render children?.()}</DrawerContent>
</Drawer>
