import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { REPORT } from '../scripts/generate'
import all from '../src/data/all'
import codes from '../src/data/codes'
import gb from '../src/data/GB'
import tr from '../src/data/TR'
import us from '../src/data/US'
import index from '../src'

const regions = Object.keys(all).filter((id) => !id.startsWith('+'))

describe('codes', () => {
  it('holds the calling code and the prefixes of every region, and nothing else', () => {
    expect(Object.keys(codes).sort()).toEqual(Object.keys(all).sort())
    for (const region of Object.values(codes)) {
      expect(
        Object.keys(region).every((key) =>
          ['callingCode', 'internationalPrefix', 'nationalPrefix', 'main'].includes(key),
        ),
      ).toBe(true)
    }
    expect(codes.TR).toEqual({ callingCode: '90', internationalPrefix: '00', nationalPrefix: '0' })
    expect(codes.US).toEqual({
      callingCode: '1',
      internationalPrefix: '011',
      nationalPrefix: '1',
      main: true,
    })
    expect(codes['+800']).toEqual({ callingCode: '800' })
  })

  it('names one main region for each calling code that several regions share', () => {
    const byCode = new Map<string, string[]>()
    for (const id of regions)
      byCode.set(all[id].callingCode, [...(byCode.get(all[id].callingCode) ?? []), id])
    for (const [code, ids] of byCode) {
      const mains = ids.filter((id) => codes[id].main)
      expect({ code, mains: mains.length }).toEqual({ code, mains: ids.length > 1 ? 1 : 0 })
    }
  })
})

describe('calling-code modules', () => {
  it('give a region the whole group of its calling code', () => {
    expect(Object.keys(tr)).toEqual(['TR'])
    expect(Object.keys(gb).sort()).toEqual(['GB', 'GG', 'IM', 'JE'])
    expect(Object.keys(us)).toContain('CA')
    expect(Object.keys(us)[0]).toBe('US')
  })

  it('reads Türkiye as the numbering plan writes it', () => {
    expect(tr.TR).toMatchObject({
      callingCode: '90',
      internationalPrefix: '00',
      nationalPrefix: '0',
      lengths: [7, 10, 12, 13],
    })
    expect(tr.TR.formats!.find((format) => format.leadingDigits?.[0] === '5')).toEqual({
      pattern: '(\\d{3})(\\d{3})(\\d{2})(\\d{2})',
      format: '$1 $2 $3 $4',
      leadingDigits: ['5'],
      nationalPrefixRule: '0$1',
      nationalPrefixOptional: true,
    })
  })

  it('keeps a pattern only where it tells a region of a shared code apart', () => {
    expect(us.US.pattern).toBeUndefined()
    expect(us.CA.pattern).toBeDefined()
    expect(us.AG.pattern).toBeUndefined()
    expect(us.AG.leadingDigits).toBe('268')
    expect(tr.TR.pattern).toBeUndefined()
    expect(new RegExp(`^(?:${us.CA.pattern})$`).test('2045550123')).toBe(true)
    expect(new RegExp(`^(?:${us.CA.pattern})$`).test('2125550123')).toBe(false)
  })

  it('compiles every pattern', () => {
    for (const [id, region] of Object.entries(all)) {
      const sources = [
        region.internationalPrefix,
        region.nationalPrefixForParsing,
        region.leadingDigits,
        region.pattern,
        ...(region.formats ?? []).flatMap((format) => [
          format.pattern,
          ...(format.leadingDigits ?? []),
        ]),
      ].filter((source): source is string => source !== undefined)
      for (const source of sources) {
        expect(() => new RegExp(source, 'v'), `${id}: ${source}`).not.toThrow()
      }
    }
  })

  it('formats with groups of digits only', () => {
    for (const region of Object.values(all)) {
      for (const format of region.formats ?? [])
        expect(format.pattern).toMatch(/^(\(\\d(\{\d+(,\d+)?\})?\))+$/)
    }
  })
})

describe('the whole set', () => {
  it('is the default export of the package and merges every calling-code module', () => {
    expect(index).toBe(all)
    expect(all.TR).toEqual(tr.TR)
    expect(all.GG).toEqual(gb.GG)
    expect(regions.length).toBeGreaterThan(240)
  })

  it('reports its sizes', () => {
    const report = JSON.parse(readFileSync(REPORT, 'utf8'))
    expect(report.regions).toBe(regions.length)
    expect(report.sizes.all.brotli).toBeGreaterThan(report.sizes.codes.brotli)
  })
})
