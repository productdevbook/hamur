import { Directive, inject, input } from '@angular/core'
import { MENU_RADIO_GROUP } from '../../../src/menu/context'
import type { PartDef } from '../renderer'

@Directive({
  selector: '[testMenuRadioGroupContext]',
  providers: [
    {
      provide: MENU_RADIO_GROUP,
      useFactory: () => {
        const context = inject(TestMenuRadioGroupContext)
        return {
          get value() {
            return context.value()?.value
          },
          setValue: (value: unknown, details: unknown) => context.value()?.setValue(value, details),
          get disabled() {
            return context.value()?.disabled ?? false
          },
        }
      },
    },
  ],
})
/** Inputs of a programmatic host are set after its children's constructors ran: read them late. */
export class TestMenuRadioGroupContext {
  readonly value = input<any>()
}

/** The upstream conformance tests wrap a part in the context provider: the same token here. */
export const MenuRadioGroupContext = {
  Provider: {
    kind: 'part',
    directive: TestMenuRadioGroupContext,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
}
