import { defineComponent, h, inject } from 'vue'
import type { Component, PropType, VNode } from 'vue'
import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import {
  getTruncatedTextPopupText,
  getTruncatedTextRuns,
  truncatedTextPrimitive,
  truncatedTextTags,
} from '@hamur/ui-dom/truncated-text'
import type { TruncatedTextOptions, TruncatedTextRun } from '@hamur/ui-dom/truncated-text'
import { injectInstance, instanceKey, useOption } from '../primitive'
import type { PartLife } from '../primitive'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { TooltipChangeEventDetails } from '../tooltip'

const textLife: PartLife = (_, props) => {
  const provider = inject(instanceKey(tooltipProviderPrimitive), null)
  return {
    get props() {
      return { ...props, provider }
    },
  }
}

const parts = anchoredPopupParts(
  truncatedTextPrimitive,
  truncatedTextTags,
  'TruncatedText',
  {},
  { lives: { text: textLife } },
)

export type { TruncatedTextChangeEventDetails as TruncatedTextTruncatedChangeEventDetails } from '@hamur/ui-core'
export type TruncatedTextChangeEventDetails = TooltipChangeEventDetails

const layoutOf = (_: unknown, options: TruncatedTextOptions) =>
  `${options.truncate}:${options.endLength}`

const prop = <T>() => ({ type: null as unknown as PropType<T>, default: undefined })
const renderProps = {
  className: prop<unknown>(),
  style: prop<unknown>(),
  render: prop<unknown>(),
}

/** The string of a slot that renders text only. */
function textOf(nodes: unknown): string | undefined {
  if (!Array.isArray(nodes)) return undefined
  let text = ''
  for (const node of nodes) {
    if (typeof node?.type === 'symbol') {
      const inner = typeof node.children === 'string' ? node.children : textOf(node.children)
      if (node.type.description === 'v-cmt') continue
      if (inner === undefined) return undefined
      text += inner
    } else return undefined
  }
  return text.trim() || undefined
}

// Hydration leaves `textContent` alone: a browser without `Intl.Segmenter` keeps the server's split.
const renderRun = ({ name, style, hidden, content }: TruncatedTextRun): VNode => {
  const props = { key: name, style, 'aria-hidden': hidden ? 'true' : undefined }
  return typeof content === 'string'
    ? h('span', { ...props, textContent: content })
    : h('span', props, content.map(renderRun))
}

const Text = /* @__PURE__ */ defineComponent({
  name: 'TruncatedTextText',
  inheritAttrs: false,
  props: {
    text: prop<string>(),
    delay: prop<number>(),
    closeDelay: prop<number>(),
    closeOnClick: prop<boolean>(),
    ...renderProps,
  },
  setup(props, { attrs, slots }) {
    const instance = injectInstance(truncatedTextPrimitive)
    const layout = instance && useOption(instance, layoutOf)
    return () => {
      const middle = layout?.value.startsWith('middle')
      const state = { truncated: false, open: false }
      const text = props.text ?? (middle ? textOf(slots.default?.({ state })) : undefined)
      const runs =
        instance && getTruncatedTextRuns(instance.options as TruncatedTextOptions, { text })
      const children = runs
        ? () => runs.map(renderRun)
        : (slots.default ?? (text === undefined ? undefined : () => [text]))
      return h(
        parts.Text as unknown as Component,
        { ...attrs, ...props, text },
        children ? { default: children } : {},
      )
    }
  },
}) as unknown as typeof parts.Text

const Popup = /* @__PURE__ */ defineComponent({
  name: 'TruncatedTextPopup',
  inheritAttrs: false,
  props: renderProps,
  setup(props, { attrs, slots }) {
    const instance = injectInstance(truncatedTextPrimitive)
    const text = instance && useOption(instance, getTruncatedTextPopupText)
    return () =>
      h(
        parts.Popup as unknown as Component,
        { ...attrs, ...props },
        {
          default: slots.default ?? (() => [text?.value]),
        },
      )
  },
}) as unknown as typeof parts.Popup

/**
 * Groups all parts of the truncated text. Renders no element.
 */
export const TruncatedTextRoot = parts.Root

/**
 * The text that is cut, and the element the tooltip is anchored to. Use `render` for a link, a
 * button or a heading.
 * Renders a `<span>` element.
 */
export const TruncatedTextText = Text
export const TruncatedTextPortal = parts.Portal
export const TruncatedTextPositioner = parts.Positioner

/**
 * A container for the whole string, which it shows when it has no children. Hidden from
 * assistive technology, which reads the whole string in the Text.
 * Renders a `<div>` element.
 */
export const TruncatedTextPopup = Popup
export const TruncatedTextArrow = parts.Arrow

export const TruncatedText = {
  Root: parts.Root,
  Text,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup,
  Arrow: parts.Arrow,
}
