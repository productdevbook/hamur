import { Component, signal } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Autocomplete } from '../src/autocomplete'
import { Field } from '../src/field'
import { TagGroup } from '../src/tag-group'
import { TagsInput } from '../src/tags-input'
import { flush, render, screen, waitFor } from './helpers'

describe('TagsInput smoke', () => {
  it('adds, removes and edits tags from a template', async () => {
    @Component({
      imports: [TagsInput, Field],
      template: `<div hamurFieldRoot name="topics">
        <label hamurFieldLabel>Topics</label>
        <div hamurTagsInputRoot [value]="tags()" (valueChange)="tags.set($event.value)" editable>
          <div hamurTagsInputList>
            @for (tag of tags(); track $index) {
              <div hamurTagsInputTag [value]="tag" [attr.data-testid]="'tag-' + tag">
                <div hamurTagsInputTagContent>
                  <span hamurTagsInputTagText></span>
                  <input hamurTagsInputTagEditInput [attr.data-testid]="'edit-' + tag" />
                  <button hamurTagsInputTagRemove>×</button>
                </div>
              </div>
            }
          </div>
          <input hamurTagsInputInput data-testid="input" />
          <button hamurTagsInputClear aria-label="Clear all"></button>
        </div>
      </div>`,
    })
    class Host {
      tags = signal(['react', 'vue'])
    }
    const { user, component } = await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    const grid = screen.getByRole('grid', { name: 'Topics' })
    expect(screen.getByTestId('tag-react')).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('textbox', { name: 'Topics' })).toBe(input)
    expect(input).toHaveAccessibleDescription('2 tags')
    expect(grid.parentElement!.nextElementSibling).toHaveAttribute('role', 'status')

    await user.type(input, 'svelte,')
    await flush()
    expect(component.tags()).toEqual(['react', 'vue', 'svelte'])
    expect(input.value).toBe('')
    expect(
      Array.from(document.querySelectorAll('input[type="hidden"][name="topics"]'), (element) =>
        element.getAttribute('value'),
      ),
    ).toEqual(['react', 'vue', 'svelte'])

    await user.click(screen.getByRole('button', { name: 'Remove vue' }))
    await flush()
    expect(component.tags()).toEqual(['react', 'svelte'])

    screen.getByTestId('tag-react').focus()
    await user.keyboard('{Enter}')
    await flush()
    const edit = screen.getByTestId('edit-react') as HTMLInputElement
    expect(edit).toHaveFocus()
    expect(edit.value).toBe('react')
    await user.keyboard('{Control>}a{/Control}preact{Enter}')
    await flush()
    expect(component.tags()).toEqual(['preact', 'svelte'])
    expect(screen.queryByTestId('edit-react')).toBe(null)

    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    await flush()
    expect(component.tags()).toEqual([])
    expect(screen.getByRole('group', { name: 'Topics' })).toBe(grid)
    expect(input).toHaveFocus()
  })
})

describe('TagsInput typed without a pause between keys', () => {
  it.each([
    { name: 'uncontrolled text', controlled: false },
    { name: 'controlled text', controlled: true },
  ])('adds one tag per delimiter with $name', async ({ controlled }) => {
    @Component({
      imports: [TagsInput],
      template: `@if (controlled) {
          <div
            hamurTagsInputRoot
            [value]="tags()"
            (valueChange)="tags.set($event.value)"
            [inputValue]="typed()"
            (inputValueChange)="typed.set($event.value)"
          >
            <div hamurTagsInputList aria-label="Topics"></div>
            <input hamurTagsInputInput data-testid="input" />
          </div>
        } @else {
          <div hamurTagsInputRoot [value]="tags()" (valueChange)="tags.set($event.value)">
            <div hamurTagsInputList aria-label="Topics"></div>
            <input hamurTagsInputInput data-testid="input" />
          </div>
        }`,
    })
    class Host {
      controlled = controlled
      tags = signal<string[]>([])
      typed = signal('')
    }
    const { component } = await render(Host)
    const field = screen.getByTestId('input') as HTMLInputElement
    field.focus()
    await userEvent.setup({ delay: null }).keyboard('a,b,c,d,')
    await flush()
    expect(component.tags()).toEqual(['a', 'b', 'c', 'd'])
    expect(field.value).toBe('')
  })
})

const SUGGESTIONS = ['angular', 'astro', 'solid']

// Upstream renders the Input as `Autocomplete.Input` (`render={<TagsInput.Input />}`); a directive
// cannot replace its host, so both directives sit on one `input`.
@Component({
  selector: 'tags-input-suggested',
  imports: [TagsInput, Autocomplete],
  template: `<div
    hamurTagsInputRoot
    [value]="tags()"
    (valueChange)="onTags($event)"
    [inputValue]="typed()"
    (inputValueChange)="typed.set($event.value)"
    [actionsRef]="actionsRef"
  >
    <div hamurTagsInputList aria-label="Topics">
      @for (tag of tags(); track $index) {
        <div hamurTagsInputTag [value]="tag" [attr.data-testid]="'tag-' + tag">
          <div hamurTagsInputTagContent><span hamurTagsInputTagText></span></div>
        </div>
      }
    </div>
    <ng-container
      hamurAutocompleteRoot
      [items]="suggestions"
      [value]="typed()"
      (valueChange)="onTyped($event)"
    >
      <input hamurAutocompleteInput hamurTagsInputInput data-testid="input" />
      <ng-template hamurAutocompletePortal>
        <div hamurAutocompletePositioner>
          <div hamurAutocompletePopup>
            <div hamurAutocompleteList data-testid="suggestions">
              <ng-template hamurAutocompleteCollection let-item>
                <div hamurAutocompleteItem [value]="item">{{ item }}</div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  </div>`,
})
class Suggested {
  static onValueChange = vi.fn()
  suggestions = SUGGESTIONS
  tags = signal(['react'])
  typed = signal('')
  actionsRef: { current: { add(text: string): boolean } | null } = { current: null }
  onTags(event: { value: string[]; details: unknown }) {
    Suggested.onValueChange(event.value, event.details)
    this.tags.set(event.value)
  }
  onTyped(event: { value: string; details: { reason: string } }) {
    if (event.details.reason === 'item-press') {
      this.actionsRef.current!.add(event.value)
      this.typed.set('')
    } else {
      this.typed.set(event.value)
    }
  }
}

const input = () => screen.getByTestId('input') as HTMLInputElement
const suggestedValues = () => Suggested.onValueChange.mock.calls.map((call) => call[0])

describe('TagsInput composed with Autocomplete', () => {
  it('Enter on a highlighted suggestion adds that suggestion once, not the typed text', async () => {
    Suggested.onValueChange = vi.fn()
    const { user } = await render(Suggested)
    await user.type(input(), 'a')
    await screen.findByTestId('suggestions')
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(input()).toHaveAttribute('aria-activedescendant'))
    await user.keyboard('{Enter}')
    await flush()
    expect(suggestedValues()).toEqual([['react', 'angular']])
    expect(Suggested.onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    expect(screen.getByTestId('tag-angular')).toBeInTheDocument()
    expect(input().value).toBe('')
  })

  it('a pressed suggestion is added', async () => {
    Suggested.onValueChange = vi.fn()
    const { user } = await render(Suggested)
    await user.type(input(), 's')
    await user.click(await screen.findByRole('option', { name: 'solid' }))
    await flush()
    expect(suggestedValues()).toEqual([['react', 'solid']])
  })

  it('Enter without a highlighted suggestion adds the typed text', async () => {
    Suggested.onValueChange = vi.fn()
    const { user } = await render(Suggested)
    await user.type(input(), 'vue')
    expect(input()).not.toHaveAttribute('aria-activedescendant')
    await user.keyboard('{Enter}')
    await flush()
    expect(suggestedValues()).toEqual([['react', 'vue']])
  })

  it.each([{ key: '{Backspace}' }, { key: '{ArrowLeft}' }])(
    '$key in the empty Input leaves an open popup alone',
    async ({ key }) => {
      const { user } = await render(Suggested)
      await user.click(input())
      await user.keyboard('{ArrowDown}')
      await screen.findByTestId('suggestions')
      expect(input()).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard(key)
      await flush()
      expect(input()).toHaveFocus()
      expect(screen.getByTestId('tag-react')).not.toHaveFocus()
    },
  )
})

describe('TagGroup smoke', () => {
  it('selects and removes tags from a template', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [TagGroup],
      template: `<div
        hamurTagGroupRoot
        aria-label="Filters"
        selectable
        multiple
        [onRemove]="onRemove"
        (valueChange)="onValueChange($event.value)"
      >
        @for (tag of tags(); track tag) {
          <div hamurTagGroupTag [value]="tag" [attr.data-testid]="'tag-' + tag">
            <div hamurTagGroupTagContent>
              <span hamurTagGroupTagText>{{ tag.toUpperCase() }}</span>
              <button hamurTagGroupTagRemove>×</button>
            </div>
          </div>
        }
        <div hamurTagGroupEmpty data-testid="empty">No filters</div>
      </div>`,
    })
    class Host {
      tags = signal(['open', 'bug'])
      onValueChange = onValueChange
      onRemove = (values: string[]) =>
        this.tags.update((tags) => tags.filter((tag) => !values.includes(tag)))
    }
    const { user, component } = await render(Host)
    const group = screen.getByRole('grid', { name: 'Filters' })
    expect(group).toHaveAttribute('aria-multiselectable', 'true')
    expect(screen.queryByTestId('empty')).toBe(null)
    expect(screen.getByRole('row', { name: 'OPEN' })).toHaveAttribute('tabindex', '0')

    await user.click(screen.getByTestId('tag-open'))
    await flush()
    expect(onValueChange).toHaveBeenLastCalledWith(['open'])
    expect(screen.getByTestId('tag-open')).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{Delete}')
    await flush()
    expect(component.tags()).toEqual(['bug'])
    await waitFor(() => expect(screen.getByTestId('tag-bug')).toHaveFocus())

    await user.click(screen.getByRole('button', { name: 'Remove BUG' }))
    await flush()
    expect(component.tags()).toEqual([])
    expect(screen.getByTestId('empty')).toBeInTheDocument()
    expect(group).toHaveAttribute('role', 'group')
  })
})
