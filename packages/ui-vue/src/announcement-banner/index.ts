import type { AnnouncementBannerDismissedChangeDetails } from '@hamur/ui-core'
import {
  announcementBannerItemPrimitive,
  announcementBannerItemTags,
  announcementBannerPrimitive,
  announcementBannerTags,
} from '@hamur/ui-dom/announcement-banner'
import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
import { defineComponent, h } from 'vue'
import { usePrehydrationScript } from '../prehydration'
import { createBareParts, injectInstance } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'

export type {
  AnnouncementBannerItem as AnnouncementBannerMessage,
  AnnouncementBannerLabels,
  AnnouncementBannerStorage,
} from '@hamur/ui-core'
export type {
  AnnouncementBannerActions,
  AnnouncementBannerFinalFocus,
} from '@hamur/ui-dom/announcement-banner'
export { readAnnouncementBannerStorage } from '@hamur/ui-core'

export type AnnouncementBannerRootChangeEventDetails = AnnouncementBannerDismissedChangeDetails
export type AnnouncementBannerRootChangeEventReason =
  AnnouncementBannerDismissedChangeDetails['reason']

export interface AnnouncementBannerRootState {
  /** The value of the message that is shown, `null` for none. */
  current: string | null
}
export type AnnouncementBannerRegionState = AnnouncementBannerRootState
export type AnnouncementBannerStatusState = AnnouncementBannerRootState
export interface AnnouncementBannerItemState {
  /** The `value` of the message. */
  value: string
  /** Whether the message is the one shown. */
  current: boolean
  /** The transition status of the message. */
  transitionStatus: 'starting' | 'ending' | undefined
}
export type AnnouncementBannerCloseState = AnnouncementBannerItemState

/** The script in a component of its own: its `hydrating` flag flips once mounted. */
const PrehydrationScript = defineComponent({
  props: { script: { type: String, required: true } },
  setup: (props) => usePrehydrationScript(props.script),
})

/** The attributes the server's script and the first client render may disagree on. */
const allowMismatch = (options: object, attrs: Record<string, unknown>) =>
  getAnnouncementBannerPrehydrationScript(options as never)
    ? new Proxy(attrs, {
        get: (target, name, receiver) =>
          name === 'data-allow-mismatch' ? 'attribute' : Reflect.get(target, name, receiver),
        has: (target, name) => name === 'data-allow-mismatch' || Reflect.has(target, name),
        ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), 'data-allow-mismatch'])],
        getOwnPropertyDescriptor: (target, name) =>
          name === 'data-allow-mismatch'
            ? { value: 'attribute', enumerable: true, configurable: true, writable: true }
            : Reflect.getOwnPropertyDescriptor(target, name),
      })
    : attrs

const root: RootCapability = {
  props: {},
  setup: (_instance, props) => ({
    attrs: (attrs) => attrs,
    after: () => [],
    end: () => {
      const script = getAnnouncementBannerPrehydrationScript(props as never)
      return script ? [h(PrehydrationScript, { script })] : []
    },
  }),
}

const item: RootCapability = {
  props: {},
  before() {
    const banner = injectInstance(announcementBannerPrimitive)
    if (!banner) {
      throw new Error(
        'Base UI: AnnouncementBannerRootContext is missing. AnnouncementBanner parts must be placed within <AnnouncementBanner.Root>.',
      )
    }
    return () => ({ root: banner })
  },
  setup: () => {
    const banner = injectInstance(announcementBannerPrimitive)!
    return { attrs: (attrs) => allowMismatch(banner.options, attrs), after: () => [] }
  },
}

const region: PartLife = (part, _, attrs) => ({ attrs: allowMismatch(part.options, attrs) })
const rootParts = createBareParts(announcementBannerPrimitive, announcementBannerTags, root, {
  region,
})
const itemParts = createBareParts(announcementBannerItemPrimitive, announcementBannerItemTags, item)

/**
 * Holds the messages and which of them the reader dismissed, and shows one at a time. It is not the
 * `banner` landmark.
 * Renders a `<div>` element.
 */
export const AnnouncementBannerRoot = rootParts.Root

/**
 * The landmark around the messages, named by `labels.region`, hidden while none is shown.
 * Renders a `<section>` element.
 */
export const AnnouncementBannerRegion = rootParts.Region

/**
 * The visually hidden live region that says a message which arrives after the page loaded. Place it in
 * the Root, outside the Region.
 * Renders a `<div>` element.
 */
export const AnnouncementBannerStatus = rootParts.Status

/**
 * One message. It is hidden unless it is the one shown, and takes focus when the one before it is
 * dismissed.
 * Renders a `<div>` element.
 */
export const AnnouncementBannerItem = itemParts.Root

/**
 * The button that dismisses its message, named by `labels.close`. It renders nothing for a message that
 * is not dismissible.
 * Renders a `<button>` element.
 */
export const AnnouncementBannerClose = itemParts.Close

export const AnnouncementBanner = {
  Root: AnnouncementBannerRoot,
  Region: AnnouncementBannerRegion,
  Status: AnnouncementBannerStatus,
  Item: AnnouncementBannerItem,
  Close: AnnouncementBannerClose,
}
