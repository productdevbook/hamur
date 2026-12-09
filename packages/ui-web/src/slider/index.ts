import { getRangeLocale } from '@hamur/ui-core'
import {
  getSliderValueText,
  getSliderViewValues,
  sliderPrimitive,
  sliderTags,
} from '@hamur/ui-dom/slider'
import type { SliderOptions, SliderView } from '@hamur/ui-dom/slider'
import { defineControl } from '../internals/form'
import type { PartHooks } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { textControl } from '../internals/text'

const LTR = { rtl: false }
const RTL = { rtl: true }
const PROVIDER = `${ELEMENT_PREFIX}-direction-provider`

const generated = new WeakMap<HTMLElement, string>()
let sequence = 0

/** A thumb's key: its own `key`, else its `index`, else one per element, as the five key a thumb. */
function keyOf(host: HTMLElement) {
  const { key, index } = host as HTMLElement & { key?: unknown; index?: number }
  if (key !== undefined) return key
  if (index !== undefined) return index
  let own = generated.get(host)
  if (!own) generated.set(host, (own = `t${(sequence += 1)}`))
  return own
}

const input: PartHooks = {
  bind(element, instance, part) {
    const stop = textControl.bind!(element, instance, part)
    // A range input reports a changing value as `input`; its `change` waits for the release.
    const change = () => element.dispatchEvent(new Event('change', { bubbles: true }))
    element.addEventListener('input', change)
    return () => {
      element.removeEventListener('input', change)
      stop?.()
    }
  },
}

/** The hooks of a Slider's root, thumb and input, which a Slider of another component reuses. */
export const sliderHooks: Record<'root' | 'thumb' | 'input', PartHooks> = {
  root: {
    // The direction of the closest `<hamur-direction-provider>`, followed while it changes.
    options: (host) => ({
      renderer:
        (host.closest(PROVIDER) as { direction?: string } | null)?.direction === 'rtl' ? RTL : LTR,
    }),
    bind(_element, _instance, { host, refresh }) {
      const provider = host.closest(PROVIDER)
      if (!provider) return undefined
      const observer = new MutationObserver(refresh)
      observer.observe(provider, { attributes: true, attributeFilter: ['direction'] })
      return () => observer.disconnect()
    },
  },
  thumb: { inner: 'input', options: (host) => ({ key: keyOf(host) }) },
  input,
}

const parts = defineControl(sliderPrimitive, sliderTags, {
  formAssociated: true,
  parts: {
    root: sliderHooks.root,
    value: {
      bind: (element, instance) =>
        instance.watch((tracker) => {
          const view = instance.view(tracker)
          const state = view.state as SliderView
          const options = view.options as SliderOptions
          const { text } = getSliderValueText(
            getSliderViewValues(state, options).values,
            getRangeLocale(options.locale, state.hydrated),
            options.format,
          )
          if (element.textContent !== text) element.textContent = text
        }),
    },
    thumb: sliderHooks.thumb,
    input,
  },
})

/**
 * An input for a number or a range of numbers: `<hamur-slider>` and its parts. Each
 * `<hamur-slider-thumb>` holds its own `<input type="range">`, which the form submits.
 */
export const Slider = {
  Root: parts.Root,
  Label: parts.Label,
  Value: parts.Value,
  Control: parts.Control,
  Track: parts.Track,
  Thumb: parts.Thumb,
  Indicator: parts.Indicator,
}
