import { afterEach, describe, expect, it } from 'vitest'
import { Label } from '../../react/label.tsx'
import { labelClassName } from '../../styles/label.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

describe('Label', () => {
  itRendersParts([
    { name: 'Label', Component: Label, slot: 'label', tag: 'label', className: labelClassName },
  ])

  it('passes htmlFor to the label', async () => {
    await render(<Label htmlFor="email">Email</Label>)
    expect(slot('label')!.getAttribute('for')).toBe('email')
  })

  it("dims inside a disabled group through Base UI's valueless data-disabled", () => {
    expect(labelClassName).toContain('group-data-disabled:opacity-50')
    expect(labelClassName).not.toContain('data-[disabled=true]')
  })
})
