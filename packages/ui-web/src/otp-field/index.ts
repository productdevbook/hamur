import { otpFieldPrimitive, otpFieldTags } from '@hamur/ui-dom/otp-field'
import { isRtl } from '../internals/field'
import { authoredAttributes } from '../internals/primitive'
import { defineControl } from '../internals/form'
import { Separator } from '../separator'
import { textControl } from '../internals/text'

/** The inputs of the root around `host`, in document order. */
function inputsOf(host: HTMLElement) {
  const rootTag = host.localName.replace(/-slot$/, '')
  const root = host.parentElement?.closest(rootTag)
  if (!root) return { root, inputs: [] as Element[] }
  const inputs = [...root.querySelectorAll(host.localName)].filter(
    (input) => input.parentElement?.closest(rootTag) === root,
  )
  return { root, inputs }
}

const parts = defineControl(otpFieldPrimitive, otpFieldTags, {
  parts: {
    root: {
      options: (host) => ({
        renderer: {
          direction: isRtl(host) ? 'rtl' : 'ltr',
          labelledBy: authoredAttributes(host).get('aria-labelledby'),
        },
      }),
    },
    slot: {
      // An input's index is its place among the root's inputs, read again when they change.
      options: (host) => {
        const index = inputsOf(host).inputs.indexOf(host)
        return index === -1 ? {} : { key: index }
      },
      bind(element, instance, part) {
        const stopText = textControl.bind!(element, instance, part)
        const { root } = inputsOf(part.host)
        const observer = new MutationObserver(part.refresh)
        if (root) observer.observe(root, { childList: true, subtree: true })
        return () => {
          observer.disconnect()
          stopText?.()
        }
      },
    },
  },
})

/** A one-time code input, one character per input: `<hamur-otp-field>` and its inputs. */
export const OTPField = { Root: parts.Root, Input: parts.Slot, Separator }
