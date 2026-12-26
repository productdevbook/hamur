import { ElementRef, PLATFORM_ID, inject } from '@angular/core'
import { contextMenuPrimitive } from '@hamur/ui-dom/menu-base'
import { rootHooks } from '../menu'
import { tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

type Owner = { [member: string]: any }

export const injectContextMenuRoot = (owner: Owner) =>
  rootHooks(owner, 'context-menu', contextMenuPrimitive)

export function injectContextMenuTrigger(_owner?: object): PartHooks {
  if (
    inject(tokenOf(contextMenuPrimitive), { optional: true })?.primitive !== contextMenuPrimitive
  ) {
    throw new Error(
      'Base UI: ContextMenuRootContext is missing. ContextMenu parts must be placed within <ContextMenu.Root>.',
    )
  }
  // The server's DOM drops a vendor property written through CSSOM; React's server markup keeps it.
  if (inject(PLATFORM_ID) === 'server') {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const authored = host.getAttribute('style')?.trim().replace(/;$/, '')
    host.setAttribute('style', `${authored ? `${authored}; ` : ''}-webkit-touch-callout: none;`)
  }
  return {}
}
