import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PAYMENT_CARD_LABELS,
  PAYMENT_CARD_BRANDS,
  detectPaymentCardBrand,
  editPaymentCardCode,
  editPaymentCardExpiry,
  editPaymentCardNumber,
  fitPaymentCardDigits,
  fitPaymentCardExpiry,
  getPaymentCardBrandLabel,
  getPaymentCardCodeModel,
  getPaymentCardErrorMessage,
  getPaymentCardExpiryError,
  getPaymentCardExpiryModel,
  getPaymentCardInputEdit,
  getPaymentCardNumberModel,
  isLuhnValid,
  parsePaymentCardExpiry,
} from '../src/payment-card'
import type { PaymentCardEdit, PaymentCardEditOptions } from '../src/payment-card'

const brandOf = (digits: string) => detectPaymentCardBrand(digits).brand?.id
const byId = (id: string) => PAYMENT_CARD_BRANDS.find((brand) => brand.id === id)!
/** `body` with its check digit. */
const checked = (body: string) => {
  for (let digit = 0; digit < 10; digit += 1) {
    if (isLuhnValid(body + digit)) return body + digit
  }
  throw new Error('no check digit')
}

type Edit = (options: PaymentCardEditOptions) => PaymentCardEdit
/** `text` with `|` at the caret, or around the selection. */
const at = (text: string) => {
  const start = text.indexOf('|')
  const end = text.lastIndexOf('|')
  return {
    text: text.replaceAll('|', ''),
    selectionStart: start,
    selectionEnd: end === start ? start : end - 1,
  }
}
const run = (edit: Edit, text: string, inputType: string, data: string | null = null) => {
  const given = at(text)
  const result = edit({ ...given, value: given.text.replace(/\D/g, ''), inputType, data })
  return {
    text: result.text.slice(0, result.selectionEnd) + '|' + result.text.slice(result.selectionEnd),
    rejected: result.rejected,
  }
}
const typeAll = (edit: Edit, text: string, from = '|') => {
  let current = from
  for (const char of text) current = run(edit, current, 'insertText', char).text
  return current
}

describe('detectPaymentCardBrand', () => {
  it.each([
    { digits: '4', brand: 'visa' },
    { digits: '51', brand: 'mastercard' },
    { digits: '55', brand: 'mastercard' },
    { digits: '2221', brand: 'mastercard' },
    { digits: '2720', brand: 'mastercard' },
    { digits: '34', brand: 'american-express' },
    { digits: '37', brand: 'american-express' },
    { digits: '305', brand: 'diners-club' },
    { digits: '36', brand: 'diners-club' },
    { digits: '6011', brand: 'discover' },
    { digits: '644', brand: 'discover' },
    { digits: '3528', brand: 'jcb' },
    { digits: '2131', brand: 'jcb' },
    { digits: '620', brand: 'unionpay' },
    { digits: '8171', brand: 'unionpay' },
    { digits: '56', brand: 'maestro' },
    { digits: '67', brand: 'maestro' },
    { digits: '9792', brand: 'troy' },
    { digits: '650052', brand: 'troy' },
    { digits: '65083702', brand: 'troy' },
    { digits: '650099', brand: 'discover' },
  ])('reads $digits as $brand', ({ digits, brand }) => {
    expect(brandOf(digits)).toBe(brand)
  })

  it.each(['', '2', '5', '6', '65', '6500', '60', '1111', '2721', '306'])(
    'gives no brand for %j',
    (digits) => {
      expect(brandOf(digits)).toBe(undefined)
    },
  )

  it('keeps every brand the digits can become', () => {
    expect(detectPaymentCardBrand('6').candidates.map((brand) => brand.id)).toEqual([
      'discover',
      'unionpay',
      'maestro',
      'troy',
    ])
    expect(detectPaymentCardBrand('1111').candidates).toEqual([])
  })

  it('reads the table it is given', () => {
    const house = { ...byId('visa'), id: 'house', prefixes: ['400000'] }
    expect(detectPaymentCardBrand('4', [byId('visa'), house]).brand).toBe(undefined)
    expect(detectPaymentCardBrand('41', [byId('visa'), house]).brand?.id).toBe('visa')
    expect(detectPaymentCardBrand('400000', [byId('visa'), house]).brand?.id).toBe('house')
  })
})

describe('isLuhnValid', () => {
  it.each([
    '4111111111111111',
    '5555555555554444',
    '378282246310005',
    '30569309025904',
    '6011111111111117',
    '3530111333300000',
    '9792030394440796',
  ])('accepts %s', (number) => {
    expect(isLuhnValid(number)).toBe(true)
  })

  it('refuses a wrong digit, a swap and nothing', () => {
    expect(isLuhnValid('4111111111111112')).toBe(false)
    expect(isLuhnValid('5555555555545444')).toBe(false)
    expect(isLuhnValid('')).toBe(false)
  })
})

describe('getPaymentCardNumberModel', () => {
  it.each([
    { digits: '4111111111111111', text: '4111 1111 1111 1111' },
    { digits: checked('400000000000000000'), text: '4000 0000 0000 0000 006' },
    { digits: '378282246310005', text: '3782 822463 10005' },
    { digits: '30569309025904', text: '3056 930902 5904' },
    { digits: '6200000000000005', text: '6200 0000 0000 0005' },
  ])('groups $digits as $text', ({ digits, text }) => {
    const model = getPaymentCardNumberModel(digits)
    expect(model.text).toBe(text)
    expect(model.complete).toBe(true)
    expect(model.error).toBe(null)
  })

  it('accepts every length of a brand and no other', () => {
    for (const length of byId('visa').lengths) {
      const digits = checked('4'.padEnd(length - 1, '0'))
      const { complete, pattern } = getPaymentCardNumberModel(digits)
      expect(complete).toBe(true)
      expect(new RegExp(`^(?:${pattern})$`, 'v').test(digits)).toBe(true)
    }
    const seventeen = getPaymentCardNumberModel(checked('4'.padEnd(16, '0')))
    expect(seventeen.complete).toBe(false)
    expect(seventeen.error).toBe('incomplete')
    expect(new RegExp(`^(?:${seventeen.pattern})$`, 'v').test('4'.repeat(17))).toBe(false)
  })

  it('is full only at the longest length', () => {
    expect(getPaymentCardNumberModel('4111111111111111').full).toBe(false)
    expect(getPaymentCardNumberModel(checked('400000000000000000')).full).toBe(true)
    expect(getPaymentCardNumberModel('5555555555554444').full).toBe(true)
  })

  it('checks the last digit, but not of UnionPay', () => {
    expect(getPaymentCardNumberModel('4111111111111112').error).toBe('invalid-number')
    expect(getPaymentCardNumberModel('6200000000000004').error).toBe(null)
  })

  it('refuses a brand that is not accepted as soon as it is certain', () => {
    const acceptedBrands = ['visa', 'discover']
    const error = (digits: string) => getPaymentCardNumberModel(digits, { acceptedBrands }).error
    expect(error('37')).toBe('unsupported-brand')
    expect(error('4')).toBe('incomplete')
    expect(error('6')).toBe('incomplete')
    expect(error('67')).toBe('unsupported-brand')
    expect(error('1111')).toBe('unsupported-brand')
    expect(error('')).toBe(null)
    expect(getPaymentCardNumberModel('37', { acceptedBrands }).pattern).toBe(undefined)
  })
})

describe('getPaymentCardCodeModel', () => {
  it('has the length of the brand, 3 or 4 while there is none', () => {
    const complete = (digits: string, id?: string) =>
      getPaymentCardCodeModel(digits, id ? byId(id) : undefined).complete
    expect([complete('123'), complete('1234'), complete('12')]).toEqual([true, true, false])
    expect([complete('123', 'visa'), complete('1234', 'visa')]).toEqual([true, false])
    expect([complete('123', 'american-express'), complete('1234', 'american-express')]).toEqual([
      false,
      true,
    ])
  })
})

describe('parsePaymentCardExpiry', () => {
  it.each([
    '12/29',
    '12/2029',
    '1229',
    '12-29',
    '12 / 29',
    '2029-12',
    '2029/12',
    '122029',
    '202912',
    '١٢/٢٩',
  ])('reads %s as 1229', (text) => {
    expect(parsePaymentCardExpiry(text)).toBe('1229')
  })

  it('pads a month of one digit', () => {
    expect(parsePaymentCardExpiry('5/2029')).toBe('0529')
    expect(parsePaymentCardExpiry('2029-5')).toBe('0529')
  })

  it.each(['', '12', '13/29', '00/29', '2029', '12/1929', '2029-12-01', 'December'])(
    'reads %j as none',
    (text) => {
      expect(parsePaymentCardExpiry(text)).toBe(null)
    },
  )
})

describe('getPaymentCardExpiryError', () => {
  const now = { year: 2026, month: 12 }
  it.each([
    { value: '', error: null },
    { value: '1', error: 'incomplete' },
    { value: '122', error: 'incomplete' },
    { value: '13', error: 'invalid-month' },
    { value: '0029', error: 'invalid-month' },
    { value: '1126', error: 'expired' },
    { value: '1226', error: null },
    { value: '0127', error: null },
    { value: '1245', error: null },
    { value: '0146', error: 'too-far' },
  ])('gives $error for $value in December 2026', ({ value, error }) => {
    expect(getPaymentCardExpiryError(value, now)).toBe(error)
  })

  it('takes the years a card may last', () => {
    expect(getPaymentCardExpiryError('1230', now, 3)).toBe('too-far')
    expect(getPaymentCardExpiryError('1229', now, 3)).toBe(null)
  })

  it('gives the month and the year once they are there', () => {
    expect(getPaymentCardExpiryModel('122')).toMatchObject({ month: 12, year: null, text: '12/2' })
    expect(getPaymentCardExpiryModel('1229')).toMatchObject({ month: 12, year: 2029 })
    expect(getPaymentCardExpiryModel('1329').month).toBe(null)
  })
})

describe('the values from outside', () => {
  it('keeps the digits', () => {
    expect(fitPaymentCardDigits('4111-1111 1111 1111')).toBe('4111111111111111')
    expect(fitPaymentCardExpiry('2029-12')).toBe('1229')
    expect(fitPaymentCardExpiry('1329')).toBe('1329')
  })

  it('cuts no digit of a value that is too long, which is invalid', () => {
    const number = checked('400000000000000000') + '7'
    expect(fitPaymentCardDigits(number)).toBe(number)
    expect(getPaymentCardNumberModel(number)).toMatchObject({
      text: '4000 0000 0000 0000 0067',
      complete: false,
      error: 'incomplete',
    })
    expect(getPaymentCardCodeModel(fitPaymentCardDigits('12345'), undefined).complete).toBe(false)
    expect(fitPaymentCardExpiry('12/2945')).toBe('122945')
    expect(getPaymentCardExpiryModel('122945')).toMatchObject({ text: '12/2945', complete: false })
    expect(getPaymentCardExpiryError('122945', { year: 2026, month: 12 })).toBe('incomplete')
  })
})

describe('editPaymentCardNumber', () => {
  const edit: Edit = (options) => editPaymentCardNumber(options)

  it('groups as the digits are typed', () => {
    expect(typeAll(edit, '41111')).toBe('4111 1|')
    expect(typeAll(edit, '378282246310005')).toBe('3782 822463 10005|')
  })

  it('keeps the caret by its digit when the brand regroups the number', () => {
    expect(run(edit, '3|182 8224 6310', 'deleteContentForward').text).toBe('3|828 224631 0')
    expect(run(edit, '3|828 224631 0', 'insertText', '7').text).toBe('37|82 822463 10')
    expect(run(edit, '1782 8224 631|0', 'insertText', '5').text).toBe('1782 8224 6315| 0')
    expect(run(edit, '|782 8224 6310', 'insertText', '3').text).toBe('3|782 822463 10')
    expect(run(edit, '|3|782 822463 1000', 'insertText', '4').text).toBe('4|782 8224 6310 00')
  })

  it('skips a space with Backspace and Delete', () => {
    expect(run(edit, '4111 |1111', 'deleteContentBackward').text).toBe('411|1 111')
    expect(run(edit, '4111| 1111', 'deleteContentForward').text).toBe('4111 |111')
  })

  it('takes a paste with spaces and dashes', () => {
    const plain = { text: '4111 1111 1111 1111|', rejected: false }
    expect(run(edit, '|', 'insertFromPaste', ' 4111 1111 1111 1111 ')).toEqual(plain)
    expect(run(edit, '|', 'insertFromPaste', '4111-1111–1111-1111')).toEqual(plain)
    expect(run(edit, '|3782 8|', 'insertFromPaste', '4111111111111111')).toEqual(plain)
  })

  it('refuses a digit past the longest length of the brand, at the end and in the middle', () => {
    const amex = '3782 822463 10005'
    expect(run(edit, amex + '|', 'insertText', '1')).toEqual({ text: amex + '|', rejected: true })
    expect(run(edit, '3782 82|2463 10005', 'insertText', '1')).toEqual({
      text: '3782 82|2463 10005',
      rejected: true,
    })
  })

  it('takes nothing of a paste that is too long', () => {
    const none = { text: '|', rejected: true }
    expect(run(edit, '|', 'insertFromPaste', '3782822463100051')).toEqual(none)
    expect(run(edit, '|', 'insertFromPaste', checked('400000000000000000') + '7')).toEqual(none)
    expect(run(edit, '37|', 'insertFromPaste', '4'.repeat(40))).toEqual({
      text: '37|',
      rejected: true,
    })
    expect(run(edit, '|4111 1|', 'insertFromPaste', '4'.repeat(40))).toEqual({
      text: '4111 1|',
      rejected: true,
    })
  })

  it('takes a 17th digit of a Visa', () => {
    expect(run(edit, '4111 1111 1111 1111|', 'insertText', '1')).toEqual({
      text: '4111 1111 1111 1111 1|',
      rejected: false,
    })
  })

  it('drops no digit when a deletion makes the number a shorter brand', () => {
    expect(run(edit, '4|378 2822 4631 0005 000', 'deleteContentBackward').text).toBe(
      '|3782 822463 10005000',
    )
  })

  it('rejects a letter', () => {
    expect(run(edit, '41|', 'insertText', 'x')).toEqual({ text: '41|', rejected: true })
  })
})

describe('editPaymentCardCode', () => {
  it('stops at the length of the brand and keeps a longer code', () => {
    const visa: Edit = (options) => editPaymentCardCode(options, byId('visa'))
    expect(run(visa, '123|', 'insertText', '4')).toEqual({ text: '123|', rejected: true })
    expect(run(visa, '1234|', 'deleteContentBackward').text).toBe('123|')
    expect(run(visa, '|', 'insertFromPaste', '1234')).toEqual({ text: '|', rejected: true })
    const unknown: Edit = (options) => editPaymentCardCode(options, undefined)
    expect(run(unknown, '123|', 'insertText', '4').text).toBe('1234|')
  })
})

describe('editPaymentCardExpiry', () => {
  it('pads a month from 2 to 9 and waits after 1', () => {
    expect(typeAll(editPaymentCardExpiry, '5')).toBe('05|')
    expect(typeAll(editPaymentCardExpiry, '1')).toBe('1|')
    expect(typeAll(editPaymentCardExpiry, '529')).toBe('05/29|')
    expect(typeAll(editPaymentCardExpiry, '1229')).toBe('12/29|')
  })

  it('ends a month of one digit with a separator', () => {
    expect(typeAll(editPaymentCardExpiry, '1/29')).toBe('01/29|')
    expect(typeAll(editPaymentCardExpiry, '12/29')).toBe('12/29|')
    expect(typeAll(editPaymentCardExpiry, '0/')).toBe('0|')
  })

  it('refuses a month past 12 and month 00', () => {
    expect(run(editPaymentCardExpiry, '1|', 'insertText', '3')).toEqual({
      text: '1|',
      rejected: true,
    })
    expect(run(editPaymentCardExpiry, '0|', 'insertText', '0').rejected).toBe(true)
  })

  it('replaces the month in front of a year', () => {
    expect(typeAll(editPaymentCardExpiry, '11', '|12|/30')).toBe('11|/30')
    expect(typeAll(editPaymentCardExpiry, '5', '|12|/30')).toBe('05|/30')
  })

  it.each(['12/29', '12/2029', '1229', '12-29', '2029-12'])('takes a paste of %s', (data) => {
    expect(run(editPaymentCardExpiry, '|', 'insertFromPaste', data)).toEqual({
      text: '12/29|',
      rejected: false,
    })
  })

  it('refuses a paste that is no date', () => {
    expect(run(editPaymentCardExpiry, '12/2|', 'insertFromPaste', '1329')).toEqual({
      text: '12/2|',
      rejected: true,
    })
    expect(run(editPaymentCardExpiry, '|', 'insertFromPaste', '2029').rejected).toBe(true)
  })

  it('takes the year alone after the month', () => {
    expect(run(editPaymentCardExpiry, '12|', 'insertFromPaste', '29').text).toBe('12/29|')
  })

  it('edits a value that is too long without cutting it', () => {
    expect(run(editPaymentCardExpiry, '12/2945|', 'deleteContentBackward').text).toBe('12/294|')
    expect(run(editPaymentCardExpiry, '12/2945|', 'insertText', '1').rejected).toBe(true)
  })

  it('skips the slash with Backspace', () => {
    expect(run(editPaymentCardExpiry, '12/|29', 'deleteContentBackward').text).toBe('1|2/9')
  })
})

describe('getPaymentCardInputEdit', () => {
  /** `after` with `|` at the caret the browser left. */
  const edited = (previousText: string, after: string, inputType: string, typed = true) =>
    getPaymentCardInputEdit({
      previousText,
      text: after.replace('|', ''),
      caret: after.indexOf('|'),
      inputType,
      typed,
    })

  it('reads typed text as the difference', () => {
    expect(edited('4111', '41112|', 'insertText')).toEqual({
      selectionStart: 4,
      selectionEnd: 4,
      inputType: 'insertText',
      data: '2',
    })
    expect(edited('4111 1', '4111 |', 'deleteContentBackward')).toEqual({
      selectionStart: 5,
      selectionEnd: 6,
      inputType: 'deleteContentBackward',
      data: null,
    })
  })

  it('finds the edit among equal digits by the caret', () => {
    expect(edited('4111 11', '411|11 11', 'insertText')).toMatchObject({
      selectionStart: 2,
      selectionEnd: 2,
      data: '1',
    })
    expect(edited('4111 11', '4|11 11', 'deleteContentForward')).toMatchObject({
      selectionStart: 1,
      selectionEnd: 2,
    })
  })

  it('reads a deleted separator as the key beside it', () => {
    expect(edited('12/29', '12|29', 'deleteContentBackward')).toEqual({
      selectionStart: 3,
      selectionEnd: 3,
      inputType: 'deleteContentBackward',
      data: null,
    })
    expect(edited('4111 1111', '4111|1111', 'deleteContentForward')).toEqual({
      selectionStart: 5,
      selectionEnd: 5,
      inputType: 'deleteContentForward',
      data: null,
    })
  })

  it('reads any other text as a replacement of the whole', () => {
    expect(edited('1', '12/2029|', '', false)).toEqual({
      selectionStart: 0,
      selectionEnd: 1,
      inputType: 'insertFromPaste',
      data: '12/2029',
    })
  })
})

describe('the texts', () => {
  it('names a brand from the labels, else the table', () => {
    expect(getPaymentCardBrandLabel('visa')).toBe('Visa')
    expect(getPaymentCardBrandLabel('visa', undefined, { brands: { visa: 'Visa Card' } })).toBe(
      'Visa Card',
    )
    expect(getPaymentCardBrandLabel(null)).toBe('')
  })

  it('has a message for each error but incomplete, and none empty', () => {
    expect(getPaymentCardErrorMessage('expired')).toBe(DEFAULT_PAYMENT_CARD_LABELS.expired)
    expect(getPaymentCardErrorMessage('expired', { expired: 'Kaput' })).toBe('Kaput')
    expect(getPaymentCardErrorMessage('expired', { expired: '' })).toBe(
      DEFAULT_PAYMENT_CARD_LABELS.expired,
    )
    expect(getPaymentCardErrorMessage('incomplete')).toBe('')
    expect(getPaymentCardErrorMessage(null)).toBe('')
  })
})
