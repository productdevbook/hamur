import { afterEach, describe, expect, it } from 'vitest'
import { Label } from '../../angular/label/label.ts'
import { labelClassName } from '../../styles/label.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Label', () => {
  itRendersParts([
    {
      name: 'Label',
      imports: [Label],
      template: `<label uiLabel class="mt-7"></label>`,
      slot: 'label',
      tag: 'label',
      className: labelClassName,
    },
  ])

  it('keeps the for attribute of the label', async () => {
    await renderTemplate([Label], `<label uiLabel for="email">Email</label>`)
    expect(slot('label')!.getAttribute('for')).toBe('email')
  })

  it("dims inside a disabled group through Base UI's valueless data-disabled", () => {
    expect(labelClassName).toContain('group-data-disabled:opacity-50')
    expect(labelClassName).not.toContain('data-[disabled=true]')
  })
})
