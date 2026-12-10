import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { SearchField } from '../src/search-field'
import { fireEvent, flush, render, screen } from './helpers'

describe('SearchField smoke', () => {
  it('types, clears with the Clear and with Escape, and searches on Enter', async () => {
    const onValueChange = vi.fn()
    const onSearch = vi.fn()
    @Component({
      imports: [SearchField, Field],
      template: `<div hamurFieldRoot name="q">
        <label hamurFieldLabel>Search</label>
        <div
          hamurSearchFieldRoot
          data-testid="root"
          [onSearch]="onSearch"
          (valueChange)="onValueChange($event)"
        >
          <span hamurSearchFieldIcon data-testid="icon"></span>
          <input hamurSearchFieldInput data-testid="input" enterkeyhint="done" />
          <button hamurSearchFieldClear data-testid="clear" type="submit">x</button>
        </div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
      onSearch = onSearch
    }
    const { user } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement

    expect(input).toHaveAttribute('type', 'text')
    expect(input).toHaveAttribute('role', 'searchbox')
    expect(input).toHaveAttribute('inputmode', 'search')
    expect(input).toHaveAttribute('enterkeyhint', 'done')
    expect(input).toHaveAttribute('autocomplete', 'off')
    expect(input).not.toHaveAttribute('basesearchfieldinput')
    expect(screen.getAllByLabelText('Search')).toEqual([input])
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByTestId('clear')).toBe(null)

    await user.click(input)
    await user.keyboard('cats')
    expect(onValueChange).toHaveBeenCalledTimes(4)
    expect(onValueChange.mock.lastCall![0].value).toBe('cats')
    expect(screen.getByTestId('root')).toHaveAttribute('data-filled')
    const clear = screen.getByTestId('clear')
    expect(clear).toHaveAttribute('type', 'button')
    expect(clear).toHaveAttribute('tabindex', '-1')
    expect(clear).toHaveAttribute('aria-controls', input.id)
    expect(screen.getByRole('button', { name: 'Clear search' })).toBe(clear)

    await user.keyboard('{Enter}')
    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch.mock.calls[0][0]).toBe('cats')
    expect(onSearch.mock.calls[0][1].reason).toBe('keyboard')

    await user.click(clear)
    expect(onValueChange.mock.lastCall![0].details.reason).toBe('clear-press')
    expect(input.value).toBe('')
    expect(input).toHaveFocus()
    expect(screen.queryByTestId('clear')).toBe(null)

    await user.keyboard('dogs')
    const notPrevented = await fireEvent.keyDown(input, { key: 'Escape' })
    expect(notPrevented).toBe(false)
    expect(onValueChange.mock.lastCall![0].details.reason).toBe('escape-key')
    expect(input.value).toBe('')
  })

  it('follows a controlled value and read-only, takes type search, and leaves Enter alone', async () => {
    @Component({
      imports: [SearchField],
      template: `<div
        hamurSearchFieldRoot
        [value]="value()"
        [readOnly]="readOnly()"
        [loading]="true"
        (valueChange)="value.set($event.value)"
      >
        <input hamurSearchFieldInput data-testid="input" type="search" id="site-search" />
        <button hamurSearchFieldClear data-testid="clear" keepMounted aria-label="Reset"></button>
      </div>`,
    })
    class Host {
      value = signal('cats')
      readOnly = signal(false)
    }
    const { component, user } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    const clear = screen.getByTestId('clear')

    expect(input).toHaveAttribute('type', 'search')
    expect(input).not.toHaveAttribute('role')
    expect(input).toHaveAttribute('data-loading')
    expect(input.value).toBe('cats')
    expect(clear).toHaveAttribute('aria-controls', 'site-search')
    expect(screen.getByRole('button', { name: 'Reset' })).toBe(clear)
    expect(clear).toHaveAttribute('data-visible')

    await user.click(input)
    expect(await fireEvent.keyDown(input, { key: 'Enter' })).toBe(true)

    component.value.set('dogs')
    await flush()
    expect(input.value).toBe('dogs')

    component.readOnly.set(true)
    await flush()
    expect(input).toHaveAttribute('readonly')
    expect(clear).not.toHaveAttribute('data-visible')
    await user.click(clear)
    expect(input.value).toBe('dogs')
  })
})
