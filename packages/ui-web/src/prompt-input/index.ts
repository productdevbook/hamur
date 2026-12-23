import {
  promptInputInputPrimitive,
  promptInputInputTags,
  promptInputKeyHint,
  promptInputPrimitive,
  promptInputTags,
} from '@hamur/ui-dom/prompt-input'
import { addStatus } from '../internals/commit'
import { addCompletionHint } from '../internals/completion-hint'
import { followInstance, instanceOf, keyOf, provideInstance } from '../internals/composite'
import { defineControl } from '../internals/form'
import { authorLabels, authorNamed } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import { fallbackText } from '../internals/text'
import { autosizeTextarea } from '../internals/textarea'

const ROOT = `${ELEMENT_PREFIX}-prompt-input`
const KEY_HINT = `${ROOT}-key-hint`

// The root is defined first: an Input reads its root's instance when it upgrades.
const root = defineParts(promptInputPrimitive, promptInputTags, {
  parts: {
    // The status region is the form's last child.
    root: {
      bind(element, instance, { host }) {
        const stops = [
          provideInstance(host, instance),
          addStatus(element, `${ROOT}-status`, 'append'),
        ]
        return () => {
          for (const stop of stops) stop()
        }
      },
    },
    // Its type follows what a press does: `submit` to send, `button` to stop.
    submit: {
      options(host) {
        const labelledBy = authorLabels(host.firstElementChild ?? host)['aria-labelledby']
        return labelledBy ? { 'aria-labelledby': labelledBy } : {}
      },
      attrs: authorNamed.attrs,
    },
    keyHint: fallbackText(({ state, options }) => promptInputKeyHint(state, options) || null),
  },
})

/** The textareas whose `aria-describedby` the Input wrote, not their author. */
const described = new WeakSet<Element>()

/** The key description the Input renders after its textarea, which describes it. */
function keyHintOf(host: HTMLElement) {
  const textarea = host.firstElementChild
  if (!textarea) return null
  let hint = textarea.nextElementSibling
  if (hint?.localName !== KEY_HINT) {
    hint = host.ownerDocument.createElement(KEY_HINT)
    textarea.after(hint)
  }
  if (!hint.id) hint.id = keyOf(hint)
  return { textarea, hint }
}

const input = defineControl(promptInputInputPrimitive, promptInputInputTags, {
  parts: {
    root: {
      options(host) {
        const root = instanceOf(host, 'prompt-input')
        const own = keyHintOf(host)
        if (own) {
          const { textarea, hint } = own
          const shown = !root || promptInputKeyHint(root.state, root.options) !== ''
          if (shown && !textarea.hasAttribute('aria-describedby')) {
            textarea.setAttribute('aria-describedby', hint.id)
            described.add(textarea)
          } else if (!shown && described.has(textarea)) {
            textarea.removeAttribute('aria-describedby')
            described.delete(textarea)
          }
        }
        return {
          ...autosizeTextarea.options!(host),
          root,
          completion: instanceOf(host, 'inline-completion'),
        }
      },
      bind(element, instance, part) {
        const stops = [
          followInstance(part.host, 'prompt-input', part.refresh),
          autosizeTextarea.bind!(element, instance, part),
          followInstance(part.host, 'inline-completion', part.refresh),
          instanceOf(part.host, 'inline-completion') ? addCompletionHint(element) : undefined,
        ]
        return () => {
          for (const stop of stops) stop?.()
          const hint = element.nextElementSibling
          if (hint?.localName === KEY_HINT) hint.remove()
        }
      },
      attrs: autosizeTextarea.attrs,
    },
  },
})

/**
 * A message field that sends with Enter or its Submit, and stops the reply while it streams:
 * `<hamur-prompt-input>` around your `<form>` with `<hamur-prompt-input-input>` (your
 * `<textarea>`) and `<hamur-prompt-input-submit>` (your `<button>`); the status region is the
 * form's last child.
 */
export const PromptInput = {
  Root: root.Root,
  Input: input.Root,
  Submit: root.Submit,
}
