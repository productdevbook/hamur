import { formatAngleSliderValue, getRangeLocale } from '@hamur/ui-core'
import {
  angleSliderPrimitive,
  angleSliderTags,
  getAngleSliderValue,
} from '@hamur/ui-dom/angle-slider'
import type { AngleSliderOptions, AngleSliderView } from '@hamur/ui-dom/angle-slider'
import { defineControl } from '../internals/form'
import { attributeOption } from '../internals/own-parts'
import type { PartHooks } from '../internals/primitive'
import { fallbackText, textControl } from '../internals/text'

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

const parts = defineControl(angleSliderPrimitive, angleSliderTags, {
  formAssociated: true,
  parts: {
    root: { options: attributeOption('value', 'defaultValue', Number) },
    thumb: { inner: 'input' },
    input,
    value: fallbackText(({ state, options }) => {
      const view = state as AngleSliderView & { hydrated: boolean }
      const own = options as AngleSliderOptions
      return formatAngleSliderValue(
        getAngleSliderValue(view, own),
        getRangeLocale(own.locale, view.hydrated),
        own.format,
      )
    }),
  },
})

/**
 * One angle in degrees, 0 at the top and clockwise: `<hamur-angle-slider>` and its parts. The
 * `<hamur-angle-slider-thumb>` holds its own `<input type="range">`, which the form submits.
 */
export const AngleSlider = {
  Root: parts.Root,
  Label: parts.Label,
  Control: parts.Control,
  Indicator: parts.Indicator,
  Marker: parts.Marker,
  Thumb: parts.Thumb,
  Value: parts.Value,
}
