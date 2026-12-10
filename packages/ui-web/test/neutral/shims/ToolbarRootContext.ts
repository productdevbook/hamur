import { jsx } from '@hamur/ui-behavior-tests/jsx-runtime'
import { Toolbar } from '../../../src/toolbar'

/**
 * The upstream Toolbar tests wrap a part in the context provider with a hand-built value: on web
 * the parts read the `<hamur-toolbar>` around them, so the provider is one with that value.
 */
export const ToolbarRootContext = {
  Provider: ({
    value,
    children,
  }: {
    value?: { disabled?: boolean; orientation?: string }
    children?: unknown
  }) => jsx(Toolbar.Root, { disabled: value?.disabled, orientation: value?.orientation, children }),
}

export function useToolbarRootContext(): never {
  throw new Error('Base UI web: a part reads the toolbar around it; there is no context hook.')
}
