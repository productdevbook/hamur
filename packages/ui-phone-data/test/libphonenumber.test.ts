import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import all from '../src/data/all'
import codes from '../src/data/codes'

const require = createRequire(import.meta.url)

type Format = [string, string, string[]?, (string | 0)?, (0 | 1)?, string?]
type Country = [
  string,
  string,
  string,
  number[],
  Format[]?,
  string?,
  string?,
  string?,
  string?,
  string?,
  string?,
  unknown?,
  string?,
]

const min: {
  country_calling_codes: Record<string, string[]>
  countries: Record<string, Country>
  nonGeographic: Record<string, Country>
} = JSON.parse(readFileSync(require.resolve('libphonenumber-js/metadata.min.json'), 'utf8'))

const theirs: [string, Country][] = [
  ...Object.entries(min.countries),
  ...Object.entries(min.nonGeographic).map(([code, country]): [string, Country] => [
    `+${code}`,
    country,
  ]),
]

describe('against the min metadata of libphonenumber-js of the same release', () => {
  it('lists the same regions and non-geographic codes', () => {
    expect(Object.keys(all).sort()).toEqual(theirs.map(([id]) => id).sort())
    expect(Object.keys(codes).sort()).toEqual(Object.keys(all).sort())
  })

  it('gives every calling code the same regions, the main one first', () => {
    for (const [code, regions] of Object.entries(min.country_calling_codes)) {
      const ours = Object.entries(all)
        .filter(([id, region]) => region.callingCode === code && !id.startsWith('+'))
        .sort(([, a], [, b]) => Number(Boolean(b.main)) - Number(Boolean(a.main)))
        .map(([id]) => id)
      if (regions.includes('001')) continue
      expect({ code, regions: ours[0] }).toEqual({ code, regions: regions[0] })
      expect({ code, regions: [...ours].sort() }).toEqual({ code, regions: [...regions].sort() })
    }
  })

  it.each(theirs.map(([id, country]) => ({ id, country })))(
    '$id: same calling code, prefixes, lengths and formats',
    ({ id, country }) => {
      const [
        code,
        internationalPrefix,
        ,
        lengths,
        formats,
        nationalPrefix,
        ,
        nationalPrefixForParsing,
        transformRule,
        ,
        leadingDigits,
      ] = country
      const ours = all[id]
      expect(ours.callingCode).toBe(code)
      expect(ours.internationalPrefix ?? '').toBe(id.startsWith('+') ? '' : internationalPrefix)
      expect(ours.nationalPrefix).toBe(nationalPrefix || undefined)
      expect(ours.lengths).toEqual(lengths)
      expect(ours.nationalPrefixTransformRule).toBe(transformRule || undefined)
      expect(ours.leadingDigits).toBe(leadingDigits || undefined)
      if (nationalPrefixForParsing && nationalPrefixForParsing !== nationalPrefix) {
        expect(ours.nationalPrefixForParsing).toBe(nationalPrefixForParsing)
      }
      expect(
        (ours.formats ?? []).map((format) => [
          format.pattern,
          format.format,
          format.leadingDigits ?? [],
        ]),
      ).toEqual(
        (formats || []).map(([pattern, format, leading]) => [pattern, format, leading ?? []]),
      )
    },
  )
})
