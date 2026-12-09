import type * as Kernel from '../../src/primitive'

/** Counts calls per name: the attribute evaluations of the counters. */
export type Calls = Map<string, number>

/**
 * The test primitive (no component): a root with a controlled key, an escape and a `live`
 * attribute, a keyed `item` slot for the 1,000-item highlight, a `popup` that is not always
 * present, and a `trigger` whose references name the popup and the highlighted item. Built from
 * the kernel it is given; `sleepy` declares it asleep until first used.
 */
export function defineTestPrimitive(
  kernel: typeof Kernel,
  calls: Calls = new Map(),
  { sleepy = false } = {},
) {
  const { definePrimitive, defineOptions, keyed, names, opt, ref } = kernel
  const call = (name: string) => calls.set(name, (calls.get(name) ?? 0) + 1)
  return definePrimitive({
    name: 'test',
    options: defineOptions({
      checked: opt.boolean({ controlled: true, default: false, reasons: ['none'] }),
      disabled: opt.boolean({ default: false }),
      orientation: opt.enum(['horizontal', 'vertical'], { default: 'horizontal' }),
      active: opt.boolean({ default: false }),
    }),
    // Asleep until first used, or until `active` (rule 12).
    asleep: sleepy ? (options) => !options.active : undefined,
    state: () => ({ highlighted: keyed<number | undefined>(undefined), pointer: 0, open: false }),
    api: (context) => ({
      toggle: (event?: Event) =>
        context.change('checked', !context.state.checked, { reason: 'none', event }),
      highlight: (key: number | undefined) => context.set('highlighted', key),
      point: (value: number) => context.set('pointer', value),
      setOpen: (open: boolean) => context.set('open', open),
    }),
    slots: (slot) => ({
      root: slot({
        attrs: {
          role: 'switch',
          'aria-checked': (state) => {
            call('root:aria-checked')
            return String(state.checked)
          },
          'data-disabled': (_, options) => {
            call('root:data-disabled')
            return options.disabled ? '' : undefined
          },
          orientation: names(['aria-orientation', 'data-orientation'], (_, options) => {
            call('root:orientation')
            return {
              'aria-orientation': options.orientation,
              'data-orientation': options.orientation,
            }
          }),
        },
        live: {
          'data-pointer': (state) => {
            call('root:data-pointer')
            return String(state.pointer)
          },
        },
        press: ({ api }, event) => api.toggle(event),
        state: (state, options) => ({ checked: state.checked, disabled: options.disabled }),
      }),
      item: slot({
        props: defineOptions({ key: opt.number({ required: true }) }),
        attrs: {
          'data-highlighted': (state, _, props) => {
            call('item:data-highlighted')
            return state.highlighted.is(props.key) ? '' : undefined
          },
        },
      }),
      trigger: slot({
        attrs: {
          'aria-controls': ref('popup'),
          'aria-activedescendant': ref('item', (state) => state.highlighted),
        },
      }),
      popup: slot({
        present: (state) => state.open,
        attrs: { role: 'dialog' },
      }),
    }),
  })
}
