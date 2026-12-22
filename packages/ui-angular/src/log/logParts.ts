import { ElementRef, effect, inject, untracked } from '@angular/core'
import { getLogPrehydrationScript } from '@hamur/ui-dom'
import { logJumpLabel, logPrimitive } from '@hamur/ui-dom/log'
import type { LogActions, LogApi } from '@hamur/ui-dom/log'
import { useContent } from '../internals/content'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { usePrehydrationScript } from '../internals/prehydration'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

/** `scrollToEnd()`, as `actionsRef` gives it. */
export function injectLogActions(): LogActions {
  const root = injectRoot(logPrimitive)
  return {
    scrollToEnd: () => (instanceOf(root).api as unknown as LogApi).scrollToEnd(),
  }
}

/** The Viewport; its prehydration script is the next sibling on the server, kept by the hydrating render. */
export function injectLogViewport(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  usePrehydrationScript(
    host,
    () => getLogPrehydrationScript(),
    () => owner.renderBeforeHydration(),
  )
  if (!ssr.server) {
    // The render that hydrates keeps the server's script.
    const restore = effect(() => {
      restore.destroy()
      if (!untracked(owner.renderBeforeHydration)) return
      const script = host.parentNode ? ssr.takeServerScript(host.parentNode) : null
      if (script && host.parentNode) host.parentNode.insertBefore(script, host.nextSibling)
    })
  }
  return {}
}

/** An Item is a part of its own key. */
export function injectLogItem(_owner: Owner): PartHooks {
  const key = newKey()
  return { props: () => ({ key }) }
}

/** JumpToEnd says how many Items are new unless the template gave it content. */
export function injectLogJumpToEnd(_owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const label = injectModel(injectRoot(logPrimitive), logJumpLabel)
  let managed: boolean | undefined
  useContent(
    host,
    () => label().value,
    () => (managed ??= host.childNodes.length === 0),
  )
  return {}
}
