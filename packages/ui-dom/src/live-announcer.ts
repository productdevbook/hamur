import { isShadowRoot } from '@floating-ui/utils/dom'
import {
  LIVE_ANNOUNCER_CLEAR_DELAY,
  LIVE_ANNOUNCER_MOUNT_DELAY,
  getLiveAnnouncerMissingWarning,
} from '@hamur/ui-core'
import type { AnnounceOptions, LiveAnnouncerPoliteness, LiveAnnouncerState } from '@hamur/ui-core'
import { definePrimitive } from '@hamur/ui-core/primitive/index'
import { visuallyHiddenCssText } from '@hamur/ui-core/visually-hidden'
import { createLogOnce } from '@hamur/ui-utils/createLogOnce'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest } from '@hamur/ui-utils/shadowDom'
import { LIVE_REGION_MARKER, getLiveRegionText } from './live-status'
import { Timeout } from './popups/timeout'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const HIDDEN_SELECTOR = '[hidden], [inert], [aria-hidden="true"]'

// Core's warning text carries the `Base UI:` prefix already.
const warnOnce = createLogOnce('warn')

interface Region {
  element: HTMLElement
  queue: string[]
  lastText: string
  scheduled: boolean
  hold: Timeout
  clear: Timeout
}

interface Announcer {
  element: HTMLElement
  mountedAt: number
  disposed: boolean
  regions: Record<LiveAnnouncerPoliteness, Region>
}

const announcers: Announcer[] = []

function createRegion(element: HTMLElement): Region {
  return {
    element,
    queue: [],
    lastText: '',
    scheduled: false,
    hold: new Timeout(),
    clear: new Timeout(),
  }
}

/**
 * Registers a mounted LiveAnnouncer: its element and its polite and assertive regions. Returns the
 * cleanup, which drops the messages it holds and its timers.
 */
export function registerLiveAnnouncer(
  element: HTMLElement,
  politeRegion: HTMLElement,
  assertiveRegion: HTMLElement,
) {
  const announcer: Announcer = {
    element,
    mountedAt: Date.now(),
    disposed: false,
    regions: { polite: createRegion(politeRegion), assertive: createRegion(assertiveRegion) },
  }
  announcers.push(announcer)

  return () => {
    announcer.disposed = true
    for (const region of Object.values(announcer.regions)) {
      region.queue = []
      region.hold.clear()
      region.clear.clear()
    }
    const index = announcers.indexOf(announcer)
    if (index !== -1) {
      announcers.splice(index, 1)
    }
  }
}

/** Has screen readers speak `message` through the mounted LiveAnnouncer nearest to focus. */
export function announce(message: string, options?: AnnounceOptions) {
  if (typeof document === 'undefined' || message.trim() === '') {
    return
  }

  const announcer = findAnnouncer()
  if (!announcer) {
    if (process.env.NODE_ENV !== 'production') {
      warnOnce(getLiveAnnouncerMissingWarning())
    }
    return
  }

  const region = announcer.regions[options?.politeness === 'assertive' ? 'assertive' : 'polite']
  if (!region.queue.includes(message)) {
    region.queue.push(message)
  }
  if (region.scheduled) {
    return
  }
  region.scheduled = true

  const hold = announcer.mountedAt + LIVE_ANNOUNCER_MOUNT_DELAY - Date.now()
  if (hold > 0) {
    region.hold.start(hold, () => write(announcer, region))
  } else {
    queueMicrotask(() => write(announcer, region))
  }
}

function write(announcer: Announcer, region: Region) {
  region.scheduled = false
  const messages = region.queue
  region.queue = []
  if (announcer.disposed || messages.length === 0) {
    return
  }

  const text = messages.join('\n')
  const marked = getLiveRegionText(text, region.lastText, region.element.textContent ?? '') !== text
  region.lastText = text

  const doc = ownerDocument(region.element)
  region.element.replaceChildren(
    ...messages.map((item, index) => {
      const child = doc.createElement('div')
      child.textContent =
        marked && index === messages.length - 1 ? `${item}${LIVE_REGION_MARKER}` : item
      return child
    }),
  )

  region.clear.start(LIVE_ANNOUNCER_CLEAR_DELAY, () => {
    region.element.replaceChildren()
    region.lastText = ''
  })
}

function findAnnouncer() {
  let best: Announcer | undefined
  let bestDepth = -1
  let doc = document
  let focused = activeElement(doc)
  while (focused?.localName === 'iframe') {
    const child = (focused as HTMLIFrameElement).contentDocument
    if (!child) break
    doc = child
    focused = activeElement(doc)
  }
  const chain = getAncestors(focused)
  const depths = new Map(chain.map((node, index) => [node, chain.length - index]))
  for (const announcer of announcers) {
    const { element } = announcer
    if (element.ownerDocument !== doc || !element.isConnected || closest(element, HIDDEN_SELECTOR))
      continue
    const depth = getSharedDepth(element, depths)
    if (depth >= bestDepth) {
      best = announcer
      bestDepth = depth
    }
  }
  return best
}

/** The depth of the deepest ancestor `element` shares with the focused element of its document. */
function getSharedDepth(element: HTMLElement, depths: Map<Node, number>) {
  for (const node of getAncestors(element)) {
    const depth = depths.get(node)
    if (depth !== undefined) {
      return depth
    }
  }
  return 0
}

function getAncestors(node: Node | null) {
  const ancestors: Node[] = []
  let current = node
  while (current) {
    ancestors.push(current)
    current = isShadowRoot(current) ? current.host : current.parentNode
  }
  return ancestors
}

type LiveAnnouncerSlot = 'root' | LiveAnnouncerPoliteness

const noState = (): LiveAnnouncerState => ({})

const region = (politeness: LiveAnnouncerPoliteness) => ({
  attrs: {
    role: politeness === 'assertive' ? 'alert' : 'status',
    'aria-live': politeness,
    'aria-atomic': 'true',
  },
  bind: (el: Element, part: { api: LiveAnnouncerApi }) =>
    part.api.attach(politeness, el as HTMLElement),
  state: noState,
})

const boundParts = new WeakMap<
  object,
  { elements: Partial<Record<LiveAnnouncerSlot, HTMLElement>>; release: (() => void) | undefined }
>()

export interface LiveAnnouncerApi {
  /** A part's element (its `bind`); the three registered register the announcer. Returns the detach. */
  attach(slot: LiveAnnouncerSlot, element: HTMLElement): () => void
}

/**
 * LiveAnnouncer as a primitive (01 · The primitive): a visually hidden `root` holding a `polite`
 * and an `assertive` region, which the renderer renders as the root's children. Once the three are
 * in the page the announcer is registered (`registerLiveAnnouncer`) and `announce()` reaches it.
 */
export const liveAnnouncerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'live-announcer',
  api: (context): LiveAnnouncerApi => {
    // One per instance: a renderer that keeps a destroyed instance (StrictMode) builds the api
    // again, while the parts stay bound.
    let bound = boundParts.get(context.instance)
    if (!bound) boundParts.set(context.instance, (bound = { elements: {}, release: undefined }))
    const parts = bound
    return {
      attach(slot, element) {
        const { elements } = parts
        elements[slot] = element
        const { root, polite, assertive } = elements
        if (root && polite && assertive) {
          parts.release?.()
          parts.release = registerLiveAnnouncer(root, polite, assertive)
        }
        return () => {
          if (elements[slot] === element) delete elements[slot]
          parts.release?.()
          parts.release = undefined
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: { style: visuallyHiddenCssText },
      bind: (el, part) => part.api.attach('root', el as HTMLElement),
      state: noState,
    }),
    polite: slot(region('polite')),
    assertive: slot(region('assertive')),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const liveAnnouncerTags = { root: 'div', polite: 'div', assertive: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const liveAnnouncerDocs = {
  component: 'LiveAnnouncer',
  source: 'packages/ui-dom/src/live-announcer.ts',
  parts: {
    LiveAnnouncer: {
      slot: 'root',
      export: 'LiveAnnouncer',
      description:
        'A visually hidden element holding a polite and an assertive live region, which `announce()`\nwrites its messages into.\nRenders a `<div>` element.',
      options: true,
      attributes: {},
    },
  },
  others: [
    {
      name: 'announce',
      description:
        'Has screen readers speak `message` through the mounted LiveAnnouncer nearest to focus.',
    },
  ],
}

export const liveAnnouncerTree: PartTree = {
  component: 'LiveAnnouncer',
  root: { part: 'LiveAnnouncer', options: true },
}
