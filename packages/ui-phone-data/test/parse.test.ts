import { describe, expect, it } from 'vitest'
import {
  buildCodes,
  buildGroup,
  groupByCode,
  parseLengths,
  parseMetadata,
  resolvePrefixRule,
} from '../scripts/parse'

const XML = `<phoneNumberMetadata><territories>
  <!-- A comment with a <territory id="XX"> inside. -->
  <territory id="AA" countryCode="9" leadingDigits="7" internationalPrefix="00" nationalPrefix="0"
             nationalPrefixFormattingRule="$NP$FG">
    <availableFormats>
      <numberFormat pattern="(\\d{3})(\\d{4})" nationalPrefixOptionalWhenFormatting="true">
        <leadingDigits>
          7|
          8
        </leadingDigits>
        <format>$1 $2</format>
      </numberFormat>
      <numberFormat pattern="(\\d)(\\d{3})">
        <format>$1-$2</format>
        <intlFormat>NA</intlFormat>
      </numberFormat>
      <numberFormat pattern="(\\d{3})(\\d{3})(\\d{4})" nationalPrefixFormattingRule="($NP $FG)">
        <format>($1) $2-$3</format>
        <intlFormat>$1 $2 $3</intlFormat>
      </numberFormat>
    </availableFormats>
    <generalDesc><nationalNumberPattern>\\d{7,10}</nationalNumberPattern></generalDesc>
    <noInternationalDialling>
      <possibleLengths national="4"/>
      <nationalNumberPattern>1\\d{3}</nationalNumberPattern>
    </noInternationalDialling>
    <fixedLine>
      <possibleLengths national="7,[9-10]" localOnly="5"/>
      <exampleNumber>7123456</exampleNumber>
      <nationalNumberPattern>7\\d{6}</nationalNumberPattern>
    </fixedLine>
    <mobile>
      <possibleLengths national="10"/>
      <exampleNumber>8123456789</exampleNumber>
      <nationalNumberPattern>NA</nationalNumberPattern>
    </mobile>
  </territory>
  <territory id="BB" countryCode="9" mainCountryForCode="true" internationalPrefix="011">
    <generalDesc><nationalNumberPattern>\\d{8}</nationalNumberPattern></generalDesc>
    <fixedLine>
      <possibleLengths national="8"/>
      <nationalNumberPattern>2\\d{7}</nationalNumberPattern>
    </fixedLine>
  </territory>
  <territory id="001" countryCode="800">
    <generalDesc><nationalNumberPattern>\\d{8}</nationalNumberPattern></generalDesc>
  </territory>
</territories></phoneNumberMetadata>`

describe('parseLengths', () => {
  it('reads lists and ranges', () => {
    expect(parseLengths('7,[9-11]')).toEqual([7, 9, 10, 11])
    expect(parseLengths('8')).toEqual([8])
  })
})

describe('resolvePrefixRule', () => {
  it('writes the national prefix and the first group, and drops a rule that adds nothing', () => {
    expect(resolvePrefixRule('($NP$FG)', '0')).toBe('(0$1)')
    expect(resolvePrefixRule('$NP $FG', '8')).toBe('8 $1')
    expect(resolvePrefixRule('$FG', undefined)).toBeUndefined()
    expect(resolvePrefixRule(undefined, '0')).toBeUndefined()
  })
})

describe('parseMetadata', () => {
  const territories = parseMetadata(XML)

  it('reads every territory, a non-geographic one by its calling code, and skips comments', () => {
    expect(territories.map((territory) => territory.id)).toEqual(['AA', 'BB', '+800'])
  })

  it('reads the prefixes, the lengths of every type but noInternationalDialling, and the formats used internationally', () => {
    expect(territories[0]).toEqual({
      id: 'AA',
      callingCode: '9',
      internationalPrefix: '00',
      nationalPrefix: '0',
      leadingDigits: '7',
      lengths: [7, 9, 10],
      pattern: '7\\d{6}',
      formats: [
        {
          pattern: '(\\d{3})(\\d{4})',
          format: '$1 $2',
          leadingDigits: ['7|8'],
          nationalPrefixRule: '0$1',
          nationalPrefixOptional: true,
        },
        {
          pattern: '(\\d{3})(\\d{3})(\\d{4})',
          format: '($1) $2-$3',
          intlFormat: '$1 $2 $3',
          nationalPrefixRule: '(0 $1)',
        },
      ],
    })
  })

  it('groups by calling code with the main region first, and keeps a pattern only where nothing else tells the region apart', () => {
    const groups = groupByCode(territories)
    expect(groups.get('9')!.map((territory) => territory.id)).toEqual(['BB', 'AA'])
    const group = buildGroup(groups.get('9')!)
    expect(Object.keys(group)).toEqual(['BB', 'AA'])
    expect(group.BB.pattern).toBeUndefined()
    expect(group.AA.pattern).toBeUndefined()
    expect(buildCodes(territories)).toEqual({
      AA: { callingCode: '9', internationalPrefix: '00', nationalPrefix: '0' },
      BB: { callingCode: '9', internationalPrefix: '011', main: true },
      '+800': { callingCode: '800' },
    })
  })
})
