import { Directive, inject, input } from '@angular/core'
import { COMPOSITE_ROOT } from '../../../src/internals/composite'
import type { PartDef } from '../renderer'

@Directive({
  selector: '[testCompositeRootContext]',
  providers: [
    {
      provide: COMPOSITE_ROOT,
      useFactory: () => {
        const context = inject(TestCompositeRootContext)
        return {
          get highlightedIndex() {
            return context.value()?.highlightedIndex ?? 0
          },
          onHighlightedIndexChange: (...args: [number, boolean?]) =>
            context.value()?.onHighlightedIndexChange?.(...args),
          highlightItemOnHover: false,
          relayKeyboardEvent: (event: KeyboardEvent) =>
            context.value()?.relayKeyboardEvent?.(event),
        }
      },
    },
  ],
})
/** Inputs of a programmatic host are set after its children's constructors ran: read them late. */
export class TestCompositeRootContext {
  readonly value = input<any>()
}

/** The upstream conformance tests wrap a part in the context provider: the same token here. */
export const CompositeRootContext = {
  Provider: {
    kind: 'part',
    directive: TestCompositeRootContext,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
}
