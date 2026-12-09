import { Component, runInInjectionContext, viewChild } from '@angular/core'
import { useMemo } from 'react'
import {
  ToastAction,
  ToastArrow,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastPositioner,
  ToastProvider,
  ToastRoot,
  ToastTitle,
  ToastViewport,
  createToastManager,
  injectToastManager,
  toastRootStateAttributesMapping,
} from '../../../../src/toast'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import { instanceOf, tokenOf } from '../../../../src/internals/primitive'
import { PortalBridgeBase, TestNodes, currentHostInjector } from '../../adapter'
import type { PartDef } from '../../renderer'
import { useSignalValue } from '../../signalHook'

/** Bridge for `Toast.Portal`: the directive is on an `ng-template`, so it needs a template. */
@Component({
  selector: 'base-ui-test-toast-portal',
  imports: [ToastPortal, TestNodes],
  providers: [{ provide: PortalBridgeBase, useExisting: ToastPortalBridge }],
  host: { style: 'display: contents' },
  template: `<ng-template
    hamurToastPortal
    #portal="hamurToastPortal"
    [container]="props().container"
    [className]="props().className"
    [styleFn]="styleFn()"
    [attrs]="attrs()"
    ><ng-container testNodes
  /></ng-template>`,
})
export class ToastPortalBridge extends PortalBridgeBase {
  private readonly portal = viewChild<ToastPortal>('portal')

  constructor() {
    super()
    this.portalElement = () => this.portal()?.portal.element
  }

  styleFn() {
    const style = this.props().style
    return typeof style === 'function' ? style : style ? () => style : undefined
  }

  attrs() {
    const { container, className, style, ...rest } = this.props()
    return rest
  }
}

export { toastRootStateAttributesMapping }

/** The instance of the provider above the function component (the test files read `store.state`). */
export function useToastProviderContext() {
  const root = currentHostInjector().get(tokenOf(toastPrimitive), null)
  if (!root) {
    throw new Error('Base UI: useToastManager must be used within <Toast.Provider>.')
  }
  return instanceOf(root)
}

/** `useToastManager` for a function component of a test file. */
export function useToastManager() {
  const injector = currentHostInjector()
  const manager = useMemo(
    () => runInInjectionContext(injector, () => injectToastManager()),
    [injector],
  )
  const toasts = useSignalValue(manager.toasts, injector)
  return useMemo(
    () => ({
      toasts,
      add: manager.add,
      close: manager.close,
      update: manager.update,
      promise: manager.promise,
    }),
    [toasts, manager],
  )
}

export const Toast = {
  Provider: {
    kind: 'part',
    directive: ToastProvider,
    tag: 'div',
    outputs: {},
    noElement: true,
  } satisfies PartDef,
  Viewport: { kind: 'part', directive: ToastViewport, tag: 'div', outputs: {} } satisfies PartDef,
  Root: { kind: 'part', directive: ToastRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Content: { kind: 'part', directive: ToastContent, tag: 'div', outputs: {} } satisfies PartDef,
  Title: { kind: 'part', directive: ToastTitle, tag: 'h2', outputs: {} } satisfies PartDef,
  Description: {
    kind: 'part',
    directive: ToastDescription,
    tag: 'p',
    outputs: {},
  } satisfies PartDef,
  Close: { kind: 'part', directive: ToastClose, tag: 'button', outputs: {} } satisfies PartDef,
  Action: { kind: 'part', directive: ToastAction, tag: 'button', outputs: {} } satisfies PartDef,
  Portal: {
    kind: 'part',
    directive: ToastPortal,
    tag: 'div',
    outputs: {},
    template: ToastPortalBridge,
  } satisfies PartDef,
  Positioner: {
    kind: 'part',
    directive: ToastPositioner,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Arrow: { kind: 'part', directive: ToastArrow, tag: 'div', outputs: {} } satisfies PartDef,
  useToastManager,
  createToastManager,
}
