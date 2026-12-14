import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  promptInputInputPrimitive,
  promptInputKeyHint,
  promptInputPrimitive,
  promptInputTags,
} from '@hamur/ui-dom/prompt-input'
import { attributesOf, authoredOf, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/prompt-input/index'

const ROOT = promptInputPrimitive as unknown as Primitive
const INPUT = promptInputInputPrimitive as unknown as Primitive

/**
 * The tree of `promptInputTree`: the form with the Input, its key description after the textarea,
 * the Submit with its text, and the status region last.
 */
function promptInput(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = { ...(promptInputTags as Record<string, string>), input: 'textarea' }
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...optionNames(INPUT)],
    transparent: [names('root')],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const input = serverInstance(INPUT, { root: instance })
      const view = instance.view(undefined)
      const hint = promptInputKeyHint(view.state, view.options)
      const part = (slot: string, inner = '') =>
        `<${names(slot)} ${attributesOf(instance, slot)}>${inner}</${names(slot)}>`
      const textarea = `<textarea aria-label="Message" placeholder="Ask anything" ${attributesOf(
        input,
        'root',
      ).replace(/(?:^| )value(?:="[^"]*")?(?= |$)/, '')}></textarea>`
      const html =
        `<${names('root')} ${authoredOf(ROOT, props).attributes}>` +
        `<form ${attributesOf(instance, 'root')}>` +
        `<${names('input')}>${textarea}${hint ? part('keyHint', hint) : ''}</${names('input')}>` +
        `<${names('submit')}><button ${attributesOf(instance, 'submit')}>Send</button></${names('submit')}>` +
        part('status') +
        `</form></${names('root')}>`
      input.destroy()
      instance.destroy()
      return html
    },
  }
}

export const promptInputBuilders = (): Record<string, WebBuilder> => ({
  'prompt-input': promptInput(),
})
