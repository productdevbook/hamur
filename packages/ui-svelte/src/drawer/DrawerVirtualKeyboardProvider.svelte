<script lang="ts">
  import { drawerVirtualKeyboard, nearestDrawer } from '@hamur/ui-dom/drawer'
  import { useInstance } from '../internals/primitive.svelte'
  import { provideDrawerVirtualKeyboardContext } from './context'
  import type { DrawerVirtualKeyboardProviderProps } from './types'

  /** Gives the drawer's keyboard-aware focus and scroll handling to the fields it wraps. */
  let { children }: DrawerVirtualKeyboardProviderProps = $props()

  const root = useInstance('dialog')
  const instance = root ? nearestDrawer(root) : null
  if (!instance) {
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  const keyboard = drawerVirtualKeyboard(instance)
  $effect(() => keyboard.connect())
  provideDrawerVirtualKeyboardContext(keyboard)
</script>

{@render children?.()}
