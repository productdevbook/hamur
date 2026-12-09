import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { labelClassName } from '../../styles/label.ts'
import { Label } from '../../vue/label'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

describe('Label', () => {
  itRendersParts([
    { name: 'Label', Component: Label, slot: 'label', tag: 'label', className: labelClassName },
  ])

  it('passes for to the label', async () => {
    await render(() => h(Label, { for: 'email' }, () => 'Email'))
    expect(slot('label')!.getAttribute('for')).toBe('email')
    expect(slot('label')!.textContent).toBe('Email')
  })

  it("dims inside a disabled group through Base UI's valueless data-disabled", () => {
    expect(labelClassName).toContain('group-data-disabled:opacity-50')
    expect(labelClassName).not.toContain('data-[disabled=true]')
  })
})
