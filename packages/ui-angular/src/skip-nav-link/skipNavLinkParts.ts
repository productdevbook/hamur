import { ElementRef, inject, untracked } from '@angular/core'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState } from '../internals/ssr'

export const toTargetId = (value: string | undefined) => value ?? 'main-content'

/** The link's `href` is the target's fragment: one the template wrote is dropped (the server's has gone already). */
export function injectSkipNavLink(_owner?: object): PartHooks {
  const ssr = injectSsrState()
  if (!untracked(ssr.hydrating)) {
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.removeAttribute('href')
  }
  return {}
}
