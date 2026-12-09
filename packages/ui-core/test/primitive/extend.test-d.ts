import { describe, expectTypeOf, it } from 'vitest'
import {
  defineBehavior,
  defineOptions,
  definePrimitive,
  opt,
  withBehavior,
} from '../../src/primitive'
import type {
  Instance,
  OptionsOf,
  PrimitiveOptions,
  SlotName,
  SlotPropsOf,
  SlotStateOf,
} from '../../src/primitive'

const base = definePrimitive({
  name: 'base',
  options: defineOptions({ open: opt.boolean({ controlled: true, default: false }) }),
  slots: (slot) => ({
    trigger: slot({ attrs: { 'aria-expanded': (state) => String(state.open) } }),
  }),
})

const tracked = defineBehavior({
  name: 'tracked',
  options: defineOptions({ label: opt.string({ default: 'trigger' }) }),
  state: () => ({ opens: 0 }),
  api: (context) => ({ countOpen: () => context.set('opens', context.state.opens + 1) }),
  slots: (slot) => ({
    trigger: slot({
      attrs: { 'data-tracked': (_, options) => options.label },
      press: (part) => {
        if (part.state.open === true) part.api.countOpen()
      },
    }),
    count: slot({
      props: { tone: opt.string() },
      attrs: { 'data-count': (state) => String(state.opens) },
      state: (state, _, props) => ({ opens: state.opens, tone: props.tone }),
    }),
  }),
})

const extended = withBehavior(base, tracked)
type Extended = typeof extended

describe('withBehavior', () => {
  it("gives the result the base's options and the behavior's", () => {
    expectTypeOf<OptionsOf<PrimitiveOptions<Extended>>>().toEqualTypeOf<{
      open?: boolean | undefined
      defaultOpen?: boolean | undefined
      onOpenChange?: OptionsOf<PrimitiveOptions<typeof base>>['onOpenChange']
      label?: string | undefined
    }>()
  })

  it('types a slot the behavior adds, as usePart reads it', () => {
    expectTypeOf<SlotName<Extended>>().toEqualTypeOf<'trigger' | 'count'>()
    expectTypeOf<SlotStateOf<Extended, 'count'>>().toEqualTypeOf<{
      opens: number
      tone: string | undefined
    }>()
    expectTypeOf<SlotPropsOf<Extended, 'count'>>().toEqualTypeOf<{ tone?: string | undefined }>()
    expectTypeOf<Instance<Extended>['api']['countOpen']>().toEqualTypeOf<() => void>()
  })

  it('leaves the base its own types', () => {
    expectTypeOf<SlotName<typeof base>>().toEqualTypeOf<'trigger'>()
  })
})
