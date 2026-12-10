import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_PASSWORD_INPUT_LABELS,
  createPasswordInputChangeDetails,
  getPasswordInputLabels,
  getPasswordInputProps,
  getPasswordInputType,
  getPasswordToggleProps,
} from '../src/password-input'
import type { PasswordInputTogglePropsOptions } from '../src/password-input'
import { REASONS } from '../src/events'

function toggle(options: Partial<PasswordInputTogglePropsOptions> = {}) {
  const onVisibleChange = vi.fn()
  const props = getPasswordToggleProps({
    visible: false,
    disabled: false,
    controlsId: 'input-1',
    label: DEFAULT_PASSWORD_INPUT_LABELS.toggle,
    hideUntilHydrated: false,
    onVisibleChange,
    ...options,
  })
  return { props, onVisibleChange }
}

function click() {
  const currentTarget = { tagName: 'BUTTON' }
  return { event: { nativeEvent: new Event('click'), currentTarget }, currentTarget }
}

describe('REASONS', () => {
  it('has the three reasons of Password Input', () => {
    expect(REASONS.formSubmit).toBe('form-submit')
    expect(REASONS.formReset).toBe('form-reset')
    expect(REASONS.pageRestore).toBe('page-restore')
  })
})

describe('the Input defaults', () => {
  it('holds the decided defaults', () => {
    expect(getPasswordInputProps({ visible: false })).toEqual({
      type: 'password',
      autoComplete: 'current-password',
      autoCapitalize: 'off',
      spellCheck: false,
    })
  })
})

describe('getPasswordInputLabels', () => {
  it('defaults to English', () => {
    expect(getPasswordInputLabels(undefined)).toEqual({ toggle: 'Show password' })
  })

  it('applies an override and ignores an undefined one', () => {
    expect(getPasswordInputLabels({ toggle: 'Afficher' })).toEqual({ toggle: 'Afficher' })
    expect(getPasswordInputLabels({ toggle: undefined })).toEqual({ toggle: 'Show password' })
  })

  it('does not change the defaults', () => {
    getPasswordInputLabels({ toggle: 'Other' })
    expect(DEFAULT_PASSWORD_INPUT_LABELS.toggle).toBe('Show password')
  })
})

describe('getPasswordInputProps', () => {
  it('writes the type from the visibility', () => {
    expect(getPasswordInputType(false)).toBe('password')
    expect(getPasswordInputType(true)).toBe('text')
    expect(getPasswordInputProps({ visible: false }).type).toBe('password')
    expect(getPasswordInputProps({ visible: true }).type).toBe('text')
  })

  it('writes the attribute defaults', () => {
    expect(getPasswordInputProps({ visible: false })).toEqual({
      type: 'password',
      autoComplete: 'current-password',
      autoCapitalize: 'off',
      spellCheck: false,
    })
  })

  it("keeps the application's values", () => {
    expect(
      getPasswordInputProps({
        visible: false,
        autoComplete: 'new-password',
        autoCapitalize: 'sentences',
        spellCheck: true,
      }),
    ).toEqual({
      type: 'password',
      autoComplete: 'new-password',
      autoCapitalize: 'sentences',
      spellCheck: true,
    })
  })
})

describe('getPasswordToggleProps', () => {
  it('writes aria-pressed, aria-controls and the fixed name in both states', () => {
    for (const visible of [false, true]) {
      const { props } = toggle({ visible })
      expect(props['aria-pressed']).toBe(visible)
      expect(props['aria-controls']).toBe('input-1')
      expect(props['aria-label']).toBe('Show password')
    }
  })

  it('writes no name when the application names the Toggle', () => {
    expect(toggle({ label: undefined }).props['aria-label']).toBeUndefined()
  })

  it('writes no tabindex, aria-expanded or role', () => {
    const { props } = toggle()
    expect(props).not.toHaveProperty('tabIndex')
    expect(props).not.toHaveProperty('aria-expanded')
    expect(props).not.toHaveProperty('role')
  })

  it('hides the Toggle only while hydrating', () => {
    expect(toggle({ hideUntilHydrated: true }).props.style).toEqual({ visibility: 'hidden' })
    expect(toggle({ hideUntilHydrated: false }).props.style).toBeUndefined()
  })

  it('requests the other visibility with trigger-press and the Toggle as trigger', () => {
    const { props, onVisibleChange } = toggle({ visible: false })
    const { event, currentTarget } = click()
    props.onClick(event)
    expect(onVisibleChange).toHaveBeenCalledTimes(1)
    const [visible, details] = onVisibleChange.mock.calls[0]
    expect(visible).toBe(true)
    expect(details.reason).toBe('trigger-press')
    expect(details.event).toBe(event.nativeEvent)
    expect(details.trigger).toBe(currentTarget)

    const hidden = toggle({ visible: true })
    hidden.props.onClick(click().event)
    expect(hidden.onVisibleChange.mock.calls[0][0]).toBe(false)
  })

  it('does not request a change while disabled', () => {
    const { props, onVisibleChange } = toggle({ disabled: true })
    props.onClick(click().event)
    expect(onVisibleChange).not.toHaveBeenCalled()
  })
})

describe('createPasswordInputChangeDetails', () => {
  it('is cancelable and carries the reason, event and trigger', () => {
    const event = new Event('submit')
    const details = createPasswordInputChangeDetails('form-submit', event)
    expect(details.reason).toBe('form-submit')
    expect(details.event).toBe(event)
    expect(details.trigger).toBeUndefined()
    expect(details.isCanceled).toBe(false)
    details.cancel()
    expect(details.isCanceled).toBe(true)
  })
})
