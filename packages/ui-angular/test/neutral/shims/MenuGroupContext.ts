import { Directive, inject, input } from '@angular/core'
import { MENU_GROUP } from '../../../src/menu/context'
import type { PartDef } from '../renderer'

@Directive({
  selector: '[testMenuGroupContext]',
  providers: [
    {
      provide: MENU_GROUP,
      useFactory: () => {
        const context = inject(TestMenuGroupContext)
        return (next: unknown) => context.value()?.(next)
      },
    },
  ],
})
/** Inputs of a programmatic host are set after its children's constructors ran: read them late. */
export class TestMenuGroupContext {
  readonly value = input<any>()
}

/** The upstream conformance tests wrap a part in the context provider: the same token here. */
export const MenuGroupContext = {
  Provider: {
    kind: 'part',
    directive: TestMenuGroupContext,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
}
