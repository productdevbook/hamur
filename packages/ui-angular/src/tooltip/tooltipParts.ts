import { inject } from '@angular/core'
import type { Signal, Type } from '@angular/core'
import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import { injectDefaultInputs } from '../internals/defaultInputs'
import { instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The inputs of `TooltipProvider` that a wrapping directive can give a default. */
export interface TooltipProviderDefaultInputs {
  delay?: number
  closeDelay?: number
}

/** The defaults `provideDefaultInputs(TooltipProvider, …)` gives on the provider's element. */
export const injectTooltipProviderDefaults = (owner: object) =>
  injectDefaultInputs<TooltipProviderDefaultInputs>(owner.constructor as Type<unknown>)

/** The provider's delays, from its inputs or the defaults of its element. */
export function injectTooltipProvider(owner: {
  delay: Signal<number | undefined>
  closeDelay: Signal<number | undefined>
}): PartHooks {
  const defaults = injectTooltipProviderDefaults(owner)
  return {
    options: () => ({
      delay: owner.delay() ?? defaults.delay,
      closeDelay: owner.closeDelay() ?? defaults.closeDelay,
    }),
  }
}

/** Gives a trigger the instance of the nearest `TooltipProvider`, which holds the delay group. */
export function injectTooltipTrigger(_owner: object) {
  const provider = inject(tokenOf(tooltipProviderPrimitive), { optional: true })
  return { props: () => ({ provider: provider ? instanceOf(provider) : null }) }
}
