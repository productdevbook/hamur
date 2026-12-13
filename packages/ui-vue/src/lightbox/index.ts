import { Fragment, createTextVNode, getCurrentInstance, h } from 'vue'
import type { VNode } from 'vue'
import { getLightboxLabels, getLightboxPositionText } from '@hamur/ui-core'
import type {
  ImageLoadingStatus,
  LightboxChangeEventDetails,
  LightboxChangeReason,
  LightboxDirection,
  LightboxItem,
  LightboxLabels,
  LightboxOrientation,
  LightboxPlayingChangeEventDetails,
  LightboxPlayingChangeReason,
  LightboxWheelZoom,
  LightboxZoomChangeEventDetails,
  LightboxZoomChangeReason,
} from '@hamur/ui-core'
import {
  createLightboxHandle,
  getLightboxRenderedItems,
  LightboxHandle,
  lightboxPrimitive,
  lightboxTags,
  parseLightboxRenderedItems,
} from '@hamur/ui-dom/lightbox'
import type { LightboxRootActions } from '@hamur/ui-dom/lightbox'
import { useOption } from '../primitive'
import type { PartLife } from '../primitive'
import { popupParts } from '../primitive-popup'

export type {
  ImageLoadingStatus,
  LightboxChangeEventDetails,
  LightboxChangeReason,
  LightboxItem,
  LightboxLabels,
  LightboxOrientation,
  LightboxPlayingChangeEventDetails,
  LightboxPlayingChangeReason,
  LightboxRootActions,
  LightboxWheelZoom,
  LightboxZoomChangeEventDetails,
  LightboxZoomChangeReason,
}

export interface LightboxPopupState {
  /** Whether the viewer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
  /** Whether the viewer is nested within a parent dialog. */
  nested: boolean
  /** Whether the viewer has nested dialogs open. */
  nestedDialogOpen: boolean
  /** Whether the current image is zoomed in. */
  zoomed: boolean
  /** Whether a swipe between items is in progress. */
  swiping: boolean
  /** Whether a swipe down to close is in progress. */
  dismissing: boolean
  /** Whether the slideshow runs. */
  playing: boolean
  /** Whether the viewer is fullscreen. */
  fullscreen: boolean
}
export interface LightboxControlState {
  /** Whether the control cannot be used. */
  disabled: boolean
}
export interface LightboxViewportState {
  /** Whether the current image is zoomed in. */
  zoomed: boolean
  /** Whether a swipe between items is in progress. */
  swiping: boolean
  /** The axis the items move on. */
  orientation: LightboxOrientation
}
export interface LightboxValueState {
  /** The index of the item shown, 0-based. */
  value: number
  /** The number of items. */
  count: number
}
export interface LightboxSlideState {
  /** The item's index. */
  index: number
  /** Whether the item is the one shown. */
  current: boolean
  /** The way the viewer last moved. */
  direction: LightboxDirection | null
  /** The loading status of the item's image. */
  status: ImageLoadingStatus
}
export interface LightboxImageState {
  /** The item's index. */
  index: number
  /** The loading status of the image. */
  status: ImageLoadingStatus
  /** Whether the image is zoomed in. */
  zoomed: boolean
}
export interface LightboxThumbnailState {
  /** The item's index. */
  index: number
  /** Whether the item is the one shown. */
  current: boolean
}

const selectItems = (_: unknown, options: { items: readonly LightboxItem[] }) => options.items
const selectValue = (state: { value: number }, options: { items: readonly LightboxItem[] }) =>
  Math.min(Math.max(0, Math.trunc(state.value) || 0), Math.max(0, options.items.length - 1))
const selectLabels = (_: unknown, options: { labels?: Partial<LightboxLabels> }) => options.labels

interface LightboxViewportSlots {
  default?: (slot: { state: LightboxViewportState }) => VNode[]
  /** Rendered once per item the Viewport keeps: the current one and `preload` on each side. */
  item?: (slot: { item: LightboxItem; index: number }) => VNode[]
}

/** The `item` slot renders once per item of the window, keyed by its index. */
const viewportLife: PartLife<{}, LightboxViewportSlots> = (instance) => {
  const vm = getCurrentInstance()
  const window = useOption(instance, getLightboxRenderedItems)
  const items = useOption(instance, selectItems)
  return {
    children: (slot) => {
      const named = vm?.slots.item as LightboxViewportSlots['item']
      const raw = vm?.vnode.children as { default?: (...args: unknown[]) => unknown } | null
      const fn = raw && typeof raw === 'object' ? raw.default : undefined
      const each = named
        ? (index: number) => named({ item: items.value[index], index })
        : typeof fn === 'function' && fn.length > 1
          ? (index: number) =>
              (vm!.slots.default as unknown as (item: unknown, index: number) => VNode[])(
                items.value[index],
                index,
              )
          : null
      if (!each) return slot
      return () =>
        parseLightboxRenderedItems(window.value).map((index) =>
          h(Fragment, { key: index }, each(index)),
        )
    },
  }
}

/** The position as text, or what the default slot makes of `{ value, count }`. */
const valueLife: PartLife = (instance) => {
  const value = useOption(instance, selectValue)
  const items = useOption(instance, selectItems)
  const labels = useOption(instance, selectLabels)
  return {
    children:
      (slot) =>
      ({ state }) => {
        if (slot) return (slot as (slot: object) => VNode[])({ ...state, state })
        const text = getLightboxPositionText(
          getLightboxLabels(labels.value).value,
          value.value,
          items.value.length,
        )
        return [createTextVNode(text)]
      },
  }
}

const parts = popupParts(lightboxPrimitive, lightboxTags, 'Lightbox', {}, {
  lives: { viewport: viewportLife, value: valueLife },
})

/**
 * Groups all parts of the lightbox: a modal viewer of a collection of images, opened from a
 * Trigger at an index.
 * Doesn't render its own HTML element.
 */
export const LightboxRoot = parts.Root
/**
 * A button that opens the lightbox at its `index`.
 * Renders a `<button>` element.
 */
export const LightboxTrigger = parts.Trigger
/**
 * A portal element that moves the popup to a different part of the DOM.
 * Renders a `<div>` element.
 */
export const LightboxPortal = parts.Portal
/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 */
export const LightboxBackdrop = parts.Backdrop
/**
 * The viewer: a modal dialog holding the controls, the Viewport and the Thumbnails.
 * Renders a `<div>` element.
 */
export const LightboxPopup = parts.Popup
/**
 * A heading that labels the viewer.
 * Renders an `<h2>` element.
 */
export const LightboxTitle = parts.Title
/**
 * A button that closes the viewer.
 * Renders a `<button>` element.
 */
export const LightboxClose = parts.Close
/**
 * Shows the previous item.
 * Renders a `<button>` element.
 */
export const LightboxPrevious = parts.Previous
/**
 * Shows the next item.
 * Renders a `<button>` element.
 */
export const LightboxNext = parts.Next
/**
 * The position of the item shown as text, "3 of 12".
 * Renders a `<span>` element.
 */
export const LightboxValue = parts.Value
/**
 * Zooms the current image in.
 * Renders a `<button>` element.
 */
export const LightboxZoomIn = parts.ZoomIn
/**
 * Zooms the current image out.
 * Renders a `<button>` element.
 */
export const LightboxZoomOut = parts.ZoomOut
/**
 * Starts and stops the slideshow.
 * Renders a `<button>` element.
 */
export const LightboxAutoplayControl = parts.AutoplayControl
/**
 * Puts the viewer in fullscreen and back.
 * Renders a `<button>` element.
 */
export const LightboxFullscreenButton = parts.FullscreenButton
/**
 * The stage: it takes the gestures and renders the slides of the items around the current one.
 * Renders a `<div>` element.
 */
export const LightboxViewport = parts.Viewport
/**
 * A slide: a group named "3 of 12", inert unless it is the current one.
 * Renders a `<div>` element.
 */
export const LightboxSlide = parts.Slide
/**
 * The item's image.
 * Renders an `<img>` element.
 */
export const LightboxImage = parts.Image
/**
 * The item's caption: the Image's description.
 * Renders a `<div>` element.
 */
export const LightboxCaption = parts.Caption
/**
 * A toolbar of thumbnails.
 * Renders a `<div>` element.
 */
export const LightboxThumbnails = parts.Thumbnails
/**
 * Shows the item of its `index`.
 * Renders a `<button>` element.
 */
export const LightboxThumbnail = parts.Thumbnail

export { LightboxHandle, createLightboxHandle }

export const Lightbox = {
  Root: LightboxRoot,
  Trigger: LightboxTrigger,
  Portal: LightboxPortal,
  Backdrop: LightboxBackdrop,
  Popup: LightboxPopup,
  Title: LightboxTitle,
  Close: LightboxClose,
  Previous: LightboxPrevious,
  Next: LightboxNext,
  Value: LightboxValue,
  ZoomIn: LightboxZoomIn,
  ZoomOut: LightboxZoomOut,
  AutoplayControl: LightboxAutoplayControl,
  FullscreenButton: LightboxFullscreenButton,
  Viewport: LightboxViewport,
  Slide: LightboxSlide,
  Image: LightboxImage,
  Caption: LightboxCaption,
  Thumbnails: LightboxThumbnails,
  Thumbnail: LightboxThumbnail,
  Handle: LightboxHandle,
  createHandle: createLightboxHandle,
}
