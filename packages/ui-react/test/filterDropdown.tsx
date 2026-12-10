import * as React from 'react'
import { useRefWithInit } from '@hamur/ui-utils/useRefWithInit'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import { warn } from '@hamur/ui-utils/warn'
import {
  MENU_FILTER_MISSING_INPUT_WARNING,
  MenuFilterPopupInteraction,
} from '@hamur/ui-dom/popups/menuFilter'
import { useBaseUiId } from '../src/internals/useBaseUiId'
import { resolvePopupLabel } from '../src/internals/resolvePopupLabel'
import { useDirection } from '../src/internals/direction-context/DirectionContext'
import { mergeProps } from '../src/merge-props'
import { useFilterDropdownRootContext } from '../src/filter-dropdown/root/FilterDropdownRootContext'
import { FilterDropdownList } from '../src/filter-dropdown/list/FilterDropdownList'

export { FilterDropdownRoot as Root } from '../src/filter-dropdown/root/FilterDropdownRoot'
export { FilterDropdownInput as Input } from '../src/filter-dropdown/input/FilterDropdownInput'
export { FilterDropdownClear as Clear } from '../src/filter-dropdown/clear/FilterDropdownClear'
export { FilterDropdownEmpty as Empty } from '../src/filter-dropdown/empty/FilterDropdownEmpty'

// Stands in for the helper upstream keeps at `tests/ui-upstream/react/test/filterDropdown.tsx`, which imports
// `menu/filter-root/useMenuFilterPopup`; the primitive Menu has no such hook, its popup runs the
// same `MenuFilterPopupInteraction` from dom.
function useMenuFilterPopup(orientation: 'horizontal' | 'vertical') {
  const context = useFilterDropdownRootContext()
  const direction = useDirection()
  const { focusOwnerRef } = context

  const getParams = useStableCallback(() => ({
    open: context.open,
    focusOwnerRef,
    orientation,
    rtl: direction === 'rtl',
  }))
  const interaction = useRefWithInit(() => new MenuFilterPopupInteraction(getParams)).current

  React.useEffect(() => {
    if (context.open && focusOwnerRef.current === null) {
      warn(MENU_FILTER_MISSING_INPUT_WARNING)
    }
  }, [context.open, focusOwnerRef])

  return interaction.props as React.HTMLAttributes<HTMLDivElement>
}

export function Popup(props: React.ComponentProps<'div'>) {
  const { id: idProp, ...otherProps } = props
  const id = useBaseUiId(idProp)
  const { triggerId } = useFilterDropdownRootContext()
  const interactionProps = useMenuFilterPopup('vertical')
  return (
    <div
      {...mergeProps(
        { id, role: 'dialog', 'aria-labelledby': triggerId },
        interactionProps,
        otherProps,
      )}
    />
  )
}

export function List(props: React.ComponentProps<typeof FilterDropdownList>) {
  const { triggerId } = useFilterDropdownRootContext()
  const ariaLabelledBy = resolvePopupLabel(props, null, triggerId ?? null)
  return (
    <FilterDropdownList
      {...mergeProps<typeof FilterDropdownList>(
        { role: 'menu', 'aria-labelledby': ariaLabelledBy },
        props,
      )}
    />
  )
}
