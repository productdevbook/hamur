<script lang="ts">
  import { menuPrimitive } from '@hamur/ui-dom/menu-base'
  import { useAnchoredPopupRoot } from '../internals/primitive-popup-anchored.svelte'
  import { useSubmenuRootOptions } from './menuParts.svelte'
  import type { MenuSubmenuRootProps } from './types'

  /** Groups all parts of a submenu. Doesn't render its own HTML element. */
  let {
    open,
    defaultOpen,
    onOpenChange,
    onOpenChangeComplete,
    onItemHighlighted,
    actionsRef,
    disabled,
    loopFocus,
    orientation,
    closeParentOnEsc,
    highlightItemOnHover,
    children,
    ...rest
  }: MenuSubmenuRootProps = $props()
  const uid = $props.id()
  const supplied = useSubmenuRootOptions(() => rest, uid)
  const popup = useAnchoredPopupRoot(
    menuPrimitive,
    () => ({
      open,
      defaultOpen,
      onOpenChange,
      onOpenChangeComplete,
      onItemHighlighted,
      actionsRef,
      disabled,
      loopFocus,
      orientation,
      closeParentOnEsc,
      highlightItemOnHover,
      ...supplied(),
    }),
    uid,
  )
</script>

{@render children?.({ payload: popup.payload })}
