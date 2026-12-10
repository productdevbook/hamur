import { ElementRef, inject } from '@angular/core'
import {
  BREADCRUMB_ELLIPSIS_TEXT,
  BREADCRUMB_SEPARATOR_TEXT,
  breadcrumbPrimitive,
} from '@hamur/ui-dom/breadcrumb'
import { useContent } from '../internals/content'
import { useObservedAttribute } from '../internals/labelableHooks'
import { createRoot, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** Writes `text` into the host unless the template gave the host content of its own. */
export function useDefaultContent(text: string) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let managed: boolean | undefined
  useContent(
    host,
    () => text,
    () => (managed ??= host.childNodes.length === 0),
  )
}

/** The landmark takes no default name while the template names it (`aria-labelledby` may be bound). */
export function injectBreadcrumbRoot(_owner?: object): PartHooks {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return {
    props: (authored = {}) => ({
      'aria-label': authored['aria-label'],
      'aria-labelledby': labelledBy() ?? authored['aria-labelledby'],
    }),
  }
}

/** Outside a Root a part renders on a detached instance of its own; only the Collection needs a Root. */
export function injectBreadcrumbPart(_owner?: object): PartHooks {
  return {
    root:
      inject(tokenOf(breadcrumbPrimitive), { optional: true }) ?? createRoot(breadcrumbPrimitive),
  }
}

export function injectBreadcrumbSeparator(owner?: object): PartHooks {
  useDefaultContent(BREADCRUMB_SEPARATOR_TEXT)
  return injectBreadcrumbPart(owner)
}

export function injectBreadcrumbEllipsis(owner?: object): PartHooks {
  useDefaultContent(BREADCRUMB_ELLIPSIS_TEXT)
  return injectBreadcrumbPart(owner)
}
