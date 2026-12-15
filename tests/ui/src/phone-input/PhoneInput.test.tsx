import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import {
  PhoneFixture,
  PhoneInput,
  byTestId,
  focus,
  hidden,
  input,
  metadata,
  paste,
  ported,
  pressDelete,
  reasons,
  typeKeys,
  values,
} from './fixtures'

describe.skipIf(!ported)('<PhoneInput />', () => {
  const { render } = createRenderer()

  describe('markup', () => {
    it('renders the Root as a group named by the Field label', async () => {
      await render(<PhoneFixture />)
      const root = byTestId('root')
      expect(root).toHaveAttribute('role', 'group')
      expect(root.getAttribute('aria-labelledby')).toBe(byTestId('label').id)
    })

    it('renders the Input as a tel input labelled by the Field label', async () => {
      await render(<PhoneFixture />)
      expect(input()).toHaveAttribute('type', 'tel')
      expect(input()).toHaveAttribute('autocomplete', 'tel')
      expect(input()).not.toHaveAttribute('name')
      expect(input()).toHaveAccessibleName('Phone')
    })

    it('renders the Trigger as a combobox that opens a dialog', async () => {
      await render(<PhoneFixture />)
      const trigger = byTestId('trigger')
      expect(trigger).toHaveAttribute('role', 'combobox')
      expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).toHaveAccessibleName('Country')
    })

    it('renders the number in a hidden input with the name, and the region in a second one', async () => {
      await render(
        <PhoneFixture rootProps={{ defaultValue: '+905321234567', countryName: 'country' }} />,
      )
      expect(hidden()).toHaveAttribute('name', 'phone')
      expect(hidden().value).toBe('+905321234567')
      const country = byTestId('root').querySelector('input[type="hidden"]') as HTMLInputElement
      expect(country.name).toBe('country')
      expect(country.value).toBe('TR')
    })

    it('shows the default value formatted, and the country in the Trigger', async () => {
      await render(<PhoneFixture rootProps={{ defaultValue: '+905321234567' }} />)
      expect(input().value).toBe('532 123 45 67')
      expect(byTestId('root')).toHaveAttribute('data-country', 'TR')
      expect(byTestId('root')).toHaveAttribute('data-possible')
      expect(byTestId('calling-code').textContent).toBe('+90')
      expect(byTestId('flag').textContent).toBe('🇹🇷')
      expect(byTestId('value').textContent).toBe('Türkiye')
    })

    it('shows the placeholder and data-empty with no value', async () => {
      await render(<PhoneFixture />)
      expect(byTestId('root')).toHaveAttribute('data-empty')
      expect(byTestId('root')).not.toHaveAttribute('data-country')
      expect(byTestId('value').textContent).toBe('Country')
      expect(byTestId('value')).toHaveAttribute('data-placeholder')
    })
  })

  describe('typing', () => {
    it('reports E.164 as the national number is typed', async () => {
      const onValueChange = vi.fn()
      await render(<PhoneFixture rootProps={{ defaultCountry: 'TR', onValueChange }} />)
      await focus(input())
      await typeKeys(input(), '5321234567')
      expect(input().value).toBe('532 123 45 67')
      expect(values(onValueChange).at(-1)).toBe('+905321234567')
      expect(reasons(onValueChange).at(-1)).toBe('input-change')
      expect(hidden().value).toBe('+905321234567')
    })

    it('writes the + itself with no country, and follows a typed calling code', async () => {
      const onCountryChange = vi.fn()
      await render(<PhoneFixture rootProps={{ onCountryChange }} />)
      await focus(input())
      await typeKeys(input(), '44')
      expect(input().value.startsWith('+44')).toBe(true)
      expect(onCountryChange).toHaveBeenCalledTimes(1)
      expect(values(onCountryChange)).toEqual(['GB'])
      expect(byTestId('root')).toHaveAttribute('data-country', 'GB')
    })

    it('hides the outside calling code while the Input text has its own', async () => {
      await render(<PhoneFixture outsideCode rootProps={{ defaultCountry: 'TR' }} />)
      expect(byTestId('outside-code')).not.toHaveAttribute('data-hidden')
      await focus(input())
      await typeKeys(input(), '+44')
      expect(byTestId('outside-code')).toHaveAttribute('data-hidden')
    })

    it('keeps the country when the digits are deleted', async () => {
      const onCountryChange = vi.fn()
      await render(<PhoneFixture rootProps={{ defaultValue: '+905', onCountryChange }} />)
      await focus(input())
      input().setSelectionRange(input().value.length, input().value.length)
      await pressDelete(input(), 'Backspace')
      expect(byTestId('root')).toHaveAttribute('data-country', 'TR')
      expect(onCountryChange).not.toHaveBeenCalled()
    })

    it('reads a pasted number as a whole', async () => {
      const onValueChange = vi.fn()
      await render(<PhoneFixture rootProps={{ defaultCountry: 'TR', onValueChange }} />)
      await focus(input())
      await paste(input(), '+1 (303) 555-1212')
      expect(values(onValueChange).at(-1)).toBe('+13035551212')
      expect(reasons(onValueChange).at(-1)).toBe('input-paste')
      expect(byTestId('root')).toHaveAttribute('data-country', 'US')
    })

    it('rejects text that is not a number', async () => {
      const onValueInvalid = vi.fn()
      await render(<PhoneFixture rootProps={{ defaultCountry: 'TR', onValueInvalid }} />)
      await focus(input())
      await paste(input(), 'call me')
      expect(input().value).toBe('')
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
    })
  })

  describe('validation', () => {
    it('matches the hidden pattern only at a possible length', async () => {
      await render(<PhoneFixture errors rootProps={{ defaultCountry: 'TR' }} />)
      await focus(input())
      await typeKeys(input(), '532')
      expect(hidden().validity.patternMismatch).toBe(true)
      expect(byTestId('root')).not.toHaveAttribute('data-possible')
      await typeKeys(input(), '1234567')
      expect(hidden().validity.patternMismatch).toBe(false)
      expect(byTestId('root')).toHaveAttribute('data-possible')
    })
  })

  describe('picker', () => {
    it('opens a dialog with the search inside and lists the regions', async () => {
      const { user } = await render(<PhoneFixture />)
      await user.click(byTestId('trigger'))
      await waitFor(() => {
        expect(byTestId('popup')).toHaveAttribute('role', 'dialog')
      })
      expect(byTestId('item-TR')).toHaveAttribute('role', 'option')
      expect(byTestId('item-TR').textContent).toContain('+90')
    })

    it('chooses a country, keeps the national digits and returns focus to the Trigger', async () => {
      const onCountryChange = vi.fn()
      const { user } = await render(
        <PhoneFixture rootProps={{ defaultValue: '+905321234567', onCountryChange }} />,
      )
      await user.click(byTestId('trigger'))
      await waitFor(() => {
        expect(byTestId('item-DE')).toBeVisible()
      })
      await user.click(byTestId('item-DE'))
      expect(values(onCountryChange)).toEqual(['DE'])
      expect(hidden().value).toBe('+495321234567')
      await waitFor(() => {
        expect(byTestId('trigger')).toHaveFocus()
      })
    })

    it('filters the regions by name', async () => {
      const { user } = await render(<PhoneFixture />)
      await user.click(byTestId('trigger'))
      await waitFor(() => {
        expect(byTestId('search')).toHaveFocus()
      })
      await user.keyboard('turk')
      await waitFor(() => {
        expect(screen.queryByTestId('item-DE')).toBe(null)
      })
      expect(byTestId('item-TR')).toBeVisible()
    })
  })

  describe('static helpers', () => {
    it('formats, parses and lists countries', () => {
      expect(PhoneInput.format('+905321234567', metadata)).toBe('+90 532 123 45 67')
      expect(PhoneInput.parse('0532 123 45 67', metadata, { country: 'TR' }).value).toBe(
        '+905321234567',
      )
      expect(PhoneInput.getCountries(metadata, 'en')[0].region).toBe('AG')
    })
  })
})
