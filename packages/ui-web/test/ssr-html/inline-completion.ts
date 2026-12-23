import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  inlineCompletionInputPrimitive,
  inlineCompletionKeyHint,
  inlineCompletionPrimitive,
  inlineCompletionTags,
} from '@hamur/ui-dom/inline-completion'
import { attributesOf, authoredOf, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/inline-completion/index'

const ROOT = inlineCompletionPrimitive as unknown as Primitive
const INPUT = inlineCompletionInputPrimitive as unknown as Primitive

/**
 * The tree of `inlineCompletionTree`: the root with the Input, its key description after the
 * textarea, the Ghost, the Accept with its text, and the status region last.
 */
function inlineCompletion(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = { ...(inlineCompletionTags as Record<string, string>), input: 'textarea' }
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...optionNames(INPUT)],
    transparent: [],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const input = serverInstance(INPUT, { root: instance })
      const view = instance.view(undefined)
      const hint = inlineCompletionKeyHint(view.state, view.options)
      const part = (slot: string, inner = '') =>
        `<${names(slot)} ${attributesOf(instance, slot)}>${inner}</${names(slot)}>`
      const textarea = `<textarea aria-label="Reply" ${attributesOf(input, 'root').replace(
        /(?:^| )value(?:="[^"]*")?(?= |$)/,
        '',
      )}>Hello</textarea>`
      const html =
        `<${names('root')} ${authoredOf(ROOT, props).attributes} ${attributesOf(instance, 'root')}>` +
        `<${names('input')}>${textarea}${hint ? part('keyHint', hint) : ''}</${names('input')}>` +
        part('ghost') +
        `<${names('accept')}><button ${attributesOf(instance, 'accept')}>Accept</button></${names('accept')}>` +
        part('status') +
        `</${names('root')}>`
      input.destroy()
      instance.destroy()
      return html
    },
  }
}

export const inlineCompletionBuilders = (): Record<string, WebBuilder> => ({
  'inline-completion': inlineCompletion(),
})
