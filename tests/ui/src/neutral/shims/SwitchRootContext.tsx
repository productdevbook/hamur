/**
 * The upstream Switch.Thumb test provides a stub `SwitchRootContext`. An adapter's context key is
 * private, so the stub's `Provider` renders a real `<Switch.Root>` around the thumb instead.
 */
import { Switch } from '@base-ui/react/switch'

export const SwitchRootContext = {
  Provider: (props: { value?: unknown; children?: unknown }) => (
    <Switch.Root>{props.children}</Switch.Root>
  ),
}
