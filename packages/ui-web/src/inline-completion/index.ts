import {
  inlineCompletionInputPrimitive,
  inlineCompletionInputTags,
  inlineCompletionKeyHint,
  inlineCompletionPrimitive,
  inlineCompletionTags,
} from '@hamur/ui-dom/inline-completion'
import { addStatus } from '../internals/commit'
import { addCompletionHint } from '../internals/completion-hint'
import { followInstance, instanceOf, provideInstance } from '../internals/composite'
import { defineControl } from '../internals/form'
import { authorNamed } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import { fallbackText } from '../internals/text'
import { autosizeTextarea } from '../internals/textarea'

const ROOT = `${ELEMENT_PREFIX}-inline-completion`

// The root is defined first: an Input reads its root's instance when it upgrades.
const root = defineParts(inlineCompletionPrimitive, inlineCompletionTags, {
  parts: {
    // The status region is the root's last child.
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
    accept: authorNamed,
    keyHint: fallbackText(({ state, options }) => inlineCompletionKeyHint(state, options) || null),
  },
})

const input = defineControl(inlineCompletionInputPrimitive, inlineCompletionInputTags, {
  parts: {
    root: {
      options(host) {
        return {
          ...autosizeTextarea.options!(host),
          root: instanceOf(host, 'inline-completion'),
          multiline: host.firstElementChild?.localName !== 'input',
        }
      },
      bind(element, instance, part) {
        const stops = [
          followInstance(part.host, 'inline-completion', part.refresh),
          autosizeTextarea.bind!(element, instance, part),
          addCompletionHint(element),
        ]
        return () => {
          for (const stop of stops) stop?.()
        }
      },
      attrs: autosizeTextarea.attrs,
    },
  },
})

/**
 * Ghost text after the caret of a field, taken with Tab: `<hamur-inline-completion>` around
 * `<hamur-inline-completion-input>` (your `<textarea>` or `<input>`, or a
 * `<hamur-prompt-input-input>`), `<hamur-inline-completion-ghost>` and
 * `<hamur-inline-completion-accept>` (your `<button>`). Give the root `display: block`.
 */
export const InlineCompletion = {
  Root: root.Root,
  Input: input.Root,
  Ghost: root.Ghost,
  Accept: root.Accept,
}
