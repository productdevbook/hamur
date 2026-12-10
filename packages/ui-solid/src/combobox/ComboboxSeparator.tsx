import type { JSX } from '@solidjs/web'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import { listSeparator } from '../internals/ListboxSeparator'
import type { ListboxSeparatorProps } from '../internals/ListboxSeparator'

/**
 * A separator element accessible to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export const ComboboxSeparator: (props: ListboxSeparatorProps) => JSX.Element = listSeparator(
  comboboxPrimitive,
  true,
)
