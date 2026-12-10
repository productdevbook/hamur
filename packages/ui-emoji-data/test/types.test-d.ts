import { expectTypeOf, test } from 'vitest'
import en from '../src/data/en'
import probes from '../src/data/probes'
import type { EmojiData, EmojiProbes } from '../src'

test('a locale module is an EmojiData', () => {
  expectTypeOf(en).toEqualTypeOf<EmojiData>()
  expectTypeOf(probes).toEqualTypeOf<EmojiProbes>()
})
