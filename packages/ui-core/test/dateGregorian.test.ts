import { describe, expect, it } from 'vitest'
import { formatFullDate, formatMonthName, formatMonthRange, getWeekdayName } from '../src/date'

const utc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day))

const mergeBase = (locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })

describe('gregorian labels', () => {
  it('names the Gregorian November in Persian script for fa-IR', () => {
    const name = formatMonthName('fa-IR', '2026-11')
    expect(name).toContain('نوامبر')
    expect(name).toContain('۲۰۲۶')
    expect(name).not.toContain('آبان')
    expect(name).not.toContain('۱۴۰۵')
  })

  it('names 7 November in the full date for fa-IR', () => {
    const text = formatFullDate('fa-IR', '2026-11-07')
    expect(text).toContain('نوامبر')
    expect(text).toContain('۷')
    expect(text).toContain('۲۰۲۶')
    expect(text).not.toContain('آبان')
  })

  it('shows the Gregorian year 2026 for th-TH, not the Buddhist 2569', () => {
    const name = formatMonthName('th-TH', '2026-11')
    expect(name).toContain('2026')
    expect(name).not.toContain('2569')
  })

  it('formats a Gregorian range of months for fa-IR', () => {
    const text = formatMonthRange('fa-IR', '2026-11', '2027-01')
    expect(text).toContain('نوامبر')
    expect(text).toContain('ژانویه')
    expect(text).toContain('۲۰۲۷')
    expect(text).not.toContain('آبان')
  })

  it('heads the Gregorian month for a tag with -u-ca-islamic', () => {
    expect(formatMonthName('en-US-u-ca-islamic', '2026-11')).toBe('November 2026')
  })

  it('gives the merge base strings for en-US, de-DE, ja-JP and ar-EG', () => {
    for (const locale of ['en-US', 'de-DE', 'ja-JP', 'ar-EG']) {
      const monthName = mergeBase(locale, { month: 'long', year: 'numeric' })
      expect(formatMonthName(locale, '2026-11')).toBe(monthName.format(utc(2026, 11, 1)))
      expect(formatMonthRange(locale, '2026-11', '2027-01')).toBe(
        monthName.formatRange(utc(2026, 11, 1), utc(2027, 1, 1)).replace(/[\u2009\u202f]/g, ' '),
      )
      expect(formatFullDate(locale, '2026-11-07')).toBe(
        mergeBase(locale, {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }).format(utc(2026, 11, 7)),
      )
      expect(getWeekdayName(locale, 6)).toBe(
        mergeBase(locale, { weekday: 'long' }).format(utc(2023, 1, 7)),
      )
    }
  })
})
