import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  passwordInputInputPrimitive,
  passwordInputPrimitive,
  passwordInputTags,
} from '@hamur/ui-dom/password-input'
import {
  searchFieldInputPrimitive,
  searchFieldPrimitive,
  searchFieldTags,
} from '@hamur/ui-dom/search-field'
import { maskedInputModel, maskedInputPrimitive, maskedInputTags } from '@hamur/ui-dom/masked-input'
import type { MaskedView } from '@hamur/ui-dom/masked-input'
import {
  currencyInputModel,
  currencyInputPrimitive,
  currencyInputTags,
} from '@hamur/ui-dom/currency-input'
import type { CurrencyView } from '@hamur/ui-dom/currency-input'
import { textareaAutosizePrimitive, textareaAutosizeTags } from '@hamur/ui-dom/textarea-autosize'
import { editablePrimitive, editableTags } from '@hamur/ui-dom/editable'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/password-input/index'
import '../../src/search-field/index'
import '../../src/masked-input/index'
import '../../src/currency-input/index'
import '../../src/textarea-autosize/index'
import '../../src/editable/index'

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A part's element from its instance: `own` is what the author writes on it. */
const at =
  (instance: AnyInstance, names: (slot: string) => string, tags: Record<string, string>) =>
  (slot: string, inner = '', own = '', props?: Record<string, unknown>) =>
    element(names(slot), tags[slot], attributesOf(instance, slot, props), inner, own)

/**
 * A root and an Input of its own primitive (PasswordInput, SearchField): the Input reads the
 * root's instance, as the element does when it upgrades.
 */
function withInput(
  target: Primitive,
  inputTarget: Primitive,
  tags: Record<string, string>,
  markup: (
    part: ReturnType<typeof at>,
    input: (named?: string) => string,
    props: Record<string, unknown>,
    rootOwn: string,
  ) => string,
): WebBuilder {
  const names = nameOf(target.name)
  const all = { ...tags, input: 'input' }
  return {
    tags: all,
    nameOf: names,
    authored: [...optionNames(target), ...optionNames(inputTarget)],
    properties: ({ field: _, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ field: _, ...props }) {
      const { keepMounted: __, ...options } = props
      const instance = serverInstance(target, options)
      const own = serverInstance(inputTarget, { root: instance })
      const input = (named = '') =>
        element(names('input'), 'input', `${named} ${attributesOf(own, 'root')}`.trim())
      const html = markup(
        at(instance, names, all),
        input,
        props,
        authoredOf(target, props).attributes,
      )
      own.destroy()
      instance.destroy()
      return html
    },
  }
}

const passwordInput = () =>
  withInput(
    passwordInputPrimitive as unknown as Primitive,
    passwordInputInputPrimitive as unknown as Primitive,
    passwordInputTags,
    (part, input, _, own) => part('root', input() + part('toggle', part('indicator')), own),
  )

const searchField = () =>
  withInput(
    searchFieldPrimitive as unknown as Primitive,
    searchFieldInputPrimitive as unknown as Primitive,
    searchFieldTags,
    (part, input, props, own) =>
      part(
        'root',
        part('icon') +
          input('aria-label="Search"') +
          part('clear', '', props.keepMounted ? 'keep-mounted' : '', {
            keepMounted: props.keepMounted ? true : undefined,
          }),
        own,
      ),
  )

/**
 * MaskedInput and CurrencyInput: the root, a form-associated element with no hidden input, around
 * the Input (`aria-label` the five's) and its other part.
 */
function formatted(
  target: Primitive,
  tags: Record<string, string>,
  fixed: Record<string, unknown>,
  label: string,
  markup: (
    part: ReturnType<typeof at>,
    control: string,
    instance: AnyInstance,
    props: Record<string, unknown>,
  ) => string,
): WebBuilder {
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: optionNames(target),
    properties: ({ field: _, ...props }) => ({
      [names('root')]: authoredOf(target, { ...fixed, ...props }).properties,
    }),
    markup({ field: _, ...rest }) {
      const props = { ...fixed, ...rest }
      const instance = serverInstance(target, props)
      const part = at(instance, names, tags)
      const text = (instance.api as unknown as { model(): { text: string } }).model().text
      const control = part('control', '', '').replace(
        '<input ',
        `<input aria-label="${label}" value="${escape(text)}" `,
      )
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        markup(part, control, instance, props),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

const maskedInput = () =>
  formatted(
    maskedInputPrimitive as unknown as Primitive,
    maskedInputTags,
    { mask: '(999) 999-9999' },
    'Phone',
    (part, control, instance) => {
      const view = instance.view(undefined)
      const { guide } = maskedInputModel(view.state as MaskedView, view.options as never)
      return (
        control +
        part(
          'guide',
          `<span data-typed="" style="visibility: hidden;">${escape(guide.typed)}</span>` +
            `<span data-remaining="">${escape(guide.remaining)}</span>`,
        )
      )
    },
  )

const currencyInput = () =>
  formatted(
    currencyInputPrimitive as unknown as Primitive,
    currencyInputTags,
    { currency: 'USD', locale: 'en-US' },
    'Amount',
    (part, control, instance, props) => {
      if (props.currencyPlacement !== 'outside') return control
      const view = instance.view(undefined)
      const { symbol } = currencyInputModel(view.state as CurrencyView, view.options as never)
      return part('symbol', escape(symbol)) + control
    },
  )

/** One textarea named `Notes`, its text the value. */
function textareaAutosize(): WebBuilder {
  const target = textareaAutosizePrimitive as unknown as Primitive
  const names = nameOf(target.name)
  return {
    tags: textareaAutosizeTags,
    properties: (props) => ({ [names('root')]: authoredOf(target, props).properties }),
    nameOf: names,
    authored: optionNames(target),
    markup(props) {
      const instance = serverInstance(target, props)
      const text = String(props.value ?? props.defaultValue ?? '')
      const html = element(
        names('root'),
        'textarea',
        `aria-label="Notes" ${attributesOf(instance, 'root').replace(/(?:^| )value(?:="[^"]*")?(?= |$)/, '')}`,
        escape(text),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

const STATUS = 'hamur-editable-status'

/** A Preview, an Input and, with `triggers`, the three triggers, then the status region. */
function editable(): WebBuilder {
  const target = editablePrimitive as unknown as Primitive
  const names = nameOf(target.name)
  const tags = editableTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: optionNames(target),
    properties: ({ field: _, triggers: __, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ field: _, triggers, ...props }) {
      const instance = serverInstance(target, props)
      const part = at(instance, names, tags)
      const named = 'aria-label="Display name"'
      const control = (slot: string, inner: string) => {
        const attributes = attributesOf(instance, slot, { 'aria-label': 'Display name' })
        const own = /\baria-label=/.test(attributes) ? attributes : `${named} ${attributes}`
        return element(names(slot), tags[slot], own, inner)
      }
      const value = String(props.value ?? props.defaultValue ?? '')
      const preview = value === '' ? String(props.placeholder ?? '') : value
      const html =
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          control('preview', escape(preview)) +
            control('input', '') +
            (triggers
              ? part('editTrigger', 'Edit') +
                part('submitTrigger', 'Save') +
                part('cancelTrigger', 'Cancel')
              : ''),
          authoredOf(target, props).attributes,
        ) + `<${STATUS} ${attributesOf(instance, 'status')}></${STATUS}>`
      instance.destroy()
      return html
    },
  }
}

export const textBuilders = (): Record<string, WebBuilder> => ({
  'password-input': passwordInput(),
  'search-field': searchField(),
  'masked-input': maskedInput(),
  'currency-input': currencyInput(),
  'textarea-autosize': textareaAutosize(),
  editable: editable(),
})
