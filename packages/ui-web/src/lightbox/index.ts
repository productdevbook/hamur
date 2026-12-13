import type { LightboxItem } from '@hamur/ui-core'
import {
  createLightboxHandle,
  getLightboxRenderedItems,
  LightboxHandle,
  lightboxPrimitive,
  lightboxTags,
  parseLightboxRenderedItems,
} from '@hamur/ui-dom/lightbox'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import type { PartHooks } from '../internals/primitive'
import { partsIn, renderEach, templateIn } from '../internals/template'

const ROOT = `${ELEMENT_PREFIX}-lightbox`
const INDEXED = [`${ROOT}-slide`, `${ROOT}-image`, `${ROOT}-caption`]
const CAPTION = `${ROOT}-caption`

/**
 * A Viewport with a `<template>` renders a copy of it for each item it keeps, the current one and
 * `preload` on each side; the copy's Slide, Image and Caption get the item's index, and an empty
 * Caption the item's caption.
 */
const viewport: PartHooks = {
  bind(element, instance) {
    const template = templateIn(element)
    if (!template) return undefined
    return renderEach<number>(element, instance, {
      entries: (view) =>
        parseLightboxRenderedItems(getLightboxRenderedItems(view.state as never, view.options as never)),
      key: (index) => String(index),
      give(nodes, index) {
        const items = (instance.options as { items: readonly LightboxItem[] }).items
        for (const part of partsIn(nodes, INDEXED)) {
          if (part.index !== index) part.index = index
          if (part.localName === CAPTION && !part.firstChild) {
            part.textContent = items[index]?.caption ?? ''
          }
        }
      },
      fallback: () => template.content,
      template,
    })
  },
}

/** A modal viewer of images: `<hamur-lightbox>` and its parts. */
export const Lightbox: PopupEntry<
  typeof lightboxPrimitive,
  typeof lightboxTags,
  typeof LightboxHandle,
  typeof createLightboxHandle
> = {
  ...definePopup(lightboxPrimitive, lightboxTags, { parts: { viewport } }),
  Handle: LightboxHandle,
  createHandle: createLightboxHandle,
}

export { LightboxHandle, createLightboxHandle }
