import { isShadowRoot } from '@floating-ui/utils/dom'
import {
  getSkipNavLinkHref,
  getSkipNavLinkMissingTargetWarning,
  getSkipNavLinkUnfocusableTargetWarning,
  isSkipNavLinkActivation,
} from '@hamur/ui-core/skip-nav-link'
import type { SkipNavLinkState } from '@hamur/ui-core/skip-nav-link'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import { visuallyHiddenCssText } from '@hamur/ui-core/visually-hidden'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import type { PartTree } from '@hamur/ui-core/primitive/index'

function findTarget(link: Element, targetId: string) {
  const root = link.getRootNode()
  const scope =
    isShadowRoot(root) || root.nodeType === root.DOCUMENT_NODE
      ? (root as ShadowRoot | Document)
      : ownerDocument(link)
  return scope.getElementById(targetId) as HTMLElement | null
}

function isFocused(element: HTMLElement) {
  return activeElement(ownerDocument(element)) === element
}

/**
 * Moves the focus to the element with `targetId` and scrolls it to the start of the view. Returns
 * `true` when it did, so the caller prevents the click; `false` leaves the click to the browser.
 */
export function activateSkipNavTarget(link: Element, targetId: string) {
  const target = findTarget(link, targetId)
  if (!target) {
    if (process.env.NODE_ENV !== 'production') {
      warn(getSkipNavLinkMissingTargetWarning(targetId))
    }
    return false
  }

  target.focus({ preventScroll: true })
  if (!isFocused(target)) {
    if (target.hasAttribute('tabindex')) {
      warnUnfocusable(targetId)
      return false
    }
    target.setAttribute('tabindex', '-1')
    target.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
    if (!isFocused(target)) {
      target.removeAttribute('tabindex')
      warnUnfocusable(targetId)
      return false
    }
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true })
  }

  target.scrollIntoView?.({ block: 'start', inline: 'nearest' })
  return true
}

function warnUnfocusable(targetId: string) {
  if (process.env.NODE_ENV !== 'production') {
    warn(getSkipNavLinkUnfocusableTargetWarning(targetId))
  }
}

/**
 * Calls `onRelease` once on the owner document's next `pointerup` or `pointercancel` after a
 * `pointerdown` on the link. Returns the cleanup.
 */
export function trackSkipNavLinkPress(link: Element, onRelease: () => void) {
  const doc = ownerDocument(link)
  const release = () => {
    cleanup()
    onRelease()
  }
  const cleanup = () => {
    doc.removeEventListener('pointerup', release, true)
    doc.removeEventListener('pointercancel', release, true)
  }
  doc.addEventListener('pointerup', release, true)
  doc.addEventListener('pointercancel', release, true)
  return cleanup
}

const skipNavLinkOptions = /* @__PURE__ */ defineOptions({
  targetId: /* @__PURE__ */ opt.string({
    default: 'main-content',
    doc: 'The `id` of the element that receives focus when it is activated.',
  }),
})

const revealed = (state: { focused: boolean; pressed: boolean }) => state.focused || state.pressed

/**
 * SkipNavLink as a primitive (01 · The primitive): a link hidden until it has focus or a pointer
 * is pressed on it, whose plain click moves the focus to `targetId`. Its `href` is always the
 * target's fragment, which an `href` prop does not replace.
 */
export const skipNavLinkPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'skip-nav-link',
  options: skipNavLinkOptions,
  state: () => ({ focused: false, pressed: false }),
  api: (context) => {
    let release: (() => void) | undefined
    const stop = () => {
      release?.()
      release = undefined
    }
    context.own(stop)
    return {
      /** The link has focus, or lost it. */
      focus(focused: boolean) {
        context.set('focused', focused)
      },
      /** A pointer is pressed on the link: revealed until the document's next release. */
      press(link: Element) {
        stop()
        context.set('pressed', true)
        release = trackSkipNavLinkPress(link, () => {
          release = undefined
          context.set('pressed', false)
        })
      },
      /** The link is in the page: revealed when it already has focus; returns the detach. */
      attach(link: Element) {
        if (activeElement(ownerDocument(link)) === link) context.set('focused', true)
        return stop
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      props: { href: /* @__PURE__ */ opt.string({ internal: true }) },
      attrs: {
        href: (_, options) => getSkipNavLinkHref(options.targetId),
        style: (state) => (revealed(state) ? undefined : visuallyHiddenCssText),
        'data-revealed': (state) => (revealed(state) ? '' : undefined),
      },
      on: {
        focus: (_, { api }) => api.focus(true),
        blur: (_, { api }) => api.focus(false),
        pointerdown: (_, { el, api }) => api.press(el),
        click(event, { el, options }) {
          if (isSkipNavLinkActivation(event) && activateSkipNavTarget(el, options.targetId)) {
            event.preventDefault()
          }
        },
      },
      bind: (el, part) => part.api.attach(el),
      state: (state): SkipNavLinkState => ({ revealed: revealed(state) }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const skipNavLinkTags = { root: 'a' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const skipNavLinkDocs = {
  component: 'SkipNavLink',
  source: 'packages/ui-dom/src/skip-nav-link.ts',
  parts: {
    SkipNavLink: {
      slot: 'root',
      export: 'SkipNavLink',
      description:
        'A link hidden until it is focused that moves the focus to the main content when activated.\nRenders an `<a>` element.',
      options: true,
      attributes: {},
      internal: ['data-revealed'],
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const skipNavLinkSamples = {
  targetId: [undefined, 'content'],
}

export const skipNavLinkTree: PartTree = {
  component: 'SkipNavLink',
  root: { part: 'SkipNavLink', options: true, children: ['Skip to content'] },
}
