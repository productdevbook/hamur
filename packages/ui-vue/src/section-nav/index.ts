import { getSectionNavPrehydrationScript } from '@hamur/ui-dom'
import {
  sectionNavItemPrimitive,
  sectionNavItemTags,
  sectionNavPrimitive,
  sectionNavTags,
} from '@hamur/ui-dom/section-nav'
import type { SectionNavOptions } from '@hamur/ui-dom/section-nav'
import { usePrehydrationScript } from '../prehydration'
import { createParts } from '../primitive'
import type { PartLife } from '../primitive'

export interface SectionNavRootState {}
export interface SectionNavListState {
  /** Whether the List scrolls and links are out of view on the start side. */
  overflowXStart: boolean
  /** Whether the List scrolls and links are out of view on the end side. */
  overflowXEnd: boolean
}
export interface SectionNavItemState {
  /** Whether the item's Link is the current section. */
  active: boolean
}
export type SectionNavLinkState = SectionNavItemState
export interface SectionNavIndicatorState {
  /** Whether a resize, not another active Link, is moving the Indicator. */
  resizing: boolean
}

/** The attributes the server's script and the first client render may disagree on. */
function allowMismatch(attrs: Record<string, unknown>) {
  return new Proxy(attrs, {
    get: (target, name, receiver) =>
      name === 'data-allow-mismatch' ? 'style,attribute' : Reflect.get(target, name, receiver),
    has: (target, name) => name === 'data-allow-mismatch' || Reflect.has(target, name),
    ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), 'data-allow-mismatch'])],
    getOwnPropertyDescriptor: (target, name) =>
      name === 'data-allow-mismatch'
        ? { value: 'style,attribute', enumerable: true, configurable: true, writable: true }
        : Reflect.getOwnPropertyDescriptor(target, name),
  })
}

const indicatorLife: PartLife = (instance, props, attrs) => {
  const { scrollActiveIntoView } = instance.options as unknown as SectionNavOptions
  const script = usePrehydrationScript(getSectionNavPrehydrationScript({ scrollActiveIntoView }))
  const withScript = props.renderBeforeHydration && script() != null
  return withScript ? { attrs: allowMismatch(attrs), after: () => [script()] } : undefined
}

const rootParts = createParts(sectionNavPrimitive, sectionNavTags, undefined, {
  indicator: indicatorLife,
})
const itemParts = createParts(sectionNavItemPrimitive, sectionNavItemTags)

/**
 * The navigation landmark of the sections. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<nav>` element.
 */
export const SectionNavRoot = rootParts.Root

/**
 * The row of the Items. Give it `overflow-x: auto` to let it scroll, and a `position` for the
 * Indicator.
 * Renders a `<ul>` element.
 */
export const SectionNavList = rootParts.List

/**
 * One section, around its Link.
 * Renders an `<li>` element.
 */
export const SectionNavItem = itemParts.Root

/**
 * The link to the section, named by its content, a counter included.
 * Renders an `<a>` element.
 */
export const SectionNavLink = itemParts.Link

/**
 * A bar or a pill placed over the active Link, hidden from assistive technology. Put it last in the
 * List and position it absolutely. It is `hidden` while no active Link is shown.
 * Renders an `<li>` element.
 */
export const SectionNavIndicator = rootParts.Indicator

export const SectionNav = {
  Root: SectionNavRoot,
  List: SectionNavList,
  Item: SectionNavItem,
  Link: SectionNavLink,
  Indicator: SectionNavIndicator,
}
