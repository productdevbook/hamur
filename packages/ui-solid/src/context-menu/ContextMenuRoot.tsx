import type { JSX } from '@solidjs/web'
import { contextMenuPrimitive, contextMenuTags } from '@hamur/ui-dom/menu-base'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import { renderMenuRoot } from '../menu/MenuRoot'
import type { MenuRootProps } from '../menu/MenuRoot'

export const contextMenuParts = anchoredPopupParts(
  contextMenuPrimitive,
  contextMenuTags,
  'ContextMenu',
)

/** The props of `Menu.Root` except the trigger ones: a context menu opens at the pointer. */
export interface ContextMenuRootProps extends Omit<
  MenuRootProps,
  | 'handle'
  | 'triggerId'
  | 'defaultTriggerId'
  | 'modal'
  | 'openOnHover'
  | 'delay'
  | 'closeDelay'
  | 'closeParentOnEsc'
  | 'children'
> {
  /**
   * @ignore
   * @deprecated This prop has no effect on Context Menu.
   */
  closeParentOnEsc?: boolean | undefined
  children?: JSX.Element
}

/**
 * A component that creates a context menu activated by right clicking or long pressing.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function ContextMenuRoot(props: ContextMenuRootProps): JSX.Element {
  return renderMenuRoot(props, contextMenuParts.Root, 'context-menu')
}
