import { expect, it } from 'vitest'
import { toolbarPrimitive } from '../../src/toolbar'

it('documents that links remain usable in a disabled toolbar group', () => {
  expect(toolbarPrimitive.slots.group.props.disabled.doc).toMatch(/links remain usable/i)
})
