import { h } from 'vue'
import { HEADER_CSS } from '@hamur/ui-core'
import type { HeaderScrollPolicy } from '@hamur/ui-core'
import {
  headerPrimitive,
  headerRowPrimitive,
  headerRowTags,
  headerTags,
} from '@hamur/ui-dom/header'
import type {
  HeaderRowCompactChangeDetails,
  HeaderRowHiddenChangeDetails,
  HeaderStuckChangeDetails,
} from '@hamur/ui-dom/header'
import { useCSPContext } from '../csp-provider'
import { createBareParts, createParts } from '../primitive'

export interface HeaderRootState {
  /** Whether the header is shifted from its place to hold the top edge. */
  stuck: boolean
}

export interface HeaderRowState {
  /** What the Row does while the page scrolls. */
  scrollPolicy: HeaderScrollPolicy
  /** Whether a `hide` Row is moved out. It stays focusable. */
  hidden: boolean
  /** Whether a `compact` Row is compact. */
  compact: boolean
}

export type HeaderStuckChangeEventReason = HeaderStuckChangeDetails['reason']
export type HeaderStuckChangeEventDetails = HeaderStuckChangeDetails
export type HeaderRowHiddenChangeEventReason = HeaderRowHiddenChangeDetails['reason']
export type HeaderRowHiddenChangeEventDetails = HeaderRowHiddenChangeDetails
export type HeaderRowCompactChangeEventReason = HeaderRowCompactChangeDetails['reason']
export type HeaderRowCompactChangeEventDetails = HeaderRowCompactChangeDetails
export type { HeaderScrollPolicy }

export const HeaderRootDataAttributes = {
  /** Present while the header is shifted from its place to hold the top edge. */
  stuck: 'data-stuck',
} as const
export const HeaderRootCssVars = {
  /** The height of the leading `static` Rows, in pixels. */
  staticHeight: '--header-static-height',
  /** The height with every Row expanded, set while a Row is compact. */
  expandedHeight: '--header-expanded-height',
  /** The height the earlier top layers cover, in pixels. */
  offset: '--sticky-offset',
  /** The scroll container's height without the other layers, in pixels. */
  availableHeight: '--sticky-available-height',
} as const
export const HeaderRowDataAttributes = {
  /** The `scrollPolicy` of the Row. */
  scrollPolicy: 'data-scroll-policy',
  /** Present while a `hide` Row is moved out. */
  hidden: 'data-hidden',
  /** Present while the Row is moved up. */
  shifted: 'data-shifted',
  /** Present while a `compact` Row is compact. */
  compact: 'data-compact',
} as const
export const HeaderRowCssVars = {
  /** How far up to move the Row, in pixels. */
  shift: '--header-row-shift',
} as const

/**
 * The banner of the page, pinned to the top by its CSS and stacked with the other sticky layers.
 * Renders a `<header>` element.
 */
export const HeaderRoot = /* @__PURE__ */ createBareParts(headerPrimitive, headerTags, {
  props: {},
  setup() {
    const csp = useCSPContext()
    return {
      attrs: (rest) => rest,
      after: () => [],
      start: () => {
        const { nonce, disableStyleElements } = csp.value
        // As `innerHTML`: the server renderer escapes a text child, and a `<style>` is raw text.
        return disableStyleElements ? [] : [h('style', { '^nonce': nonce, innerHTML: HEADER_CSS })]
      },
    }
  },
}).Root

/**
 * One band of the header, with its own answer to scrolling. A hidden Row stays in the tab order and
 * comes back when focus enters the header.
 * Renders a `<div>` element.
 */
export const HeaderRow = /* @__PURE__ */ createParts(headerRowPrimitive, headerRowTags).Root

export const Header = {
  Root: HeaderRoot,
  Row: HeaderRow,
}
