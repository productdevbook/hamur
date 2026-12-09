import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { Switch } from '../src/switch'
import { useFieldContext, useFormContext, useLabelableContext } from '../src/internals'
import { render } from './upstream/helpers'

describe('Switch mount cost (Vue)', () => {
  it('a Switch outside a Field, Form and label shares the computed refs of the standalone contexts', async () => {
    const seen: unknown[][] = []
    const Probe = defineComponent({
      setup() {
        const field = useFieldContext()
        const form = useFormContext()
        const labelable = useLabelableContext()
        seen.push([
          field.invalid,
          field.state,
          field.validationMode,
          form.errors,
          form.validationMode,
          labelable.controlId,
        ])
        return () => null
      },
    })
    await render(() => [
      h(Probe),
      h(Probe),
      h(Switch.Root, null, () => h(Switch.Thumb)),
      h(Switch.Root, null, () => h(Switch.Thumb)),
      h(Probe),
    ])
    expect(seen).toHaveLength(3)
    seen[0].forEach((ref, index) => {
      expect(seen[1][index]).toBe(ref)
      expect(seen[2][index]).toBe(ref)
    })
  })

  it('keeps the mutable refs of the standalone contexts per control', async () => {
    const seen: ReturnType<typeof useFieldContext>[] = []
    const labelables: ReturnType<typeof useLabelableContext>[] = []
    const Probe = defineComponent({
      setup() {
        seen.push(useFieldContext())
        labelables.push(useLabelableContext())
        return () => null
      },
    })
    await render(() => [h(Probe), h(Probe)])
    expect(seen[0].validation.inputRef).not.toBe(seen[1].validation.inputRef)
    expect(seen[0].focusOwnerRef).not.toBe(seen[1].focusOwnerRef)
    expect(labelables[0].labelId).not.toBe(labelables[1].labelId)
    expect(labelables[0].messageIds).not.toBe(labelables[1].messageIds)
  })
})
