import { describe, expect, it } from 'vitest'
import { normalizeNumberText, parseNumber } from '../src'

type Call = readonly [
  text: string,
  locale: Intl.LocalesArgument,
  options: Intl.NumberFormatOptions | undefined,
  expected: number | null,
]

interface Row {
  name: string
  calls: () => Call[]
}

const format = (value: number, locale?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(locale, options).format(value)

const currency = (
  code: string,
  extra: Intl.NumberFormatOptions = {},
): Intl.NumberFormatOptions => ({
  style: 'currency',
  currency: code,
  ...extra,
})

const roundTrip = (
  values: number[],
  locale: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
): Call[] => values.map((value) => [format(value, locale, options), locale, options, value])

const UPSTREAM: Row[] = [
  {
    name: 'parses a number',
    calls: () => [[format(1234.56), undefined, undefined, 1234.56]],
  },
  { name: 'parses percentages by default', calls: () => [['12%', undefined, undefined, 0.12]] },
  {
    name: 'parses a number with Arabic numerals',
    calls: () => [['١٬٢٣٤٫٥٦', undefined, undefined, 1234.56]],
  },
  {
    name: 'parses a number with Han numerals',
    calls: () => [['一,二三四.五六', undefined, undefined, 1234.56]],
  },
  {
    name: 'parses percentages with Arabic numerals',
    calls: () => [['١٢٪', undefined, undefined, 0.12]],
  },
  {
    name: 'parses percentages with Han numerals',
    calls: () => [['一二%', undefined, undefined, 0.12]],
  },
  {
    name: 'returns null for an invalid number',
    calls: () => [['invalid', undefined, undefined, null]],
  },
  {
    name: 'handles percentages with style: "percent"',
    calls: () => [['12%', 'en-US', { style: 'percent' }, 0.12]],
  },
  {
    name: 'parses prefix percentages',
    calls: () => {
      const options: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 2 }
      return [[format(0.0123, 'tr-TR', options), 'tr-TR', options, 0.0123]]
    },
  },
  {
    name: 'parses scientific notation percentages',
    calls: () => [['1e-7%', 'en-US', { style: 'percent' }, 1e-9]],
  },
  {
    name: 'handles percentages with style: "unit" and unit: "percent"',
    calls: () => [
      ['12%', 'en-US', { style: 'unit', unit: 'percent' }, 12],
      ['12%', 'en-US', { style: 'unit', unit: 'percent', unitDisplay: 'long' }, 12],
    ],
  },
  {
    name: 'strips an interleaved percent sign (1%2)',
    calls: () => [
      ['1%2', 'en-US', { style: 'percent' }, 0.12],
      ['1%2', 'en-US', { style: 'unit', unit: 'percent' }, 12],
    ],
  },
  {
    name: 'parses fullwidth digits and punctuation',
    calls: () => [
      ['１，２３４．５６', undefined, undefined, 1234.56],
      ['１２％', undefined, undefined, 0.12],
    ],
  },
  {
    name: 'parses Persian digits',
    calls: () => [
      ['۱۲۳۴', undefined, undefined, 1234],
      ['۱۲٫۳۴', undefined, undefined, 12.34],
      ['۱۲٪', undefined, undefined, 0.12],
    ],
  },
  {
    name: 'parses Persian digits with Arabic thousands and decimal characters',
    calls: () => [['۱۲٬۳۴۵٫۶۷', undefined, undefined, 12345.67]],
  },
  {
    name: 'parses permille values',
    calls: () => [
      ['12‰', undefined, undefined, 0.012],
      ['12؉', undefined, undefined, 0.012],
    ],
  },
  {
    name: 'strips bidi/control characters',
    calls: () => [
      ['1‎234.56', undefined, undefined, 1234.56],
      ['‎12‏%', undefined, undefined, 0.12],
    ],
  },
  {
    name: 'handles unicode minus and plus signs',
    calls: () => [
      ['−1234', undefined, undefined, -1234],
      ['1234−', undefined, undefined, -1234],
      ['＋1234', undefined, undefined, 1234],
      ['1234＋', undefined, undefined, 1234],
    ],
  },
  {
    name: 'parses french formatted numbers with narrow no-break space grouping',
    calls: () => {
      const fr = format(1234.5, 'fr-FR')
      return [
        [fr, 'fr-FR', undefined, 1234.5],
        [`${fr}−`, 'fr-FR', undefined, -1234.5],
      ]
    },
  },
  {
    name: 'parses currency when options specify currency style',
    calls: () => [['$1,234.56', 'en-US', currency('USD'), 1234.56]],
  },
  {
    name: 'parses scientific notation with currency codes',
    calls: () => {
      const options = currency('EUR', {
        currencyDisplay: 'code',
        notation: 'scientific',
        maximumFractionDigits: 2,
      })
      return [[format(12345, 'en-US', options), 'en-US', options, 12300]]
    },
  },
  {
    name: 'parses localized scientific notation',
    calls: () =>
      ['ar-EG', 'fa-IR'].map((locale): Call => {
        const options: Intl.NumberFormatOptions = {
          notation: 'scientific',
          maximumFractionDigits: 2,
        }
        return [format(12345, locale, options), locale, options, 12300]
      }),
  },
  {
    name: 'parses localized percent scientific notation with a negative exponent',
    calls: () =>
      ['ar-EG', 'fa-IR'].map((locale): Call => {
        const options: Intl.NumberFormatOptions = {
          style: 'percent',
          notation: 'scientific',
          maximumFractionDigits: 2,
        }
        return [format(0.0000012345, locale, options), locale, options, 0.00000123]
      }),
  },
  {
    name: 'parses localized tiny percent scientific notation',
    calls: () =>
      ['ar-EG', 'fa-IR'].map((locale): Call => {
        const options: Intl.NumberFormatOptions = {
          style: 'percent',
          notation: 'scientific',
          maximumFractionDigits: 2,
        }
        return [format(0.0000000000012345, locale, options), locale, options, 0.00000000000123]
      }),
  },
  {
    name: 'parses a localized exponent separator typed with ASCII digits',
    calls: () => [['1.235×10^3', 'fa-IR', { notation: 'scientific' }, 1235]],
  },
  {
    name: 'parses scientific notation permille values',
    calls: () => [['1e-7‰', 'en-US', undefined, 1e-10]],
  },
  {
    name: 'parses units when options specify unit style',
    calls: () => [['12 kg', 'en-US', { style: 'unit', unit: 'kilogram' }, 12]],
  },
  {
    name: 'returns null for Infinity-like inputs',
    calls: () => [
      ['Infinity', undefined, undefined, null],
      ['-Infinity', undefined, undefined, null],
      ['∞', undefined, undefined, null],
    ],
  },
  {
    name: 'returns null when parsing overflows to Infinity',
    calls: () => [
      [
        format(Number.MAX_VALUE, 'en-US', { style: 'percent', maximumFractionDigits: 2 }),
        'en-US',
        { style: 'percent' },
        null,
      ],
    ],
  },
  {
    name: 'collapses extra dots from mixed-locale inputs',
    calls: () => [['1.234.567.89', undefined, undefined, 1234567.89]],
  },
  {
    name: 'parses number with mixed separators (FR)',
    calls: () => [['1.234.567,89', 'fr-FR', undefined, 1234567.89]],
  },
  {
    name: 'parses number with mixed separators (US)',
    calls: () => [['1.234.567,89', 'en-US', undefined, 1234.56789]],
  },
  {
    name: 'returns null for empty and whitespace-only input',
    calls: () => [
      ['', undefined, undefined, null],
      ['   ', undefined, undefined, null],
    ],
  },
  {
    name: 'returns null for just a sign',
    calls: () => [
      ['-', undefined, undefined, null],
      ['+', undefined, undefined, null],
    ],
  },
  {
    name: 'handles ASCII leading and trailing signs',
    calls: () => [
      ['+1234', undefined, undefined, 1234],
      ['1234+', undefined, undefined, 1234],
      ['-1234', undefined, undefined, -1234],
      ['1234-', undefined, undefined, -1234],
    ],
  },
  {
    name: 'supports multiple unicode minus variants',
    calls: () => [
      ['‒123', undefined, undefined, -123],
      ['–123', undefined, undefined, -123],
      ['—123', undefined, undefined, -123],
      ['－123', undefined, undefined, -123],
      ['﹣123', undefined, undefined, -123],
    ],
  },
  {
    name: 'supports additional unicode plus variants',
    calls: () => [['﹢123', undefined, undefined, 123]],
  },
  {
    name: 'handles additional percent symbol variants',
    calls: () => [
      ['12％', undefined, undefined, 0.12],
      ['12﹪', undefined, undefined, 0.12],
      ['12٪', undefined, undefined, 0.12],
    ],
  },
  {
    name: 'parses Arabic punctuation with ASCII digits',
    calls: () => [['1٬234٫56', undefined, undefined, 1234.56]],
  },
  {
    name: 'removes various Unicode space groupings (fr-FR)',
    calls: () => [
      ['1 234,56', 'fr-FR', undefined, 1234.56],
      ['1 234,56', 'fr-FR', undefined, 1234.56],
      ['1 234,56', 'fr-FR', undefined, 1234.56],
      ['1 234,56', 'fr-FR', undefined, 1234.56],
    ],
  },
  {
    name: 'handles Swiss grouping apostrophe',
    calls: () => [
      ['1’234.56', 'de-CH', undefined, 1234.56],
      ["1'234.56", 'de-CH', undefined, 1234.56],
    ],
  },
  {
    name: 'parses de-DE formatted numbers',
    calls: () => [
      ['1.234,56', 'de-DE', undefined, 1234.56],
      ['1.234.567,89', 'de-DE', undefined, 1234567.89],
    ],
  },
  {
    name: 'parses currency prefix/suffix across locales',
    calls: () => [
      [format(1234.56, 'en-US', currency('EUR')), 'en-US', currency('EUR'), 1234.56],
      [format(1234.56, 'fr-FR', currency('EUR')), 'fr-FR', currency('EUR'), 1234.56],
    ],
  },
  {
    name: 'parses a prefix symbol followed by a space',
    calls: () =>
      (
        [
          ['pt-BR', currency('BRL'), 13.5],
          ['pt-BR', currency('USD'), 13.5],
          ['pt-BR', currency('EUR'), 13.5],
          ['en-US', currency('CHF'), 13.5],
          ['eu-ES', { style: 'percent' }, 0.14],
        ] as const
      ).flatMap(([locale, options, value]) => roundTrip([value, -value], locale, options)),
  },
  {
    name: 'parses typed negatives with a spaced prefix symbol',
    calls: () => [
      ['-R$ 14,00', 'pt-BR', currency('BRL'), -14],
      ['-R$ 14,00', 'pt-BR', currency('BRL'), -14],
      ['-R$ 1.234,567', 'pt-BR', currency('BRL'), -1234.567],
      ['R$ 1.234,567', 'pt-BR', currency('BRL'), 1234.567],
      ['-US$ 13,00', 'pt-BR', currency('USD'), -13],
      ['-€ 13', 'pt-BR', currency('EUR'), -13],
      ['-CHF 13.50', 'en-US', currency('CHF'), -13.5],
      ['−% 14', 'eu-ES', { style: 'percent' }, -0.14],
      ['−% 14', 'eu-ES', { style: 'percent' }, -0.14],
    ],
  },
  {
    name: 'parses an abbreviated unit label',
    calls: () =>
      (
        [
          ['pl-PL', 'celsius'],
          ['pl-PL', 'hour'],
          ['pl-PL', 'week'],
          ['fr-FR', 'week'],
          ['de-CH', 'hour'],
          ['da-DK', 'month'],
          ['ru-RU', 'yard'],
          ['ru-RU', 'fluid-ounce'],
          ['en-US', 'kilometer-per-hour'],
          ['en-US', 'mile-per-hour'],
        ] as const
      ).flatMap(([locale, unit]) =>
        roundTrip([1, 2, 5, 21.5, -21.5, 1234.5], locale, { style: 'unit', unit }),
      ),
  },
  {
    name: 'parses typed values with a period in the unit label',
    calls: () => [
      ['21,7 st. C', 'pl-PL', { style: 'unit', unit: 'celsius' }, 21.7],
      ['-21,7 st. C', 'pl-PL', { style: 'unit', unit: 'celsius' }, -21.7],
      ['21,7 st.', 'pl-PL', { style: 'unit', unit: 'celsius' }, 21.7],
      ['2,5 sem.', 'fr-FR', { style: 'unit', unit: 'week' }, 2.5],
    ],
  },
  {
    name: 'parses the digits of the locale numbering system',
    calls: () =>
      [
        'bn-BD-u-nu-beng',
        'as-IN-u-nu-beng',
        'mr-IN-u-nu-deva',
        'ne-NP-u-nu-deva',
        'my-MM-u-nu-mymr',
        'dz-BT-u-nu-tibt',
        'en-US-u-nu-thai',
      ].flatMap((locale): Call[] => {
        const percent: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 1 }
        return [
          ...roundTrip([1234.5, -1234.5, 0.07], locale),
          ...roundTrip([1234.5, -1234.5, 0.07], locale, currency('USD')),
          [format(0.125, locale, percent), locale, percent, 0.125],
        ]
      }),
  },
  {
    name: 'parses ASCII digits in a locale with non-Latin digits',
    calls: () => [
      ['1234.5', 'bn-BD-u-nu-beng', undefined, 1234.5],
      ['-12', 'mr-IN-u-nu-deva', undefined, -12],
    ],
  },
  {
    name: 'parses digits from the numberingSystem option',
    calls: () => roundTrip([1234.5], 'en-US', { numberingSystem: 'deva' }),
  },
  {
    name: 'parses accounting negatives',
    calls: () =>
      (
        [
          ['en-US', 'USD'],
          ['fr-FR', 'EUR'],
          ['ja-JP', 'JPY'],
          ['ar', 'USD'],
          ['de-DE', 'EUR'],
        ] as const
      ).flatMap(([locale, code]) =>
        roundTrip([-13, 13], locale, currency(code, { currencySign: 'accounting' })),
      ),
  },
  {
    name: 'parses typed accounting negatives',
    calls: () => {
      const options = currency('USD', { currencySign: 'accounting' })
      return [
        ['($14.00)', 'en-US', options, -14],
        ['(14)', 'en-US', options, -14],
        ['($14.00)-', 'en-US', options, -14],
      ]
    },
  },
  {
    name: 'reads an accounting negative without its closing parenthesis as negative',
    calls: () => {
      const options = currency('USD', { currencySign: 'accounting' })
      return [
        ['($14.00', 'en-US', options, -14],
        ['(14', 'en-US', options, -14],
        ['(', 'en-US', options, null],
      ]
    },
  },
  {
    name: 'does not read parentheses as a negative without the accounting format',
    calls: () => [['($14.00)', 'en-US', currency('USD'), null]],
  },
  {
    name: 'does not read a hyphen inside a unit label as a minus sign',
    calls: () => roundTrip([7], 'ga', { style: 'unit', unit: 'acre', unitDisplay: 'long' }),
  },
  {
    name: 'strips a label that contains a shorter label of the same format',
    calls: () =>
      roundTrip([0, 1, -1, 5], 'ak', { style: 'unit', unit: 'gram', unitDisplay: 'long' }),
  },
  {
    name: 'strips a label that contains a format control character',
    calls: () => roundTrip([12.5], 'si', currency('AMD', { currencyDisplay: 'name' })),
  },
  {
    name: 'reads the group separator of locales that only group from six digits',
    calls: () => [
      ...roundTrip([1234567.89], 'ee'),
      ...roundTrip([1234567.89], 'ee', currency('USD')),
    ],
  },
  {
    name: 'reads the decimal separator of the numberingSystem option',
    calls: () => [
      ...roundTrip([1.5], 'ur', { numberingSystem: 'arab' }),
      ['21,7', 'de-DE', { numberingSystem: 'arab' }, 21.7],
    ],
  },
  {
    name: 'reads group separators of compact values below the abbreviation',
    calls: () => [
      ...roundTrip([10001], 'de-DE', { notation: 'compact' }),
      ...roundTrip([10001], 'de-CH', { notation: 'compact' }),
    ],
  },
  {
    name: 'reads a trailing minus after a complete label or Han numerals',
    calls: () => [
      ['12 kg-', 'en-US', { style: 'unit', unit: 'kilogram' }, -12],
      ['12,00 USD-', 'de-DE', currency('USD', { currencyDisplay: 'code' }), -12],
      ['一二-', 'zh', undefined, -12],
    ],
  },
  {
    name: 'does not read the hyphen of an unfinished exponent as a minus sign',
    calls: () => [['1.3E-', 'en-US', { notation: 'scientific' }, 1.3]],
  },
  {
    name: 'does not read a hyphen left by a partly deleted label as a minus sign',
    calls: () => [
      ['12,00 US-', 'de-DE', currency('USD', { currencyDisplay: 'name' }), 12],
      ['12,00-', 'de-DE', currency('USD', { currencyDisplay: 'name' }), -12],
    ],
  },
  {
    name: 'keeps a dot typed before a separator or percent sign as the decimal',
    calls: () => [
      ['0.,25', 'en-US', undefined, 0.25],
      ['$5.,00', 'en-US', currency('USD'), 5],
      ["0.'25", 'de-CH', undefined, 0.25],
      ['0.，25', 'en-US', undefined, 0.25],
      ['0.٬25', 'en-US', undefined, 0.25],
      ['0.%25', 'en-US', { style: 'percent' }, 0.0025],
    ],
  },
  {
    name: 'does not rescale a unit whose label contains a percent sign',
    calls: () => [
      ...roundTrip([0.01], 'pl-PL', { style: 'unit', unit: 'celsius-per-percent' }),
      ...roundTrip([2], 'ar-EG', { style: 'unit', unit: 'percent', unitDisplay: 'long' }),
      ['12%', 'en-US', { style: 'unit', unit: 'kilogram' }, 0.12],
    ],
  },
  {
    name: 'scales percent style even when a unit option is also set',
    calls: () => [['13%', 'en-US', { style: 'percent', unit: 'percent' }, 0.13]],
  },
  {
    name: 'keeps only the last of many dots',
    calls: () => [[`${'.0'.repeat(40000)}.5`, 'en-US', undefined, 0.5]],
  },
  {
    name: 'parses units with different formats',
    calls: () => [
      ['12 km/h', 'en-US', { style: 'unit', unit: 'kilometer-per-hour' }, 12],
      ['12 m/s', 'en-US', { style: 'unit', unit: 'meter-per-second' }, 12],
    ],
  },
  {
    name: 'treats bidi/format controls as ignorable in the middle of input',
    calls: () => [
      ['1‪234‬.56', undefined, undefined, 1234.56],
      ['‪12‬%', undefined, undefined, 0.12],
    ],
  },
  {
    name: 'returns null for Infinity with explicit sign and surrounding spaces',
    calls: () => [
      [' +Infinity ', undefined, undefined, null],
      [' -∞ ', undefined, undefined, null],
      ['+Infinity', undefined, undefined, null],
    ],
  },
  {
    name: 'collapses multiple consecutive dots keeping only the last as decimal',
    calls: () => [
      ['1..5', undefined, undefined, 1.5],
      ['123..456..789.01', undefined, undefined, 123456789.01],
      ['....5', undefined, undefined, 0.5],
    ],
  },
  {
    name: 'maps the full Persian digit range',
    calls: () => [['۹۸۷۶۵۴۳۲۱۰', undefined, undefined, 9876543210]],
  },
  {
    name: 'maps the full fullwidth digit range',
    calls: () => [['０１２３４５６７８９', undefined, undefined, 123456789]],
  },
  {
    name: 'maps the full Arabic-Indic digit range',
    calls: () => [['٩٨٧٦٥٤٣٢١٠', undefined, undefined, 9876543210]],
  },
  {
    name: 'maps the full Han digit range',
    calls: () => [['九八七六五四三二一〇', undefined, undefined, 9876543210]],
  },
  {
    name: 'maps both Han zero forms to 0',
    calls: () => [
      ['零', undefined, undefined, 0],
      ['〇', undefined, undefined, 0],
    ],
  },
]

const CURRENCY_TEXTS: Row[] = [
  {
    name: 'en-US USD',
    calls: () => roundTrip([-1234567.891, 1234.5], 'en-US', currency('USD')).map(round(2)),
  },
  {
    name: 'de-DE, es-ES and fr-FR EUR',
    calls: () =>
      ['de-DE', 'es-ES', 'fr-FR'].flatMap((locale) =>
        roundTrip([-1234567.891, 1234.5], locale, currency('EUR')).map(round(2)),
      ),
  },
  {
    name: 'de-CH CHF',
    calls: () => roundTrip([-1234567.891], 'de-CH', currency('CHF')).map(round(2)),
  },
  {
    name: 'nl-NL EUR',
    calls: () => roundTrip([-1234567.891], 'nl-NL', currency('EUR')).map(round(2)),
  },
  {
    name: 'pt-BR BRL, tr-TR TRY and en-IN INR',
    calls: () =>
      (
        [
          ['pt-BR', 'BRL'],
          ['tr-TR', 'TRY'],
          ['en-IN', 'INR'],
        ] as const
      ).flatMap(([locale, code]) =>
        roundTrip([-1234567.891], locale, currency(code)).map(round(2)),
      ),
  },
  {
    name: 'ja-JP JPY',
    calls: () => roundTrip([-1234567.891], 'ja-JP', currency('JPY')).map(round(0)),
  },
  {
    name: 'he-IL ILS',
    calls: () => roundTrip([-1234567.891], 'he-IL', currency('ILS')).map(round(2)),
  },
  {
    name: 'ar-EG EGP',
    calls: () => roundTrip([-1234.5], 'ar-EG', currency('EGP')),
  },
  {
    name: 'accounting in en-US USD and de-DE EUR',
    calls: () => [
      ...roundTrip([-1234.5], 'en-US', currency('USD', { currencySign: 'accounting' })),
      ...roundTrip([-1234.5], 'de-DE', currency('EUR', { currencySign: 'accounting' })),
    ],
  },
  {
    name: 'en-CA USD in every currency display',
    calls: () =>
      (['symbol', 'narrowSymbol', 'code', 'name'] as const).flatMap((currencyDisplay) =>
        roundTrip([12.5], 'en-CA', currency('USD', { currencyDisplay })),
      ),
  },
  {
    name: 'exact decimal strings',
    calls: () =>
      ['90071992547409.93', '12345678901234567890.12'].map((value): Call => {
        const options = currency('USD')
        const text = new Intl.NumberFormat('en-US', options).format(value as unknown as number)
        return [text, 'en-US', options, Number(value)]
      }),
  },
  {
    name: 'halfEven rounding of a decimal string',
    calls: () => {
      const options = currency('USD', { roundingMode: 'halfEven' } as Intl.NumberFormatOptions)
      return [
        [
          new Intl.NumberFormat('en-US', options).format('2.345' as unknown as number),
          'en-US',
          options,
          2.34,
        ],
      ]
    },
  },
  {
    name: 'negative zero',
    calls: () => [
      [format(-0, 'en-US', currency('USD')), 'en-US', currency('USD'), -0],
      [
        format(-0, 'en-US', currency('USD', { signDisplay: 'negative' })),
        'en-US',
        currency('USD', { signDisplay: 'negative' }),
        0,
      ],
    ],
  },
]

function round(digits: number) {
  return ([text, locale, options, expected]: Call): Call => [
    text,
    locale,
    options,
    expected === null ? null : Number(expected.toFixed(digits)),
  ]
}

describe('parseNumber', () => {
  it.each(UPSTREAM)('$name', ({ calls }) => {
    for (const [text, locale, options, expected] of calls()) {
      expect(parseNumber(text, locale, options)).toBe(expected)
    }
  })

  it.each(CURRENCY_TEXTS)('reads the formatted text of $name', ({ calls }) => {
    for (const [text, locale, options, expected] of calls()) {
      expect(parseNumber(text, locale, options)).toBe(expected)
    }
  })
})

describe('normalizeNumberText', () => {
  it('removes format controls and maps the digits, keeping the separators as written', () => {
    expect(normalizeNumberText('\u200E١٬٢٣٤٫٥', 'ar-EG')).toMatchObject({
      body: '1٬234٫5',
      negative: false,
    })
  })

  it('takes a leading or a trailing sign', () => {
    expect(normalizeNumberText('−1,234.5', 'en-US')).toMatchObject({
      body: '1,234.5',
      negative: true,
    })
    expect(normalizeNumberText('1.234,5-', 'de-DE')).toMatchObject({
      body: '1.234,5',
      negative: true,
    })
  })

  it('removes the currency labels and takes the accounting parenthesis', () => {
    const options: Intl.NumberFormatOptions = {
      style: 'currency',
      currency: 'USD',
      currencySign: 'accounting',
    }
    expect(normalizeNumberText('($1,234.50', 'en-US', options)).toMatchObject({
      body: '1,234.50',
      negative: true,
    })
    expect(
      normalizeNumberText("CHF 1'234.56", 'de-CH', { style: 'currency', currency: 'CHF' })?.body,
    ).toBe(" 1'234.56")
  })

  it('resolves the exponent separator', () => {
    expect(normalizeNumberText('1.235×۱۰^3', 'fa-IR', { notation: 'scientific' })?.body).toBe(
      '1.235e3',
    )
  })

  it('reports percent and permille signs', () => {
    expect(normalizeNumberText('12%', 'en-US')).toMatchObject({ percent: true, permille: false })
    expect(normalizeNumberText('12‰', 'en-US')).toMatchObject({ percent: false, permille: true })
  })

  it('returns null for Infinity', () => {
    expect(normalizeNumberText(' -∞ ')).toBe(null)
    expect(normalizeNumberText('+Infinity')).toBe(null)
  })
})
