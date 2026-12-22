import {
  LINK_CARD_LINKS_WARNING,
  dispatchClickWithModifiers,
  getLinkCardOpenFeatures,
  getLinkCardPress,
} from '@hamur/ui-core'
import type { LinkCardState } from '@hamur/ui-core'
import { definePrimitive } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree } from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { eventsAfterParts } from './keys-after-rows'
import { Timeout } from './popups/timeout'
import {
  PressOrigin,
  getComposedParent,
  hasTextSelectionIn,
  isInsideControl,
} from './surface-press'

export type LinkCardView = LinkCardState

const ROOT = '[data-slot="link-card"]'
const roots = new WeakMap<Element, PressOrigin>()
// By instance: a renderer that ends and restarts its effects gets a new api after its parts bound.
const bound = new WeakMap<AnyInstance, Set<HTMLAnchorElement>>()

export function closestLinkCard(element: Element | null): Element | null {
  for (let node = element; node; node = getComposedParent(node)) {
    if (roots.has(node) || node.matches(ROOT)) return node
  }
  return null
}

const isSurface = (target: Element, root: Element) =>
  closestLinkCard(target) === root && !isInsideControl(target, root)

const opensNewTab = (event: MouseEvent) =>
  event.shiftKey || (platform.os.apple ? event.metaKey : event.ctrlKey)

const openLink = (link: HTMLAnchorElement) =>
  void ownerWindow(link).open(link.href, '_blank', getLinkCardOpenFeatures(link.rel))

const clickLink = (link: HTMLAnchorElement, event: MouseEvent) =>
  dispatchClickWithModifiers(link, event, {
    detail: event.detail,
    pointerType: (event as PointerEvent).pointerType,
  })

function clickLinkHeld(link: HTMLAnchorElement, event: MouseEvent) {
  let prevented = false
  const view = ownerWindow(link)
  const hold = (click: MouseEvent) => {
    click.preventDefault()
    Object.defineProperties(click, {
      defaultPrevented: { configurable: true, get: () => prevented },
      preventDefault: {
        configurable: true,
        value: () => {
          prevented = true
        },
      },
    })
  }
  view.addEventListener('click', hold, { capture: true, once: true })
  clickLink(link, event)
  view.removeEventListener('click', hold, true)
  return !prevented
}

export interface LinkCardApi {
  attachRoot(root: Element): () => void
  attachLink(link: Element): () => void
  press(event: MouseEvent, root: Element): void
  holdMiddleButton(event: MouseEvent, root: Element): void
}

function createApi(context: {
  instance: AnyInstance
  state: object
  set(key: string, value: unknown): void
}): LinkCardApi {
  const state = context.state as LinkCardView
  const links = bound.get(context.instance) ?? new Set<HTMLAnchorElement>()
  bound.set(context.instance, links)
  const handled = new WeakSet<Event>()
  const checks = new Timeout()

  const getLink = () => {
    let first: HTMLAnchorElement | null = null
    for (const link of links) {
      if (
        !first ||
        first.compareDocumentPosition(link) & ownerWindow(link).Node.DOCUMENT_POSITION_PRECEDING
      ) {
        first = link
      }
    }
    return first
  }
  const sync = () => {
    const linked = Boolean(getLink()?.hasAttribute('href'))
    if (linked !== state.linked) context.set('linked', linked)
  }
  const decide = (event: MouseEvent, root: Element, type: 'click' | 'auxclick') => {
    const target = getTarget(event) as Element | null
    const onSurface =
      target !== null && closestLinkCard(target) === root && !roots.get(root)?.refused
    return getLinkCardPress({
      type,
      button: event.button,
      defaultPrevented: event.defaultPrevented,
      onSurface,
      insideControl: onSurface && isInsideControl(target, root),
      textSelected: hasTextSelectionIn(root as HTMLElement),
      href: Boolean(getLink()?.hasAttribute('href')),
    })
  }

  return {
    attachRoot(root) {
      const origin = new PressOrigin(root, (target) => isSurface(target, root))
      roots.set(root, origin)
      return () => {
        origin.dispose()
        roots.delete(root)
        checks.clear()
      }
    },
    attachLink(element) {
      const link = element as HTMLAnchorElement
      links.add(link)
      sync()
      const Mutations = ownerWindow(link).MutationObserver
      const observer = new Mutations(sync)
      observer.observe(link, { attributes: true, attributeFilter: ['href'] })
      if (process.env.NODE_ENV !== 'production') {
        checks.start(0, () => {
          if (links.size > 1) warn(LINK_CARD_LINKS_WARNING)
        })
      }
      return () => {
        observer.disconnect()
        links.delete(link)
        sync()
      }
    },
    press(event, root) {
      if (handled.has(event)) return
      handled.add(event)
      const press = decide(event, root, event.type as 'click' | 'auxclick')
      const link = getLink()
      if (press === 'ignore' || !link) return
      if (press === 'open') {
        event.preventDefault()
        openLink(link)
        return
      }
      // The click on the link takes this one's place, so an ancestor hears one click for a press.
      event.stopPropagation()
      const newTab = opensNewTab(event)
      // WebKit follows a dispatched click in the same tab, whatever its keys: no new tab, no download for Alt.
      if (!platform.engine.webkit || !(newTab || event.altKey)) clickLink(link, event)
      else if (clickLinkHeld(link, event) && newTab) openLink(link)
    },
    holdMiddleButton(event, root) {
      if (decide(event, root, 'auxclick') === 'open') event.preventDefault()
    },
  }
}

export const linkCardPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'link-card',
  state: () => ({ linked: false }),
  uses: [/* @__PURE__ */ eventsAfterParts({ root: ['click', 'auxclick'] }, { replaces: true })],
  api: (context): LinkCardApi => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: { 'data-linked': (state) => (state.linked ? '' : undefined) },
      on: {
        click: (event, part) => part.api.press(event, part.el),
        auxclick: (event, part) => part.api.press(event, part.el),
        mousedown: (event, part) => part.api.holdMiddleButton(event, part.el),
      },
      bind: (el, part) => part.api.attachRoot(el),
      state: (state): LinkCardState => ({ linked: state.linked }),
    }),
    link: slot({ bind: (el, part) => part.api.attachLink(el) }),
  }),
})

export const linkCardTags = {
  root: 'div',
  link: 'a',
} as const

export const linkCardDocs = {
  component: 'LinkCard',
  source: 'packages/ui-dom/src/link-card.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'LinkCardRoot',
      description:
        'The surface that follows its Link: a press outside its controls, with no text selected, acts\non the Link. Use `render` for a list item or a table row.\nRenders a `<div>` element.',
      attributes: {
        'data-linked': 'Present once the surface follows a Link that has an `href`.',
      },
    },
    Link: {
      slot: 'link',
      export: 'LinkCardLink',
      description:
        "The link of the card, one for each Root. Its text is the card's name for assistive\ntechnology. Use `render` for a router's link.\nRenders an `<a>` element.",
    },
  },
}

export const linkCardTree: PartTree = {
  component: 'LinkCard',
  root: {
    part: 'Root',
    children: [{ part: 'Link', props: { href: '#post' }, children: ['Title'] }],
  },
}
