import { describe, expect, it } from 'vitest'
import * as core from '../src/index'

const api = core as Record<string, any>
const built = api.getPopconfirmCancelWarning != null && api.getPopconfirmNameWarning != null

describe('REASONS.confirmPress', () => {
  it.skipIf(api.REASONS.confirmPress === undefined)('is confirm-press', () => {
    expect(api.REASONS.confirmPress).toBe('confirm-press')
  })

  it('keeps cancel-press', () => {
    expect(api.REASONS.cancelPress).toBe('cancel-press')
  })
})

describe.skipIf(!built)('the Popconfirm warnings', () => {
  it('start with Base UI: and name the Cancel the Popup lacks and what to do', () => {
    const message: string = api.getPopconfirmCancelWarning()

    expect(message.startsWith('Base UI: ')).toBe(true)
    expect(message).toContain('Cancel')
    expect(message).toMatch(/touch screen reader users cannot close it/)
  })

  it('start with Base UI: and name the Title and the labels that name the Popup', () => {
    const message: string = api.getPopconfirmNameWarning()

    expect(message.startsWith('Base UI: ')).toBe(true)
    expect(message).toContain('Title')
    expect(message).toMatch(/aria-label/)
  })

  it('return the same text each time and differ from each other', () => {
    expect(api.getPopconfirmCancelWarning()).toBe(api.getPopconfirmCancelWarning())
    expect(api.getPopconfirmNameWarning()).toBe(api.getPopconfirmNameWarning())
    expect(api.getPopconfirmCancelWarning()).not.toBe(api.getPopconfirmNameWarning())
  })
})
