<script lang="ts" module>
  import { getContext, setContext } from 'svelte'
  import type { DrawerRootProps } from '@hamur/ui-svelte/drawer'

  // The root's props that `DrawerContent` writes as base-vega's attributes (as in shadcn); the
  // context holds props only, no state. Outside a `Drawer` it gives the root's defaults.
  export type DrawerContext = {
    hasSnapPoints: boolean
    modal: DrawerRootProps['modal']
    showSwipeHandle: boolean
    swipeDirection: NonNullable<DrawerRootProps['swipeDirection']>
  }

  const key = Symbol('drawer')

  const defaults: DrawerContext = {
    hasSnapPoints: false,
    modal: true,
    showSwipeHandle: false,
    swipeDirection: 'down',
  }

  export function getDrawerContext(): DrawerContext {
    return getContext<DrawerContext | undefined>(key) ?? defaults
  }

  function setDrawerContext(context: DrawerContext) {
    setContext(key, context)
  }
</script>

<script lang="ts">
  import { Drawer as DrawerPrimitive } from '@hamur/ui-svelte/drawer'

  // Base UI's root renders no element, so it takes no data-slot.
  let {
    modal = true,
    showSwipeHandle = false,
    snapPoints,
    swipeDirection = 'down',
    ...restProps
  }: DrawerRootProps & { showSwipeHandle?: boolean } = $props()

  setDrawerContext({
    get hasSnapPoints() {
      return snapPoints != null && snapPoints.length > 0
    },
    get modal() {
      return modal
    },
    get showSwipeHandle() {
      return showSwipeHandle
    },
    get swipeDirection() {
      return swipeDirection
    },
  })
</script>

<DrawerPrimitive.Root {modal} {snapPoints} {swipeDirection} {...restProps} />
