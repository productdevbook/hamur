import type * as Kernel from '../../ui-core/src/primitive/index'

export interface Seen {
  bound: boolean[]
  unbound: number
  evaluated: Map<string, number>
}

/**
 * The renderer's own test primitive (no component): a controlled `open`, a popup that is present
 * while open, a trigger and a label whose references name the popup and the trigger, a slot prop,
 * a boolean attribute and a `bind` that sees whether its element is in the document.
 */
export function defineOwnPrimitive(kernel: typeof Kernel, seen: Seen) {
  const { definePrimitive, defineOptions, opt, ref } = kernel
  const count = (name: string) => seen.evaluated.set(name, (seen.evaluated.get(name) ?? 0) + 1)
  return definePrimitive({
    name: 'own',
    options: defineOptions({
      open: opt.boolean({ controlled: true, default: false, reasons: ['none'] }),
      disabled: opt.boolean({ default: false }),
    }),
    state: () => ({ pointer: 0 }),
    api: (context) => ({
      setOpen: (open: boolean, event?: Event) =>
        context.change('open', open, { reason: 'none', event }),
      point: (value: number) => context.set('pointer', value),
    }),
    slots: (slot) => ({
      root: slot({
        attrs: {
          'data-open': (state) => (state.open ? '' : undefined),
          'data-disabled': (_, options) => {
            count('root:data-disabled')
            return options.disabled ? '' : undefined
          },
        },
        live: { 'data-pointer': (state) => String(state.pointer) },
        state: (state) => ({ open: state.open }),
        bind: (el) => {
          seen.bound.push(el.isConnected)
          return () => {
            seen.unbound += 1
          }
        },
      }),
      trigger: slot({
        attrs: {
          'aria-controls': ref('popup'),
          'aria-expanded': (state) => String(state.open),
          disabled: (_, options) => (options.disabled ? '' : undefined),
        },
        state: (_, options) => ({ disabled: options.disabled }),
        press: ({ api, state }, event) => api.setOpen(!state.open, event),
      }),
      popup: slot({
        present: (state) => state.open,
        attrs: {
          role: 'dialog',
          hidden: (_, options) => (options.disabled ? '' : undefined),
        },
      }),
      title: slot({ attrs: { id: () => 'primitive-title' } }),
      label: slot({
        props: defineOptions({ tone: opt.string({ default: 'plain' }) }),
        attrs: {
          for: ref('trigger'),
          'data-tone': (_, __, props) => {
            count('label:data-tone')
            return props.tone
          },
        },
      }),
    }),
  })
}

export type OwnPrimitive = ReturnType<typeof defineOwnPrimitive>
export const OWN_TAGS = {
  root: 'div',
  trigger: 'button',
  popup: 'div',
  label: 'label',
  title: 'h2',
} as const
