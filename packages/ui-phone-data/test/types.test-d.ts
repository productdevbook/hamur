import { expectTypeOf, test } from 'vitest'
import all from '../src'
import codes from '../src/data/codes'
import tr from '../src/data/TR'
import type { PhoneMetadata } from '../src'

test('every module is a PhoneMetadata', () => {
  expectTypeOf(all).toEqualTypeOf<PhoneMetadata>()
  expectTypeOf(codes).toEqualTypeOf<PhoneMetadata>()
  expectTypeOf(tr).toEqualTypeOf<PhoneMetadata>()
})
