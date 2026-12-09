import type * as Kernel from '../../../ui-core/src/primitive/index'

/** A primitive whose label and trigger name parts that render after them. */
export function defineReferences(kernel: typeof Kernel) {
  const { defineOptions, definePrimitive, opt, ref } = kernel
  return definePrimitive({
    name: 'references',
    options: defineOptions({
      open: opt.boolean({ controlled: true, default: false, reasons: ['none'] }),
    }),
    state: () => ({ active: 1 }),
    slots: (slot) => ({
      root: slot({}),
      option: slot({ props: defineOptions({ key: opt.number({ required: true }) }) }),
      label: slot({ attrs: { for: ref('control') } }),
      control: slot({ attrs: { role: 'textbox' } }),
      trigger: slot({
        attrs: {
          'aria-controls': ref('popup'),
          'aria-activedescendant': ref('option', (state) => state.active),
        },
      }),
      popup: slot({ present: (state) => state.open, attrs: { role: 'dialog' } }),
    }),
  })
}

export type ReferencesPrimitive = ReturnType<typeof defineReferences>
