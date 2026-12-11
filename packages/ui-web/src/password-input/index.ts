import {
  passwordInputInputPrimitive,
  passwordInputInputTags,
  passwordInputPrimitive,
  passwordInputTags,
} from '@hamur/ui-dom/password-input'
import { followInstance, instanceOf, provideInstance } from '../internals/composite'
import { fieldOf } from '../internals/field'
import { FIELD, defineControl, followContext } from '../internals/form'
import { authorNamed } from '../internals/labels'
import { defineParts } from '../internals/primitive'

/**
 * The browser collapses the selection of an input a moment after its `type` changed, when the
 * controller restored it at once: the selection kept before the change is written back then.
 */
function keepSelection(input: HTMLInputElement) {
  const doc = input.ownerDocument
  let type = input.type
  let kept:
    | { type: string; start: number; end: number; direction: 'forward' | 'backward' | 'none' }
    | undefined
  let watching = false
  const onSelection = () => {
    if (doc.activeElement !== input || input.selectionStart == null) return
    const start = input.selectionStart
    const end = input.selectionEnd ?? start
    if (watching && kept && input.type !== kept.type && start === end && kept.start !== kept.end) {
      watching = false
      input.setSelectionRange(kept.start, kept.end, kept.direction)
    } else if (!watching) {
      kept = { type: input.type, start, end, direction: input.selectionDirection ?? 'none' }
    }
  }
  const observer = new MutationObserver(() => {
    if (input.type === type) return
    type = input.type
    watching = true
    setTimeout(() => {
      watching = false
    }, 300)
  })
  observer.observe(input, { attributes: true, attributeFilter: ['type'] })
  doc.addEventListener('selectionchange', onSelection)
  return () => {
    observer.disconnect()
    doc.removeEventListener('selectionchange', onSelection)
  }
}

// The root is defined first: an Input reads its root's instance when it upgrades.
const root = defineParts(passwordInputPrimitive, passwordInputTags, {
  parts: {
    root: {
      options: (host) => ({ fieldDisabled: Boolean(fieldOf(host).disabled) }),
      bind(_, instance, { host, refresh }) {
        const stops = [provideInstance(host, instance), followContext(host, FIELD, refresh)]
        return () => {
          for (const stop of stops) stop()
        }
      },
    },
    toggle: authorNamed,
  },
})

const input = defineControl(passwordInputInputPrimitive, passwordInputInputTags, {
  parts: {
    root: {
      options: (host) => ({ root: instanceOf(host, 'password-input') }),
      bind(element, _, { host, refresh }) {
        const stopFollow = followInstance(host, 'password-input', refresh)
        const stopKeeping = keepSelection(element as HTMLInputElement)
        return () => {
          stopFollow?.()
          stopKeeping()
        }
      },
    },
  },
})

/**
 * A password field with a button that shows or hides it: `<hamur-password-input>` around
 * `<hamur-password-input-input>` (your `<input>`) and `<hamur-password-input-toggle>` (your
 * `<button>`).
 */
export const PasswordInput = {
  Root: root.Root,
  Input: input.Root,
  Toggle: root.Toggle,
  Indicator: root.Indicator,
}
