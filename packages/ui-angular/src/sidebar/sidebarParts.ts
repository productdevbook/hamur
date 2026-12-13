import { ElementRef, booleanAttribute, inject, untracked } from '@angular/core'
import { sidebarPrimitive } from '@hamur/ui-dom/sidebar'
import { getSidebarPrehydrationScript } from '@hamur/ui-dom/sidebar-prehydration'
import { injectCSP } from '../internals/csp'
import { appendNodes } from '../internals/dom'
import { createPrehydrationScript } from '../internals/prehydration'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

const scripts = new WeakMap<HTMLElement, () => void>()

/** With a local storage key, the prehydration script is the Root's last child (5.7). */
export function injectSidebarRoot(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  const csp = injectCSP()
  scripts.set(host, () => {
    const source = getSidebarPrehydrationScript({
      storageKey: untracked(owner.storageKey),
      storage: untracked(owner.storage),
      collapsedTo: untracked(owner.collapsedTo),
      minWidth: untracked(owner.minWidth),
      maxWidth: untracked(owner.maxWidth),
    })
    if (!source) return
    if (ssr.server) {
      appendNodes(host, createPrehydrationScript(host.ownerDocument, source, untracked(csp).nonce))
      return
    }
    // The render that hydrates keeps the server's script.
    const script = ssr.takeServerScript(host)
    if (script) appendNodes(host, script)
  })
  return {}
}

/** The script is the Root's last child: it reads its parent's children. */
export const appendSidebarScript = (host: HTMLElement) => scripts.get(host)!()

/** A Group or a MenuItem makes its instance with the sidebar's. */
export function injectSidebarSection(_owner?: unknown): PartHooks {
  const sidebar = injectRoot(sidebarPrimitive)
  return { options: () => ({ sidebar: instanceOf(sidebar) }) }
}
