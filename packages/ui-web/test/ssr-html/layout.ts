import { getSplitterFallbackShare, splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import { carouselPrimitive, carouselTags } from '@hamur/ui-dom/carousel'
import { getCarouselPrehydrationScript } from '@hamur/ui-dom'
import { marqueePrimitive, marqueeTags } from '@hamur/ui-dom/marquee'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { MARQUEE_CSS } from '@hamur/ui-core'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import { tourPrimitive, tourTags, tourText } from '@hamur/ui-dom/tour-primitive'
import type { TourOptions, TourTextSlot } from '@hamur/ui-dom/tour-primitive'
import {
  getMediaPlayerLocale,
  getMediaPlayerOptionLabels,
  getMediaPlayerSnapshot,
  getMediaPlayerTimeText,
  mediaPlayerPrimitive,
  mediaPlayerTags,
} from '@hamur/ui-dom/media-player-primitive'
import type { MediaPlayerOptions, MediaPlayerView } from '@hamur/ui-dom/media-player-primitive'
import { getMediaPlayerSeekValues, getMediaPlayerVolumeValues } from '@hamur/ui-dom'
import { getMediaPlayerSeekValueText, getMediaPlayerVolumeValueText } from '@hamur/ui-core'
import { sliderPrimitive, sliderTags } from '@hamur/ui-dom/slider'
import { renderAttributes } from '../../src/server'
import '../../src/floating-panel/index'
import '../../src/tour/index'
import '../../src/media-player/index'
import '../../src/splitter/index'
import '../../src/carousel/index'
import '../../src/marquee/index'

/** A label is the author's attribute, which the part also writes: the five's form keeps it. */
const LABELS = ['aria-label', 'aria-labelledby']
const authoredNames = (target: Primitive) =>
  [...optionNames(target), ...slotPropNames(target)].filter((name) => !LABELS.includes(name))

type Part = (slot: string, props?: Record<string, unknown>, inner?: string, own?: string) => string

/** The parts of a server instance of `target`, each with what its author writes (`own`). */
function partsOf(
  target: Primitive,
  tags: Record<string, string>,
  options: Record<string, unknown>,
) {
  const names = nameOf(target.name)
  const instance = serverInstance(target, options)
  const at: Part = (slot, props = {}, inner = '', own = '') =>
    element(names(slot), tags[slot], attributesOf(instance, slot, props), inner, own)
  return { at, instance }
}

const SPLITTER_PANELS = [
  { value: 'a', label: 'Files', sizes: { defaultSize: 30, minSize: 10 }, collapsible: true },
  { value: 'b', label: 'Editor', sizes: { maxSize: 90 } },
  { value: 'c', label: undefined, sizes: { defaultSize: '120px' } },
]

const panelsOf = (pending: unknown) => SPLITTER_PANELS.slice(0, pending ? 3 : 2)

/** Panels `a` and `b` and a Separator between them; `pending` adds a Separator and a px Panel `c`. */
function splitter(): WebBuilder {
  const target = splitterPrimitive as unknown as Primitive
  const tags = splitterTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: authoredNames(target),
    properties: ({ pending, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
      ...Object.fromEntries(
        panelsOf(pending).map((panel, index) => [
          `${names('panel')}:nth-of-type(${index + 1})`,
          panel.sizes,
        ]),
      ),
    }),
    markup({ pending, ...props }) {
      const panels = panelsOf(pending)
      const fallbackShare = getSplitterFallbackShare(
        panels.map((panel) => ({ value: panel.value, defaultSize: panel.sizes.defaultSize })),
        props.value as never,
        props.defaultValue as never,
      )
      const { at, instance } = partsOf(target, tags, { ...props, fallbackShare })
      const panel = (index: number) => {
        const { value, label, sizes, collapsible } = panels[index]
        // The author's id: the five's generated one is a server id too.
        const own = [`id="panel-${value}"`, `value="${value}"`, collapsible ? 'collapsible' : '']
        return at(
          'panel',
          { key: value, value, collapsible, 'aria-label': label, ...sizes },
          '',
          own.filter(Boolean).join(' '),
        )
      }
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        panel(0) +
          at('separator', { key: 's1' }) +
          panel(1) +
          (pending
            ? at('separator', { key: 's2', 'aria-label': 'Resize the outline' }) + panel(2)
            : ''),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** Previous, Next, the AutoplayControl, slides `A` to `D`, two Tabs (`tabs`) and the Value. */
function carousel(): WebBuilder {
  const target = carouselPrimitive as unknown as Primitive
  const tags = carouselTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: authoredNames(target),
    properties: ({ tabs: _, renderBeforeHydration: __, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ tabs, renderBeforeHydration, ...props }) {
      const { at, instance } = partsOf(target, tags, props)
      // The author's template writes the prehydration script after the Viewport, as the five do.
      const script = renderBeforeHydration
        ? `<script>${getCarouselPrehydrationScript({
            index: Number(props.value ?? props.defaultValue ?? 0),
            orientation: (props.orientation as never) ?? 'horizontal',
            align: (props.align as never) ?? 'start',
          })}</script>`
        : ''
      // A Slide's id is its element's generated key, which the upgrade writes.
      const slides = ['A', 'B', 'C', 'D']
        .map((slide) => at('slide', {}, slide).replace(/ ?id="base-ui-undefined"/, ''))
        .join('')
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root', { 'aria-label': 'Featured' }),
        at('previous') +
          at('next') +
          at('autoplayControl') +
          at(
            'viewport',
            { renderBeforeHydration },
            slides,
            renderBeforeHydration ? 'render-before-hydration' : '',
          ) +
          script +
          (tabs
            ? at(
                'tabList',
                {},
                at('tab', { key: 0, page: 0 }, '', 'page="0"') +
                  at('tab', { key: 1, page: 1 }, '', 'page="1"'),
              )
            : '') +
          at('value'),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** The PlayControl (`control`), a Viewport of 100 px and a Content of two links. */
function marquee(): WebBuilder {
  const target = marqueePrimitive as unknown as Primitive
  const tags = marqueeTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: authoredNames(target),
    properties: ({ control: _, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ control, ...props }) {
      const { at, instance } = partsOf(target, tags, props)
      const content = at('content', { index: 0 }, '<a href="#one">One</a><a href="#two">Two</a>')
      // The author's `style` after the part's, in one attribute, as the five merge them.
      const viewport = at('viewport', {}, content).replace(
        /style="([^"]*)"/,
        (_, style: string) =>
          `style="${style}${style && !style.endsWith(';') ? ';' : ''} height: 100px;"`,
      )
      const html =
        `<style>${MARQUEE_CSS}</style>` +
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          (control ? at('playControl') : '') + viewport,
          `aria-label="News" ${authoredOf(target, props).attributes}`,
        )
      instance.destroy()
      return html
    },
  }
}

type At = (slot: string, inner?: string, own?: string, props?: Record<string, unknown>) => string

/** A popup root of no element around its Trigger and its Portal (`popups.ts`), with slot props. */
function popup(
  primitive: unknown,
  partTags: unknown,
  tree: {
    trigger: (props: Record<string, unknown>) => { text: string; own: string; props: object }
    portal(at: At, props: Record<string, unknown>, options: Record<string, unknown>): string
    around?: (root: string) => string
    fixed?: Record<string, unknown>
    switches: readonly string[]
  },
): WebBuilder {
  const target = primitive as Primitive
  const tags: Record<string, string> = { root: '', ...(partTags as Record<string, string>) }
  const names = nameOf(target.name)
  const optionsOf = (props: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(props).filter(([key]) => !tree.switches.includes(key)))
  return {
    tags,
    nameOf: names,
    authored: [...authoredNames(target), 'keep-mounted', 'step', 'position'],
    properties: (props) => ({
      [names('root')]: { ...tree.fixed, ...authoredOf(target, optionsOf(props)).properties },
    }),
    markup(props) {
      const options = { ...tree.fixed, ...optionsOf(props) }
      // An empty `style` is no attribute in the five.
      const at: At = (slot, inner = '', own = '', slotProps = {}) =>
        element(
          names(slot),
          tags[slot],
          renderAttributes(target, slot as never, options as never, slotProps as never).replace(
            /(?:^| )style(?:="")?(?= |$)/,
            '',
          ),
          inner,
          own,
        )
      const trigger = tree.trigger(props)
      const placed = props.inPlace
        ? tree.portal(at, props, options)
        : at('portal', tree.portal(at, props, options), props.keepMounted ? 'keep-mounted' : '', {
            keepMounted: props.keepMounted,
          })
      const root = `<${names('root')} ${authoredOf(target, optionsOf(props)).attributes}>${at(
        'trigger',
        trigger.text,
        trigger.own,
        trigger.props as never,
      )}${placed}</${names('root')}>`
      return tree.around?.(root) ?? root
    },
  }
}

/** An open panel's every part (`floating-panel` of the neutral builder). */
const floatingPanel = () =>
  popup(floatingPanelPrimitive, floatingPanelTags, {
    switches: ['inPlace', 'keepMounted'],
    trigger: () => ({ text: 'Open inspector', own: '', props: {} }),
    portal: (at) =>
      at(
        'popup',
        at(
          'dragHandle',
          at('title', 'Inspector') +
            at('minimize', '<span aria-hidden="true">_</span>', '', { key: 'min', text: '' }) +
            at('maximize', 'Full screen', '', { key: 'max', text: 'Full screen' }) +
            at('close', '×', 'aria-label="Close inspector"'),
        ) +
          at('body', at('description', 'Layers and properties')) +
          at('resizeHandle', '', 'position="right"', { position: 'right' }) +
          at('resizeHandle', '', 'position="bottom-right"', { position: 'bottom-right' }),
      ),
  })

const TOUR_STEPS = [
  { id: 'first', target: '#ssr-tour-first' },
  { id: 'middle' },
  { id: 'last', target: '#ssr-tour-first', side: 'top' },
]

/** A Trigger and the Portal with every part of a step (`tour` of the neutral builder). */
const tour = () =>
  popup(tourPrimitive, tourTags, {
    switches: ['inPlace', 'keepMounted', 'disabled', 'triggerStep'],
    fixed: { steps: TOUR_STEPS },
    trigger: ({ disabled, triggerStep }) => ({
      text: 'Start',
      own: [disabled ? 'disabled' : '', triggerStep ? 'step="middle"' : '']
        .filter(Boolean)
        .join(' '),
      props: { disabled, step: triggerStep ? 'middle' : undefined },
    }),
    portal(at, { inPlace }, options) {
      // The text a part writes when the author wrote none, which the template writes for it.
      const instance = serverInstance(tourPrimitive as unknown as Primitive, options)
      const view = instance.view(undefined) as { state: never; options: TourOptions }
      const text = (slot: TourTextSlot) => tourText(slot, view.state, view.options)
      instance.destroy()
      return (
        (inPlace ? '' : at('backdrop') + at('spotlight')) +
        at(
          'positioner',
          at(
            'popup',
            at('arrow') +
              at('title', 'Title') +
              at('description', 'Description') +
              at('progress', text('progress')) +
              at('previous', text('previous')) +
              at('next', text('next')) +
              at('skip', text('skip')) +
              at('close', text('close')),
          ),
        )
      )
    },
    around: (root) => `<div><button id="ssr-tour-first" type="button">First</button>${root}</div>`,
  })

/** A Seek or a Volume: a Slider of the player's values, named and valued by the player. */
function playerSlider(
  name: 'seek' | 'volume',
  view: { state: MediaPlayerView; options: MediaPlayerOptions },
  inner: string,
) {
  const names = nameOf(mediaPlayerPrimitive.name)
  const snapshot = getMediaPlayerSnapshot(view.state, view.options)
  const labels = getMediaPlayerOptionLabels(view.options.labels)
  const locale = getMediaPlayerLocale(view.state, view.options)
  const seek = name === 'seek'
  const values = seek
    ? getMediaPlayerSeekValues(snapshot)
    : { ...getMediaPlayerVolumeValues(snapshot), max: 1, available: true }
  const valueText = seek
    ? getMediaPlayerSeekValueText({
        currentTime: (values as ReturnType<typeof getMediaPlayerSeekValues>).shownTime,
        duration: snapshot.duration,
        labels,
        locale,
      })
    : getMediaPlayerVolumeValueText({
        volume: snapshot.volume,
        muted: snapshot.muted,
        labels,
        locale,
      })
  const options = {
    min: 0,
    max: values.max,
    value: values.value,
    step: seek ? 1 : 0.05,
    largeStep: seek ? 10 : 0.1,
    disabled:
      Boolean(view.options.disabled) ||
      (seek
        ? !(values as { available: boolean }).available
        : Boolean((values as { off?: boolean }).off)),
    getAriaLabel: () => (seek ? labels.seek : labels.volume),
    getAriaValueText: () => valueText,
  }
  const instance = serverInstance(sliderPrimitive as unknown as Primitive, options)
  const tags = sliderTags as Record<string, string>
  const slot = (part: string) => (part === 'root' ? name : `${name}-${part}`)
  // With no Field, the ids the primitive derives from the Field's are the upgrade's to write.
  const attrs = (part: string, props: Record<string, unknown> = {}) =>
    attributesOf(instance, part, props).replace(/(?:^| )[\w-]+="undefined-[^"]*"/g, '')
  const at = (part: string, html = '', props: Record<string, unknown> = {}) =>
    element(names(slot(part)), tags[part], attrs(part, props), html)
  const thumbProps = {
    key: 0,
    getAriaLabel: options.getAriaLabel,
    getAriaValueText: options.getAriaValueText,
  }
  const html = at(
    'root',
    at(
      'control',
      at(
        'track',
        inner + at('indicator') + at('thumb', `<input ${attrs('input', thumbProps)}>`, thumbProps),
      ),
    ),
  )
  instance.destroy()
  return html
}

/** The Media and every control (`media-player` of the neutral builder). */
function mediaPlayer(): WebBuilder {
  const target = mediaPlayerPrimitive as unknown as Primitive
  const names = nameOf(target.name)
  const sliderSlots = ['', 'Control', 'Track', 'Indicator', 'Thumb'].flatMap((part) => [
    `seek${part}`,
    `volume${part}`,
  ])
  const tags: Record<string, string> = {
    ...(mediaPlayerTags as Record<string, string>),
    ...Object.fromEntries(sliderSlots.map((slot) => [slot, 'div'])),
  }
  return {
    tags,
    nameOf: names,
    authored: [...authoredNames(target), 'amount', 'type'],
    // The author's `<video>` is the Media: the five render it as the part.
    transparent: [names('media')],
    properties: ({ named: _, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ named, ...props }) {
      const instance = serverInstance(target, props)
      const view = instance.view(undefined) as unknown as {
        state: MediaPlayerView
        options: MediaPlayerOptions
      }
      const at: Part = (slot, slotProps = {}, inner = '', own = '') =>
        element(names(slot), tags[slot], attributesOf(instance, slot, slotProps), inner, own)
      const time = (type: 'current' | 'duration') => {
        const text = getMediaPlayerTimeText(view.state, view.options, type)
        return at(
          'time',
          { type },
          `<span ${attributesOf(instance, 'timeSpoken')}>${text.spoken}</span>` +
            `<span ${attributesOf(instance, 'timeDrawn')}>${text.drawn}</span>`,
          type === 'duration' ? 'type="duration"' : '',
        )
      }
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root', { 'aria-label': named ? 'Trailer' : undefined }),
        `<${names('media')}><video ${attributesOf(instance, 'media')}></video></${names('media')}>` +
          at(
            'controls',
            {},
            at('playButton', { text: '' }) +
              at('seekButton', { amount: -10, text: '' }, '', 'amount="-10"') +
              at('seekButton', { text: 'Forward' }, 'Forward') +
              playerSlider('seek', view, at('seekBuffered')) +
              time('current') +
              time('duration') +
              at('muteButton', { text: '' }) +
              playerSlider('volume', view, '') +
              at('captionsButton', { text: '' }) +
              at('pictureInPictureButton', { text: '' }) +
              at('fullscreenButton', { text: '' }),
          ) +
          at('error') +
          element(names('status'), tags.status, attributesOf(instance, 'status')),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const layoutBuilders = (): Record<string, WebBuilder> => ({
  splitter: splitter(),
  'floating-panel': floatingPanel(),
  carousel: carousel(),
  marquee: marquee(),
  tour: tour(),
  'media-player': mediaPlayer(),
})
