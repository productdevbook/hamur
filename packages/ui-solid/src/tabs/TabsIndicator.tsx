import { Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { tabsIndicatorPrehydrationScript } from '@hamur/ui-dom'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { useIsHydrating } from '../internals/hydration'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TabsRootState } from './TabsRoot'
import { useTabsListInstance } from './TabsRoot'
import type { TabsTabPosition, TabsTabSize } from './TabsTab'

/**
 * A visual indicator that can be styled to match the position of the currently active tab.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsIndicator(props: TabsIndicatorProps): JSX.Element {
  const instance = useTabsListInstance()
  const csp = useCSPContext()
  // The pre-hydration script renders on the server and stays through the hydration; it is
  // removed once the indicator has mounted.
  const hydrating = useIsHydrating()
  const selected = useSelect(instance, (state) => state.value != null)
  const script = () =>
    hydrating() && (props.renderBeforeHydration ?? false)
      ? tabsIndicatorPrehydrationScript
      : undefined
  return (
    <>
      {usePart(instance, 'indicator', props as UsePartProps, 'span')}
      <Show when={selected() && script()}>
        <script nonce={csp().nonce} innerHTML={script()} />
      </Show>
    </>
  )
}

export interface TabsIndicatorState extends TabsRootState {
  /** The active tab position. */
  activeTabPosition: TabsTabPosition | null
  /** The active tab size. */
  activeTabSize: TabsTabSize | null
}

export interface TabsIndicatorProps
  extends
    PartProps<TabsIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to render itself before hydration.
   * This minimizes the time that the indicator isn't visible after server-side rendering.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace TabsIndicator {
  export type State = TabsIndicatorState
  export type Props = TabsIndicatorProps
}
