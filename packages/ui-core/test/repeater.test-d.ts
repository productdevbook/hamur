import { expectTypeOf, it } from 'vitest'
import type { RepeaterChangeEventDetails } from '../src/repeater'

it('has the row of a change, and none for a form reset', () => {
  const read = (details: RepeaterChangeEventDetails<{ id: string }>) => {
    if (details.reason === 'none') {
      expectTypeOf(details).not.toHaveProperty('item')
      return
    }
    expectTypeOf(details.item).toEqualTypeOf<{ id: string }>()
    expectTypeOf(details.from).toEqualTypeOf<number>()
    expectTypeOf(details.to).toEqualTypeOf<number>()
  }
  expectTypeOf(read).toBeFunction()
  expectTypeOf<RepeaterChangeEventDetails>().not.toHaveProperty('item')
})
