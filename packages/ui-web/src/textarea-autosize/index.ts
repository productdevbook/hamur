import { textareaAutosizePrimitive, textareaAutosizeTags } from '@hamur/ui-dom/textarea-autosize'
import { defineControl } from '../internals/form'
import { changeEvents } from '../internals/own-parts'

const authored = new WeakMap<Element, Record<string, unknown>>()

/** The `rows` and inline style the author wrote on the textarea, before the part wrote its own. */
function authoredOf(element: HTMLElement) {
  const { style } = element
  const rows = element.getAttribute('rows')
  if (!authored.has(element))
    authored.set(element, {
      ...(rows !== null && { rows }),
      ...(style.length > 0 && {
        authorStyle: Object.fromEntries(Array.from(style, (k) => [k, style.getPropertyValue(k)])),
      }),
    })
  return authored.get(element)!
}

const parts = defineControl(textareaAutosizePrimitive, textareaAutosizeTags, {
  parts: {
    root: {
      options(host) {
        const element = host.firstElementChild as HTMLElement | null
        const events = changeEvents('onHeightChange')(host)
        if (!element) return events
        const text = (element as HTMLTextAreaElement).defaultValue
        return {
          ...events,
          ...authoredOf(element),
          // The author's text is the default, unless the root's `value` attribute gives one.
          ...(text && !host.hasAttribute('value') && { defaultValue: text }),
        }
      },
      // The text is the content, which a form reset brings back; a `value` property is shown.
      bind(element, instance) {
        const textarea = element as HTMLTextAreaElement
        const { defaultValue } = instance.options as { defaultValue?: unknown }
        if (defaultValue != null && !textarea.textContent)
          textarea.textContent = String(defaultValue)
        return instance.watch((tracker) => {
          const { value } = instance.view(tracker).state as { value?: unknown }
          if (value == null || textarea.value === String(value)) return
          textarea.value = String(value)
          ;(instance.api as { controller: { sync(): void } }).controller.sync()
        })
      },
      attrs: ({ value: _value, ...attrs }) => attrs,
    },
  },
})

/** A textarea growing between `min-rows` and `max-rows`: the element around your `<textarea>`. */
export const TextareaAutosize = parts.Root
