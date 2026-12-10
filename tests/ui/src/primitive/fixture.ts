import type * as Kernel from '../../../../packages/ui-core/src/primitive/index'

/** Counts calls per name: the attribute evaluations of the counters. */
export type Calls = Map<string, number>

/**
 * The renderer conformance suite's test primitive (no component), built from the kernel it is
 * given: a `root` with a controlled key, an escape, a `live` attribute, a press, a `keydown` handler and client-only state; a keyed `item`; a
 * `trigger` whose references name the popup and the highlighted item; and a `popup` that is not
 * always present.
 */
export function defineConformancePrimitive(
  kernel: typeof Kernel,
  calls: Calls = new Map(),
  log?: string[],
) {
  const { definePrimitive, defineOptions, keyed, names, opt, ref } = kernel
  const call = (name: string) => calls.set(name, (calls.get(name) ?? 0) + 1)
  // With a `log`: each bind, each root commit, and the first microtask after the first bind.
  let ticking = false
  const bound = (name: string, api: unknown) => {
    void api
    log!.push(`bind ${name}`)
    if (!ticking) {
      ticking = true
      queueMicrotask(() => log!.push('microtask'))
    }
  }
  const binds = (name: (props: any) => string) => ({
    bind: (el: Element, part: Kernel.PartContext) => {
      if (!log) return undefined
      bound(name(part.props), part.api)
      return part.watchProps?.(() =>
        log.push(`update ${name(part.props)} ${el.getAttribute('style')} ${el.className}`),
      )
    },
  })
  return definePrimitive({
    name: 'conformance',
    options: defineOptions({
      checked: opt.boolean({ controlled: true, default: false, reasons: ['none'] }),
      disabled: opt.boolean({ default: false }),
      orientation: opt.enum(['horizontal', 'vertical'], { default: 'horizontal' }),
    }),
    state: () => ({
      highlighted: keyed<number | undefined>(undefined),
      pointer: 0,
      size: 0,
      open: false,
      platform: 'server',
    }),
    client: () => ({ platform: 'browser' }),
    api: (context) => {
      if (log) context.onCommit(() => log.push('commit'))
      return {
        toggle: (event?: Event) =>
          context.change('checked', !context.state.checked, { reason: 'none', event }),
        highlight: (key: number | undefined) => context.set('highlighted', key),
        point: (value: number) => context.set('pointer', value),
        setOpen: (open: boolean) => context.set('open', open),
        resize: (size: number) => context.set('size', size),
      }
    },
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
          'data-platform': (state) => state.platform,
          style: (state) => (log ? `width: ${state.size}px` : undefined),
        },
        live: {
          'data-pointer': (state) => {
            call('root:data-pointer')
            return String(state.pointer)
          },
        },
        on: {
          keydown: (event, { api }) => {
            if (event.key === 'Home') api.highlight(0)
          },
        },
        press: ({ api }, event) => api.toggle(event),
        state: (state, options) => ({
          checked: state.checked,
          disabled: options.disabled,
          size: state.size,
        }),
        ...binds(() => 'root'),
      }),
      item: slot({
        props: defineOptions({ key: opt.number({ required: true }) }),
        attrs: {
          'data-highlighted': (state, _, props) => {
            call('item:data-highlighted')
            return state.highlighted.is(props.key) ? '' : undefined
          },
        },
        ...binds((props) => `item ${props.key}`),
      }),
      trigger: slot({
        attrs: {
          'aria-controls': ref('popup'),
          'aria-activedescendant': ref('item', (state) => state.highlighted),
        },
        ...binds(() => 'trigger'),
      }),
      popup: slot({
        present: (state) => state.open,
        attrs: { role: 'dialog' },
      }),
    }),
  })
}

export type ConformancePrimitive = ReturnType<typeof defineConformancePrimitive>
