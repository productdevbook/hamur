import { getRatingDisplayModel, styleToString } from '@hamur/ui-core'
import type { RatingDisplayLabels, RatingDisplayModel } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { getRatingDisplayItem } from './rating'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const ratingDisplayOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.number({ doc: 'The rating to show, any number from 0 to `max`.' }),
  max: /* @__PURE__ */ opt.number({
    default: 5,
    doc: 'The number of stars.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<RatingDisplayLabels> | undefined>({
    doc: 'The texts of the rating display.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale the numbers of the label are formatted in.',
  }),
})

type DisplayFlags = ResolvedOptions<typeof ratingDisplayOptions>

/** The model of `options`: the clamped value, the stars and the label. */
export const ratingDisplayModel = (options: DisplayFlags): RatingDisplayModel =>
  getRatingDisplayModel({
    value: options.value as number,
    max: options.max,
    labels: options.labels,
    locale: options.locale,
  })

const itemOf = (options: DisplayFlags, props: { index?: number | undefined }) =>
  getRatingDisplayItem(ratingDisplayModel(options), props.index as number)

/**
 * RatingDisplay as a primitive (01 · The primitive): the Root, an image named by the label
 * ("Rated 4.3 out of 5") unless `aria-label` or `aria-labelledby` is given, and the stars
 * (`item`, keyed by `index`), each with its fill.
 */
export const ratingDisplayPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'rating-display',
  options: ratingDisplayOptions,
  slots: (slot) => ({
    root: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'img',
        'aria-label': (_, options, props) =>
          props['aria-label'] ??
          (props['aria-labelledby'] == null ? ratingDisplayModel(options).label : undefined),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
      },
    }),
    item: slot({
      props: {
        index: /* @__PURE__ */ opt.number({ doc: 'The star, from 1 to `max`.' }),
      },
      attrs: {
        'data-fill': (_, options, props) => itemOf(options, props).fill,
        style: (_, options, props) =>
          styleToString(itemOf(options, props).props.style as Record<string, string>),
      },
      state: (_, options, props) => ({ fill: itemOf(options, props).fill }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const ratingDisplayTags = { root: 'div', item: 'span' } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const ratingDisplaySamples = {
  value: [0, 3.5, 5],
  max: [undefined, 10],
}

export const ratingDisplayTree: PartTree = {
  component: 'RatingDisplay',
  root: {
    part: 'Root',
    props: { value: 0 },
    options: true,
    bind: { 'aria-label': { when: 'named', value: 'Average rating' } },
    children: [
      { part: 'Item', props: { index: 1 } },
      { part: 'Item', props: { index: 2 } },
      { part: 'Item', props: { index: 3 } },
      { part: 'Item', props: { index: 4 } },
      { part: 'Item', props: { index: 5 } },
    ],
  },
}
