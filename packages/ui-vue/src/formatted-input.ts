/**
 * What MaskedInput and CurrencyInput share on the Vue renderer: a Root that is its Field's
 * control through its Input and renders the hidden input the form submits as its last child, and
 * the Input's part, which drops the props that belong to the Root (and warns of them) and starts
 * with the first text the controller formats.
 */
import { onMounted, watch } from 'vue'
import { provideLabelable, useFieldContext, useLabelableContext } from './internals'
import { isHydrating, isServerRendering } from './server'
import type { PartLife, RootCapability } from './primitive'
import type { InputRef } from './primitive-form'
import { formControl, rootControl, useHiddenInput, withoutAttrs } from './primitive-form'

/** A Root with the labelable scope of its own outside a Field, and the hidden input after its children. */
const base = rootControl({ eager: 'event' })
export const formattedInputRoot: RootCapability = {
  ...base,
  props: { inputRef: formControl.props.inputRef },
  before(props, attrs) {
    if (!useLabelableContext().provided) provideLabelable()
    return () => ({
      hasValueChangeHandler: props.onValueChange != null || attrs['onUpdate:value'] != null,
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = base.setup(instance, props, attrs, expose, sync)
    const { validation } = useFieldContext()
    const hidden = useHiddenInput(
      instance,
      validation,
      () => props.inputRef as InputRef | undefined,
    )
    return {
      ...control,
      // A focus change reaches the Root as it does in React, where the events bubble.
      attrs(rest) {
        const { onFocus, onBlur, ...merged } = control.attrs(rest)
        return {
          ...merged,
          onFocusin: [merged.onFocusin, onFocus].flat().filter(Boolean),
          onFocusout: [merged.onFocusout, onBlur].flat().filter(Boolean),
        }
      },
      end: () => [hidden({}, {})!],
    }
  },
}

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/**
 * The Input's life: `rootOnly` are the props the Root takes (dropped from the Input, with `warn`
 * telling the app once mounted), and `text` is the first text, which the controller writes from
 * then on.
 */
export function formattedInputLife(
  rootOnly: readonly string[],
  warn: (props: Record<string, unknown>) => void,
): PartLife {
  const names: Record<string, string> = { 'onUpdate:value': 'onValueChange' }
  for (const name of rootOnly) {
    names[name] = name
    names[name.toLowerCase()] = name
    names[kebab(name)] = name
  }
  return (instance, props, attrs, element, expose) => {
    const misplaced: Record<string, unknown> = {}
    for (const key of Object.keys(attrs)) {
      if (names[key]) misplaced[names[key]] ??= attrs[key]
    }
    onMounted(() => warn({ type: props.type, ...misplaced }))
    watch(
      () => props.type,
      (type) => warn({ type }),
      { flush: 'post' },
    )
    expose?.({
      inputRef: {
        get current() {
          return (element() as HTMLInputElement | undefined) ?? null
        },
      },
    })
    const fromServer = isServerRendering() || isHydrating()
    const text = (instance.api as unknown as { model(): { text: string } }).model().text
    return {
      attrs: withoutAttrs(attrs, Object.keys(names), fromServer ? { defaultValue: text } : {}),
      // The server writes the text as the attribute; on the client it is written to the element, which puts the caret after it.
      ref(input) {
        if (input && !fromServer) (input as HTMLInputElement).value = text
      },
    }
  }
}
