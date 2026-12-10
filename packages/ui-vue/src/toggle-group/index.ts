import { toggleGroupPrimitive, toggleGroupTags } from '@hamur/ui-dom/toggle-group'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import type { ToggleGroupApi } from '@hamur/ui-core/toggle-group'
import type { ToggleGroupState } from '@hamur/ui-core'
import { useDirection } from '../direction'
import { createParts, injectInstance } from '../primitive'
import type { RootCapability } from '../primitive'
import { useOptionalToolbarRootContext, useToolbarGroupContext } from '../toolbar/context'

export type { ToggleGroupState }
export { useToggleGroupContext } from './context'
export type { ToggleGroupContextValue } from './context'

const groupParent: RootCapability = {
  props: {},
  late: true,
  setup(instance) {
    const toolbar = useOptionalToolbarRootContext()
    const toolbarGroup = useToolbarGroupContext()
    const toolbarInstance = injectInstance(toolbarPrimitive)
    const direction = useDirection()
    return {
      attrs(rest) {
        const api = instance.api as ToggleGroupApi & { setRtl(rtl: boolean): void }
        api.setToolbar(
          toolbar !== undefined,
          Boolean(toolbar?.disabled || toolbarGroup?.disabled),
          toolbarInstance ? (toolbarInstance.api as ToolbarApi).roving : undefined,
        )
        api.setRtl(direction.value === 'rtl')
        return rest
      },
      after: () => [],
    }
  },
}

const parts = createParts(toggleGroupPrimitive, toggleGroupTags, groupParent)

/**
 * Provides a shared state to a series of toggle buttons.
 * Renders a `<div>` element.
 */
export const ToggleGroup = parts.Root
