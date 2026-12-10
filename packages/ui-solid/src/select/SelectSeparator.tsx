import type { JSX } from '@solidjs/web'
import { selectPrimitive } from '@hamur/ui-dom/select'
import { listSeparator } from '../internals/ListboxSeparator'
import type {
  ListboxSeparatorProps as SelectSeparatorProps,
  ListboxSeparatorState as SelectSeparatorState,
} from '../internals/ListboxSeparator'

export type { SelectSeparatorProps, SelectSeparatorState }

/**
 * A separator element accessible to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectSeparator: (props: SelectSeparatorProps) => JSX.Element = listSeparator(
  selectPrimitive,
  false,
)
