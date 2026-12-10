import { MASKED_INPUT_ROOT_ONLY_PROPS, conformMaskedInput, formatMaskedInput } from '@hamur/ui-core'
import {
  maskedInputModel,
  maskedInputPrimitive,
  maskedInputTags,
  warnMaskedInputInputProps,
} from '@hamur/ui-dom/masked-input'
import type { MaskedView } from '@hamur/ui-dom/masked-input'
import { defineControl } from '../internals/form'
import {
  defaultContent,
  formattedControl,
  formattedForm,
  formattedRoot,
} from '../internals/formatted-input'

const parts = defineControl(maskedInputPrimitive, maskedInputTags, {
  formAssociated: true,
  form: formattedForm,
  parts: {
    // A pattern string is the `mask` attribute; an array or a function is the property.
    root: {
      ...formattedRoot,
      options: (host) =>
        (host as { mask?: unknown }).mask === undefined && host.hasAttribute('mask')
          ? { mask: host.getAttribute('mask') }
          : {},
    },
    control: formattedControl(MASKED_INPUT_ROOT_ONLY_PROPS, warnMaskedInputInputProps),
    // The typed text, kept invisible so it only takes its width, then the rest of the template.
    guide: defaultContent((instance, element) => {
      const span = (attribute: string) => {
        const held = element.querySelector<HTMLElement>(`:scope > span[${attribute}]`)
        if (held) return held
        const made = element.ownerDocument.createElement('span')
        made.setAttribute(attribute, '')
        element.append(made)
        return made
      }
      const typed = span('data-typed')
      const remaining = span('data-remaining')
      if (typed.style.visibility !== 'hidden') typed.style.visibility = 'hidden'
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const { guide } = maskedInputModel(view.state as MaskedView, view.options as never)
        if (typed.textContent !== guide.typed) typed.textContent = guide.typed
        if (remaining.textContent !== guide.remaining) remaining.textContent = guide.remaining
      })
      return () => {
        stop()
        typed.remove()
        remaining.remove()
      }
    }, ':scope > span[data-typed]'),
  },
})

/**
 * A text input whose text follows a mask: `<hamur-masked-input>` around
 * `<hamur-masked-input-control>` (your `<input>`) and `<hamur-masked-input-guide>`. The root is the
 * form control: it submits the raw value under its `name`.
 */
export const MaskedInput = {
  Root: parts.Root,
  Input: parts.Control,
  Guide: parts.Guide,
  format: formatMaskedInput,
  conform: conformMaskedInput,
}
