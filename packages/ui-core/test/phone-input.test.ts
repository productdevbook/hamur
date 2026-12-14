import { describe, expect, it } from 'vitest'
import {
  formatPhoneInput,
  formatPhoneInputText,
  getPhoneInputCallingCode,
  getPhoneInputCountries,
  getPhoneInputCountryName,
  getPhoneInputEntryValue,
  getPhoneInputFlag,
  getPhoneInputLengthError,
  getPhoneInputMask,
  getPhoneInputNumberDetails,
  getPhoneInputPattern,
  getPhoneInputRegion,
  getPhoneInputValueEntry,
  matchPhoneInputCountry,
  normalizePhoneInputEntry,
  parsePhoneInput,
  parsePhoneInputEntry,
} from '../src'
import type { PhoneInputEntry, PhoneInputFormat } from '../src'
import { metadata } from './phone-input-fixture'

const text = (
  entry: PhoneInputEntry,
  country: string | null,
  format: PhoneInputFormat = 'international',
) => formatPhoneInputText(entry, getPhoneInputMask(entry, country, metadata, format).mask)

const national = (digits: string): PhoneInputEntry => ({ international: false, digits })
const international = (digits: string): PhoneInputEntry => ({ international: true, digits })

describe('calling codes and regions', () => {
  it.each([
    { digits: '905321234567', code: '90' },
    { digits: '13035551212', code: '1' },
    { digits: '80012345678', code: '800' },
    { digits: '9', code: null },
    { digits: '99', code: null },
    { digits: '999', code: '' },
  ])('reads $code from +$digits', ({ digits, code }) => {
    expect(getPhoneInputCallingCode(digits, metadata)).toBe(code)
  })

  it('chooses the region of a shared code by its pattern, else the current one, else the main one', () => {
    expect(getPhoneInputRegion('1', '2045550123', metadata)).toBe('CA')
    expect(getPhoneInputRegion('1', '3035551212', metadata)).toBe('US')
    expect(getPhoneInputRegion('1', '2685550123', metadata)).toBe('AG')
    expect(getPhoneInputRegion('1', '303', metadata, 'CA')).toBe('CA')
    expect(getPhoneInputRegion('44', '1481256789', metadata)).toBe('GG')
    expect(getPhoneInputRegion('44', '2079460000', metadata, 'GG')).toBe('GG')
    expect(getPhoneInputRegion('44', '2079460000', metadata)).toBe('GB')
    expect(getPhoneInputRegion('800', '12345678', metadata)).toBeNull()
  })
})

describe('typed digits', () => {
  it('drops the trunk prefix once a digit follows it, where the region has one', () => {
    expect(normalizePhoneInputEntry(national('0'), 'TR', metadata)).toEqual(national('0'))
    expect(normalizePhoneInputEntry(national('05'), 'TR', metadata)).toEqual(national('5'))
    expect(normalizePhoneInputEntry(national('06'), 'IT', metadata)).toEqual(national('06'))
    expect(normalizePhoneInputEntry(national('1303'), 'US', metadata)).toEqual(national('303'))
  })

  it('reads the international prefix as +', () => {
    expect(normalizePhoneInputEntry(national('00'), 'TR', metadata)).toEqual(national('00'))
    expect(normalizePhoneInputEntry(national('0044'), 'TR', metadata)).toEqual(international('44'))
    expect(normalizePhoneInputEntry(national('01'), 'US', metadata)).toEqual(national('01'))
    expect(normalizePhoneInputEntry(national('01144'), 'US', metadata)).toEqual(international('44'))
  })

  it('makes digits international without a country', () => {
    expect(normalizePhoneInputEntry(national('4'), null, metadata)).toEqual(international('4'))
  })
})

describe('the Input text', () => {
  it.each([
    {
      entry: national('5321234567'),
      country: 'TR',
      format: 'international',
      expected: '532 123 45 67',
    },
    {
      entry: national('5321234567'),
      country: 'TR',
      format: 'national',
      expected: '0532 123 45 67',
    },
    { entry: national('532'), country: 'TR', format: 'international', expected: '532' },
    { entry: national('5321'), country: 'TR', format: 'international', expected: '532 1' },
    { entry: national('5'), country: 'TR', format: 'national', expected: '05' },
    {
      entry: national('3035551212'),
      country: 'US',
      format: 'national',
      expected: '(303) 555-1212',
    },
    {
      entry: national('3035551212'),
      country: 'US',
      format: 'international',
      expected: '303-555-1212',
    },
    {
      entry: national('7700900123'),
      country: 'GB',
      format: 'international',
      expected: '7700 900123',
    },
    { entry: national('7700900123'), country: 'GB', format: 'national', expected: '07700 900123' },
    {
      entry: international('447700900123'),
      country: 'TR',
      format: 'national',
      expected: '+44 7700 900123',
    },
    { entry: international(''), country: null, format: 'international', expected: '+' },
    { entry: international('8'), country: null, format: 'international', expected: '+8' },
    {
      entry: international('80012345678'),
      country: null,
      format: 'international',
      expected: '+800 1234 5678',
    },
  ] as const)(
    '$entry.digits in $country under $format is "$expected"',
    ({ entry, country, format, expected }) => {
      expect(text(entry, country, format)).toBe(expected)
    },
  )

  it('leaves room for the longest number of the region and no more', () => {
    expect(getPhoneInputMask(national(''), 'TR', metadata, 'international').mask.slotCount).toBe(13)
    expect(getPhoneInputMask(national(''), 'US', metadata, 'international').mask.slotCount).toBe(10)
  })
})

describe('the value', () => {
  it('is E.164, or empty without national digits', () => {
    expect(getPhoneInputEntryValue(national('5321234567'), 'TR', metadata)).toBe('+905321234567')
    expect(getPhoneInputEntryValue(national('0'), 'TR', metadata)).toBe('')
    expect(getPhoneInputEntryValue(national(''), 'TR', metadata)).toBe('')
    expect(getPhoneInputEntryValue(international('44'), 'TR', metadata)).toBe('+44')
    expect(getPhoneInputEntryValue(international(''), null, metadata)).toBe('')
  })

  it('restores national digits and the country from a value', () => {
    expect(getPhoneInputValueEntry('+447700900123', null, metadata)).toEqual({
      entry: national('7700900123'),
      country: 'GB',
    })
    expect(getPhoneInputValueEntry('+441481256789', 'GG', metadata).country).toBe('GG')
    expect(getPhoneInputValueEntry('+80012345678', 'TR', metadata)).toEqual({
      entry: international('80012345678'),
      country: null,
    })
  })

  it('details the length of the number', () => {
    expect(getPhoneInputNumberDetails(national('5321234567'), 'TR', metadata, '')).toMatchObject({
      country: 'TR',
      callingCode: '90',
      nationalNumber: '5321234567',
      possible: true,
      lengthError: null,
    })
    expect(getPhoneInputNumberDetails(national('53212'), 'TR', metadata, '').lengthError).toBe(
      'too-short',
    )
    expect(
      getPhoneInputNumberDetails(international('999123'), null, metadata, '').lengthError,
    ).toBe('invalid-country-code')
    expect(getPhoneInputLengthError('12345678901', metadata.TR)).toBe('too-short')
    expect(getPhoneInputLengthError('12345678901234', metadata.TR)).toBe('too-long')
  })

  it('gives the hidden input a pattern of the possible lengths', () => {
    const pattern = getPhoneInputPattern('90', metadata.TR)
    expect(pattern).toBe('\\+90(?:\\d{7}|\\d{10}|\\d{12,13})')
    const re = new RegExp(`^(?:${pattern})$`, 'v')
    expect(re.test('+905321234567')).toBe(true)
    expect(re.test('+90532123456')).toBe(false)
    expect(new RegExp(`^(?:${getPhoneInputPattern(null, null)})$`, 'v').test('+999')).toBe(false)
  })
})

describe('pasted and stored text', () => {
  it('reads a whole number with its calling code into the national digits under national', () => {
    expect(parsePhoneInputEntry('+1 (303) 555-1212', metadata, { country: 'US' })).toEqual({
      entry: national('3035551212'),
      country: 'US',
    })
    expect(
      parsePhoneInputEntry('+44 7700 900123', metadata, { country: 'TR', keepInternational: true }),
    ).toEqual({ entry: international('447700900123'), country: 'GB' })
  })

  it('reads the trunk prefix, the international prefix and other digits', () => {
    expect(parsePhoneInputEntry('0532 123 45 67', metadata, { country: 'TR' }).entry).toEqual(
      national('5321234567'),
    )
    expect(parsePhoneInputEntry('00 44 7700 900123', metadata, { country: 'TR' })).toEqual({
      entry: national('7700900123'),
      country: 'GB',
    })
    expect(parsePhoneInputEntry('٠٥٣٢١٢٣٤٥٦٧', metadata, { country: 'TR' }).entry).toEqual(
      national('5321234567'),
    )
  })

  it('formats and parses values for display', () => {
    expect(formatPhoneInput('+905321234567', metadata)).toBe('+90 532 123 45 67')
    expect(formatPhoneInput('+905321234567', metadata, { format: 'national' })).toBe(
      '0532 123 45 67',
    )
    expect(formatPhoneInput('', metadata)).toBe('')
    expect(parsePhoneInput('0532 123 45 67', metadata, { country: 'TR' })).toEqual({
      value: '+905321234567',
      country: 'TR',
      possible: true,
    })
    expect(parsePhoneInput('+1 204 555 0123', metadata)).toEqual({
      value: '+12045550123',
      country: 'CA',
      possible: true,
    })
  })
})

describe('the country list', () => {
  it('names regions and draws their flags as regional indicators', () => {
    expect(getPhoneInputFlag('TR')).toBe('\u{1F1F9}\u{1F1F7}')
    expect(getPhoneInputFlag('+800')).toBe('')
    expect(getPhoneInputFlag(null)).toBe('')
    expect(getPhoneInputCountryName('DE', 'de')).toBe('Deutschland')
    expect(getPhoneInputCountryName('DE', 'en', (region) => `Own ${region}`)).toBe('Own DE')
  })

  it.each([
    { locale: 'en', first: 'AG', last: 'US' },
    { locale: 'de', first: 'AG', last: 'GB' },
    { locale: 'tr', first: 'DE', last: 'TR' },
  ])('sorts the regions by their names in $locale', ({ locale, first, last }) => {
    const countries = getPhoneInputCountries(metadata, locale)
    expect(countries.map((country) => country.region)).not.toContain('+800')
    expect(countries[0].region).toBe(first)
    expect(countries.at(-1)!.region).toBe(last)
    expect(countries[0]).toMatchObject({
      callingCode: metadata[first].callingCode,
      flag: getPhoneInputFlag(first),
    })
  })

  it.each([
    { region: 'DE', query: 'deutsch', matches: true },
    { region: 'DE', query: 'germ', matches: true },
    { region: 'TR', query: 'turk', matches: true },
    { region: 'TR', query: 'tr', matches: true },
    { region: 'TR', query: '+90', matches: true },
    { region: 'TR', query: '9', matches: true },
    { region: 'TR', query: '44', matches: false },
    { region: 'TR', query: 'franc', matches: false },
  ])('matches $region to "$query": $matches', ({ region, query, matches }) => {
    expect(matchPhoneInputCountry(region, query, metadata, 'de')).toBe(matches)
  })
})
