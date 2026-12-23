import { ElementRef, inject, untracked } from '@angular/core'
import { announcementBannerPrimitive } from '@hamur/ui-dom/announcement-banner'
import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
import { injectCSP } from '../internals/csp'
import { appendNodes } from '../internals/dom'
import { createPrehydrationScript } from '../internals/prehydration'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

const scripts = new WeakMap<HTMLElement, () => void>()
const SCRIPT_OPTIONS = 'items dismissed storageKey storage'.split(' ')

export function injectAnnouncementBannerRoot(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  const csp = injectCSP()
  scripts.set(host, () => {
    const source = getAnnouncementBannerPrehydrationScript(
      Object.fromEntries(SCRIPT_OPTIONS.map((key) => [key, untracked(owner[key])])) as never,
    )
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
export const appendAnnouncementBannerScript = (host: HTMLElement) => scripts.get(host)!()

export function injectAnnouncementBannerItem(_owner?: unknown): PartHooks {
  const root = injectRoot(announcementBannerPrimitive)
  return { options: () => ({ root: instanceOf(root) }) }
}
