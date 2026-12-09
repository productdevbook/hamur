import { describe, expectTypeOf, it } from 'vitest'
import { REASONS } from '../../src/events'
import { defineOptions, definePrimitive, opt, ref } from '../../src/primitive'
import type { ChangeDetails, OptionsOf } from '../../src/primitive'

// Today's hand-written option props of the Switch root (react-next `SwitchRoot.Props`), without
// what a renderer owns: the element props, `render`, `className`, `style` and `inputRef`.
type SwitchRootChangeEventDetails = ChangeDetails<typeof REASONS.none>
interface SwitchRootProps {
  id?: string | undefined
  checked?: boolean | undefined
  defaultChecked?: boolean | undefined
  disabled?: boolean | undefined
  name?: string | undefined
  form?: string | undefined
  onCheckedChange?:
    | ((checked: boolean, eventDetails: SwitchRootChangeEventDetails) => void)
    | undefined
  readOnly?: boolean | undefined
  required?: boolean | undefined
  value?: string | undefined
  uncheckedValue?: string | undefined
  nativeButton?: boolean | undefined
}

const switchOptions = defineOptions({
  id: opt.id({ doc: 'The id of the hidden input element.' }),
  checked: opt.boolean({
    controlled: true,
    default: false,
    reasons: [REASONS.none],
    doc: 'Whether the switch is currently active.',
  }),
  disabled: opt.boolean({ default: false, doc: 'Whether the component ignores user interaction.' }),
  name: opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  readOnly: opt.boolean({ default: false }),
  required: opt.boolean({ default: false }),
  value: opt.string(),
  uncheckedValue: opt.string(),
  nativeButton: opt.boolean({ default: false }),
})

// Today's hand-written props of the Popover root (react-next `PopoverRoot.Props`), without the
// React-only `actionsRef` and `children`.
interface PopoverHandle<Payload> {
  readonly payload?: Payload
}
type PopoverRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closePress
  | typeof REASONS.focusOut
  | typeof REASONS.imperativeAction
  | typeof REASONS.none
type PopoverRootChangeEventDetails = ChangeDetails<PopoverRootChangeEventReason> & {
  preventUnmountOnClose: () => void
}
interface PopoverRootProps<Payload = unknown> {
  defaultOpen?: boolean | undefined
  open?: boolean | undefined
  onOpenChange?: ((open: boolean, eventDetails: PopoverRootChangeEventDetails) => void) | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  modal?: boolean | 'trap-focus' | undefined
  triggerId?: string | null | undefined
  defaultTriggerId?: string | null | undefined
  handle?: PopoverHandle<Payload> | undefined
}

const popoverOptions = defineOptions({
  open: opt.boolean({
    controlled: true,
    default: false,
    reasons: [
      REASONS.triggerHover,
      REASONS.triggerFocus,
      REASONS.triggerPress,
      REASONS.outsidePress,
      REASONS.escapeKey,
      REASONS.closePress,
      REASONS.focusOut,
      REASONS.imperativeAction,
      REASONS.none,
    ],
    details: opt.details<{ preventUnmountOnClose: () => void }>(),
  }),
  onOpenChangeComplete: opt.callback<(open: boolean) => void>(),
  modal: opt.enum([true, false, 'trap-focus'], { default: false }),
  triggerId: opt.id({ nullable: true }),
  defaultTriggerId: opt.id({ nullable: true }),
  handle: opt.value<PopoverHandle<unknown>>(),
})

describe('option descriptors', () => {
  it('give the Switch root props type', () => {
    expectTypeOf<OptionsOf<typeof switchOptions>>().toEqualTypeOf<SwitchRootProps>()
  })

  it('give the Popover root props type', () => {
    expectTypeOf<OptionsOf<typeof popoverOptions>>().toEqualTypeOf<PopoverRootProps>()
  })

  it('reject a default of the wrong type', () => {
    defineOptions({
      // @ts-expect-error a boolean option's default is a boolean
      disabled: opt.boolean({ default: 'no' }),
      // @ts-expect-error an enum's default is one of its values
      modal: opt.enum([true, false, 'trap-focus'], { default: 'trap' }),
      // @ts-expect-error a value's default has the value's type
      items: opt.value<readonly number[]>({ default: ['a'] }),
    })
  })

  it('make a required option required', () => {
    const options = defineOptions({ key: opt.value<number>({ required: true }) })
    expectTypeOf<OptionsOf<typeof options>>().toEqualTypeOf<{ key: number }>()
  })
})

describe('references', () => {
  it('reject a slot the primitive does not have', () => {
    definePrimitive({
      name: 'refs',
      // @ts-expect-error `ref` names a slot the primitive lacks
      slots: (slot) => ({
        trigger: slot({ attrs: { 'aria-controls': ref('missing') } }),
        popup: slot({ attrs: { role: 'dialog' } }),
      }),
    })
    definePrimitive({
      name: 'refs',
      slots: (slot) => ({
        trigger: slot({ attrs: { 'aria-controls': ref('popup') } }),
        popup: slot({ attrs: { role: 'dialog' } }),
      }),
    })
  })
})

const agentOptions = defineOptions({
  checked: opt.boolean({ controlled: true, default: false }),
  disabled: opt.boolean({ default: false }),
})
const agentApi = () => ({ toggle: () => true })

describe('agent actions', () => {
  const options = agentOptions
  const api = agentApi

  it('accept a controlled key and an api member with option keys', () => {
    definePrimitive({
      name: 'agent',
      options,
      api,
      agent: { actions: ['checked', { call: 'toggle', args: ['disabled'] }] },
    })
  })

  it('reject a key that is not a controlled option', () => {
    // @ts-expect-error `disabled` is not controlled
    definePrimitive({ name: 'agent', options, api, agent: { actions: ['disabled'] } })
  })

  it('reject an api member that does not exist', () => {
    definePrimitive({
      name: 'agent',
      options,
      api,
      // @ts-expect-error the api has no `open`
      agent: { actions: [{ call: 'open', args: [] }] },
    })
  })

  it('reject an argument key the descriptors lack', () => {
    definePrimitive({
      name: 'agent',
      options,
      api,
      // @ts-expect-error no option `size`
      agent: { actions: [{ call: 'toggle', args: ['size'] }] },
    })
  })
})
