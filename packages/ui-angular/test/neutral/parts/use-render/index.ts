/**
 * `useRender` for a function component of a test file. Angular's `useRender` applies props to an
 * existing element from a directive, so the function component gets what React's returns, an
 * element: a part whose directive calls the real `useRender` with these parameters. `render` and
 * `defaultTagName` choose the element, which is what the template does in Angular.
 */
import { Directive, input } from '@angular/core'
import { createElement } from '@hamur/ui-behavior-tests/neutral'
import { useRender as useRenderDirective } from '../../../../src/use-render'
import type { UseRenderRef } from '../../../../src/use-render'
import type { PartDef } from '../../renderer'

@Directive({ selector: '[testUseRender]' })
export class TestUseRender {
  readonly state = input<Record<string, any> | undefined>(undefined)
  readonly stateAttributesMapping = input<any>(undefined)
  readonly props = input<Record<string, any> | undefined>(undefined)
  readonly enabled = input<boolean | undefined>(undefined)
  readonly refs = input<UseRenderRef<HTMLElement>[] | undefined>(undefined)

  constructor() {
    useRenderDirective({
      state: () => this.state(),
      stateAttributesMapping: () => this.stateAttributesMapping(),
      props: () => this.props(),
      enabled: () => this.enabled(),
      ref: this.refs,
    })
  }
}

const UseRenderPart = {
  kind: 'part',
  directive: TestUseRender,
  tag: 'div',
  outputs: {},
} satisfies PartDef

export function useRender(params: {
  render?: unknown
  defaultTagName?: string
  ref?: unknown
  state?: Record<string, unknown>
  stateAttributesMapping?: unknown
  props?: Record<string, unknown>
  enabled?: boolean
}) {
  if (params.enabled === false) {
    return null
  }
  return createElement(UseRenderPart, {
    render: params.render ?? createElement(params.defaultTagName ?? 'div'),
    state: params.state,
    stateAttributesMapping: params.stateAttributesMapping,
    props: params.props,
    enabled: params.enabled,
    refs: params.ref === undefined ? undefined : [params.ref].flat(),
  })
}
