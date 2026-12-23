import { describe, expectTypeOf, it } from 'vitest'
import type { resolveFieldConfig } from '../src/dateField'

describe('resolveFieldConfig', () => {
  it('takes every kind but a duration, which has a resolver of its own', () => {
    expectTypeOf<Parameters<typeof resolveFieldConfig>[0]['kind']>().toEqualTypeOf<
      'date' | 'time' | 'datetime' | 'month' | 'year'
    >()
  })
})
