/**
 * `@base-ui/react/use-render` for the neutral run. React's `useRender` returns an element a
 * function component returns in turn; Svelte's returns the element component and its props
 * (`{ component, props }`). A test-file function component here returns a neutral element, so the
 * shim calls the real hook and turns its result into the node of that component. Three
 * conversions of React-form input, which the hook itself does not take:
 *
 * - `render` is a neutral element or a function returning one, converted by the layer to a snippet
 *   the way every part's `render` is;
 * - `props` names are Svelte's (`class`, `onclick`);
 * - `ref` objects are read by the hook as they are.
 */
import { createElement } from '@hamur/ui-behavior-tests/neutral'
import { useRender as useSvelteRender } from '../../../src/use-render'
import { converter } from '../adapter.svelte'

function toSvelteAttrs(props: Record<string, unknown> | undefined) {
  if (!props) {
    return props
  }
  const out: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(props)) {
    if (name === 'className') {
      out.class = value
    } else if (/^on[A-Z]/.test(name)) {
      out[name.toLowerCase()] = value
    } else {
      out[name] = value
    }
  }
  return out
}

export function useRender(params: Parameters<typeof useSvelteRender>[0]) {
  const element = useSvelteRender({ ...params, props: toSvelteAttrs(params.props) })
  return element && converter.node(createElement(element.component, element.props))
}
