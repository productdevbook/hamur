import { Directive, computed, inject, input, signal } from '@angular/core'
import { useMemo } from 'react'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import { providePrimitive, tokenOf } from '../../../src/internals/primitive'
import { TOOLBAR_ROOT } from '../../../src/internals/toolbarContext'
import { provideToolbarContext } from '../../../src/toolbar/toolbarParts'
import { currentHostInjector } from '../adapter'
import type { PartDef } from '../renderer'
import { useSignalValue } from '../signalHook'

const NONE = signal<undefined>(undefined)

@Directive({
  selector: '[testToolbarRootContext]',
  providers: [providePrimitive(toolbarPrimitive), provideToolbarContext],
})
/** Inputs of a programmatic host are set after its children's constructors ran: read them late. */
export class TestToolbarRootContext {
  readonly value = input<any>()

  constructor() {
    // A part renders in a Toolbar of the value's disabled state and orientation: its instance.
    inject(tokenOf(toolbarPrimitive)).options = computed(() => ({
      disabled: this.value()?.disabled ?? false,
      orientation: this.value()?.orientation ?? 'horizontal',
      loopFocus: true,
    }))
  }
}

/** The upstream conformance tests wrap a part in the context provider: the same token here. */
export const ToolbarRootContext = {
  Provider: {
    kind: 'part',
    directive: TestToolbarRootContext,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
}

/** The hook of upstream's context module, reading the token from the component that renders. */
export function useToolbarRootContext(optional?: boolean) {
  const injector = currentHostInjector()
  const context = injector.get(TOOLBAR_ROOT, null)
  if (context === null && !optional) {
    throw new Error(
      'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
    )
  }
  const snapshot = useMemo(
    () =>
      context === null
        ? NONE
        : computed(() => ({ disabled: context.disabled(), orientation: context.orientation() })),
    [context],
  )
  return useSignalValue(snapshot, injector)
}
