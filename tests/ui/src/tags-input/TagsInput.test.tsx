import { composingKey } from '../neutral/composingKey'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { TagsInput } from '@base-ui/react/tags-input'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Form } from '@base-ui/react/form'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import * as React from 'react'
import { cancelledReset } from '../neutral/formReset'
import {
  TOPICS,
  Topics,
  announced,
  button,
  clear,
  content,
  count,
  dropOnto,
  edit,
  focus,
  input,
  inputText,
  keysInOneTask,
  list,
  pasteInto,
  queryClear,
  queryEdit,
  queryTag,
  queryText,
  remove,
  renderTags,
  root,
  settle,
  status,
  tag,
  tags,
  text,
  typeInOneTask,
  wait,
} from './fixtures'

/**
 * The behavior tests of Tags Input. Upstream has no tags input, so this file is the spec
 * (`docs/design/log/tags-input.md`: the 52 decisions, the API and the neutral suite plan, on top of
 * `tags-input-research.md`): it is written once in the neutral form and runs on every adapter and
 * on the React mirror.
 *
 * Tags are found by `data-testid` (`tag-<value>`, `remove-<value>`, `text-<value>`,
 * `edit-<value>`; a repeated value is `<value>#2`), so a broken accessible name fails its own test
 * only. The default field holds react, vue and svelte, named "Topics", with a TagRemove in every
 * tag, then the Input, then an After button; the app renders the tags from the value it is given.
 * Text reaches the Input the ways a browser delivers it: typed keys, a bare `input` event (a
 * virtual keyboard sends no usable keydown), composition events, a paste and a drop.
 */

const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
const details = (spy: { mock: { calls: any[][] } }, index = -1) => spy.mock.calls.at(index)![1]
const submitOnly = (event: Event) => event.preventDefault()
const entries = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

function Replaced(props: { field: string; onValueChange: (value: string[]) => void }) {
  return (
    <TagsInput.Root onValueChange={props.onValueChange}>
      <TagsInput.List aria-label="Topics" />
      <TagsInput.Input key={props.field} data-testid="input" aria-label="Topics" />
    </TagsInput.Root>
  )
}

/** The topics field in a form with a submit button. */
function InForm(props: { rootProps?: Record<string, any>; onSubmit?: (event: Event) => void }) {
  return (
    <form data-testid="form" onSubmit={props.onSubmit ?? submitOnly}>
      <Topics tags={[]} rootProps={props.rootProps} />
      <button type="submit">Submit</button>
    </form>
  )
}

const SUGGESTIONS = ['angular', 'astro', 'solid']

/** The field composed with Autocomplete: picking a suggestion adds it through `actionsRef`. */
function Suggested(props: { onValueChange?: (...args: any[]) => void }) {
  const actionsRef = React.useRef<any>(null)
  const [tagValues, setTagValues] = React.useState<string[]>(['react'])
  const [typed, setTyped] = React.useState('')
  return (
    <TagsInput.Root
      data-testid="root"
      value={tagValues}
      onValueChange={(next: string[], eventDetails: any) => {
        props.onValueChange?.(next, eventDetails)
        setTagValues(next)
      }}
      inputValue={typed}
      onInputValueChange={(next: string) => setTyped(next)}
      actionsRef={actionsRef}
    >
      <TagsInput.List data-testid="list" aria-label="Topics">
        {renderTags(tagValues)}
      </TagsInput.List>
      <Autocomplete.Root
        value={typed}
        onValueChange={(next: string, eventDetails: any) => {
          if (eventDetails.reason === 'item-press') {
            actionsRef.current.add(next)
            setTyped('')
          } else {
            setTyped(next)
          }
        }}
      >
        <Autocomplete.Input data-testid="input" render={<TagsInput.Input />} />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List data-testid="suggestions">
                {SUGGESTIONS.map((suggestion) => (
                  <Autocomplete.Item key={suggestion} value={suggestion}>
                    {suggestion}
                  </Autocomplete.Item>
                ))}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </TagsInput.Root>
  )
}

describe('<TagsInput />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and ARIA', () => {
    it('renders the List as a grid of rows, each with one gridcell as its only element child', async () => {
      await render(<Topics />)

      expect(list()).toHaveAttribute('role', 'grid')
      expect(screen.getByRole('grid', { name: 'Topics' })).toBe(list())
      expect(tags()).toEqual([...TOPICS])
      TOPICS.forEach((value) => {
        expect(tag(value)).toHaveAttribute('role', 'row')
        expect(tag(value).children).toHaveLength(1)
        expect(tag(value).firstElementChild).toBe(content(value))
        expect(content(value)).toHaveAttribute('role', 'gridcell')
      })
    })

    it('renders the List as a group with data-empty while there are no tags, and a grid with the first tag', async () => {
      const { user } = await render(<Topics tags={[]} />)

      expect(list()).toHaveAttribute('role', 'group')
      expect(list()).toHaveAttribute('data-empty')
      expect(root()).toHaveAttribute('data-empty')
      expect(screen.getByRole('group', { name: 'Topics' })).toBe(list())
      await user.type(input(), 'react{Enter}')
      expect(list()).toHaveAttribute('role', 'grid')
      expect(list()).not.toHaveAttribute('data-empty')
      expect(root()).not.toHaveAttribute('data-empty')
    })

    it('names a row by its TagText only', async () => {
      await render(<Topics />)

      expect(text('vue').id).not.toBe('')
      expect(tag('vue')).toHaveAttribute('aria-labelledby', text('vue').id)
      expect(screen.getByRole('row', { name: 'vue' })).toBe(tag('vue'))
    })

    it('renders the value in a TagText without children', async () => {
      await render(<Topics />)

      expect(text('svelte').textContent).toBe('svelte')
    })

    it('names a TagRemove "Remove {tag}" from its label and the TagText', async () => {
      await render(<Topics />)

      expect(remove('vue').tagName).toBe('BUTTON')
      expect(remove('vue')).toHaveAttribute('type', 'button')
      expect(remove('vue')).toHaveAttribute('aria-label', 'Remove')
      expect(remove('vue')).toHaveAttribute(
        'aria-labelledby',
        `${remove('vue').id} ${text('vue').id}`,
      )
      expect(screen.getByRole('button', { name: 'Remove vue' })).toBe(remove('vue'))
    })

    it('an aria-label on TagRemove replaces the label text', async () => {
      await render(
        <TagsInput.Root defaultValue={['vue']}>
          <TagsInput.List aria-label="Topics">
            <TagsInput.Tag value="vue">
              <TagsInput.TagContent>
                <TagsInput.TagText />
                <TagsInput.TagRemove aria-label="Delete" data-testid="remove-vue" />
              </TagsInput.TagContent>
            </TagsInput.Tag>
          </TagsInput.List>
          <TagsInput.Input />
        </TagsInput.Root>,
      )

      expect(screen.getByRole('button', { name: 'Delete vue' })).toBe(remove('vue'))
    })

    it('labels the List and the Input by the Field label', async () => {
      await render(<Topics options={{ field: true }} />)

      const label = screen.getByTestId('label')
      expect(list()).toHaveAttribute('aria-labelledby', label.id)
      expect(screen.getByRole('grid', { name: 'Topics' })).toBe(list())
      expect(screen.getByRole('textbox', { name: 'Topics' })).toBe(input())
    })

    it('describes the Input by the count first, then the Field description', async () => {
      await render(<Topics options={{ field: true, description: true }} />)

      const ids = input().getAttribute('aria-describedby')!.split(' ')
      expect(ids).toHaveLength(2)
      expect(document.getElementById(ids[0])!.textContent).toBe('3 tags')
      expect(ids[1]).toBe(screen.getByTestId('description').id)
      expect(input()).toHaveAccessibleDescription('3 tags Press Enter to add a topic')
    })

    it.each([
      { name: 'several tags', tags: ['react', 'vue'], expected: '2 tags' },
      { name: 'one tag', tags: ['react'], expected: '1 tag' },
      { name: 'no tags', tags: [], expected: 'No tags' },
    ])('the count text says $expected for $name', async ({ tags: initial, expected }) => {
      await render(<Topics tags={initial} />)

      expect(count().textContent).toBe(expected)
      expect(count()).toBe(input().nextElementSibling)
      expect(input()).toHaveAccessibleDescription(expected)
    })

    it('updates the count text after a change', async () => {
      const { user } = await render(<Topics tags={['react']} />)

      expect(count().textContent).toBe('1 tag')
      await user.type(input(), 'vue{Enter}')
      expect(count().textContent).toBe('2 tags')
    })

    it('renders the Input as a text field with autocomplete="off" and no native required', async () => {
      await render(<Topics rootProps={{ required: true }} />)

      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'text')
      expect(input()).toHaveAttribute('autocomplete', 'off')
      expect(input()).toHaveAttribute('aria-required', 'true')
      expect(input()).not.toHaveAttribute('required')
      expect(input()).not.toHaveAttribute('enterkeyhint')
    })

    it('keeps an autocomplete given to the Input', async () => {
      await render(<Topics options={{ inputProps: { autoComplete: 'email' } }} />)

      expect(input()).toHaveAttribute('autocomplete', 'email')
    })

    it('never sets aria-posinset, aria-setsize, aria-roledescription or aria-selected', async () => {
      await render(<Topics />)

      expect(
        root().querySelectorAll(
          '[aria-posinset], [aria-setsize], [aria-roledescription], [aria-selected]',
        ),
      ).toHaveLength(0)
    })

    it('makes the first tag the only tab stop, and sets no tabindex on the List', async () => {
      await render(<Topics />)

      expect(tag('react')).toHaveAttribute('tabindex', '0')
      expect(tag('vue')).toHaveAttribute('tabindex', '-1')
      expect(tag('svelte')).toHaveAttribute('tabindex', '-1')
      expect(list()).not.toHaveAttribute('tabindex')
    })

    it("renders the status region as the Root's next sibling", async () => {
      await render(<Topics />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(status().textContent).toBe('')
    })

    it('sets aria-disabled on a disabled tag, which stays focusable by arrow keys while Tab lands on the first enabled tag', async () => {
      const { user } = await render(
        <Topics options={{ tagProps: { react: { disabled: true } } }} />,
      )

      expect(tag('react')).toHaveAttribute('aria-disabled', 'true')
      expect(tag('vue')).not.toHaveAttribute('aria-disabled')
      await user.tab()
      expect(tag('vue')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(tag('react')).toHaveFocus()
    })

    it.each([
      { name: 'a disabled tag', options: { tagProps: { vue: { disabled: true } } }, rootProps: {} },
      { name: 'a locked tag', options: { tagProps: { vue: { removable: false } } }, rootProps: {} },
      { name: 'a disabled root', options: {}, rootProps: { disabled: true } },
      { name: 'a read-only root', options: {}, rootProps: { readOnly: true } },
    ])('sets aria-disabled on the TagRemove of $name', async ({ options, rootProps }) => {
      await render(<Topics options={options} rootProps={rootProps} />)

      expect(remove('vue')).toHaveAttribute('aria-disabled', 'true')
      expect(remove('vue')).toHaveAttribute('data-disabled')
    })

    it('sets no aria-disabled on the TagRemove of an enabled, removable tag', async () => {
      await render(<Topics />)

      expect(remove('vue')).not.toHaveAttribute('aria-disabled')
      expect(remove('vue')).not.toHaveAttribute('data-disabled')
    })
  })

  describe('data attributes', () => {
    it('sets data-highlighted on the tag, its content and text while focus is on the tag or inside it', async () => {
      const { user } = await render(<Topics />)

      expect(tag('react')).not.toHaveAttribute('data-highlighted')
      await user.tab()
      expect(tag('react')).toHaveFocus()
      ;[tag('react'), content('react'), text('react')].forEach((element) => {
        expect(element).toHaveAttribute('data-highlighted')
      })
      await user.tab()
      expect(remove('react')).toHaveFocus()
      expect(tag('react')).toHaveAttribute('data-highlighted')
      await user.tab()
      expect(input()).toHaveFocus()
      expect(tag('react')).not.toHaveAttribute('data-highlighted')
    })

    it('sets data-disabled on a disabled tag, its content and text', async () => {
      await render(<Topics options={{ tagProps: { vue: { disabled: true } } }} />)

      ;[tag('vue'), content('vue'), text('vue')].forEach((element) => {
        expect(element).toHaveAttribute('data-disabled')
      })
      expect(tag('react')).not.toHaveAttribute('data-disabled')
    })

    it('sets data-removable on a removable tag, its content and text, and not with removable={false}', async () => {
      await render(<Topics options={{ tagProps: { vue: { removable: false } } }} />)

      ;[tag('react'), content('react'), text('react')].forEach((element) => {
        expect(element).toHaveAttribute('data-removable')
      })
      ;[tag('vue'), content('vue'), text('vue')].forEach((element) => {
        expect(element).not.toHaveAttribute('data-removable')
      })
    })

    it.each([
      { name: 'disabled', rootProps: { disabled: true }, attribute: 'data-disabled' },
      { name: 'readOnly', rootProps: { readOnly: true }, attribute: 'data-readonly' },
      { name: 'required', rootProps: { required: true }, attribute: 'data-required' },
    ])('sets $attribute on Root, List and Input when $name', async ({ rootProps, attribute }) => {
      const { setProps } = await render(<Topics rootProps={rootProps} />)

      ;[root(), list(), input()].forEach((element) => {
        expect(element).toHaveAttribute(attribute)
      })
      await setProps({ rootProps: {} })
      ;[root(), list(), input()].forEach((element) => {
        expect(element).not.toHaveAttribute(attribute)
      })
    })

    it('sets data-full on Root, List and Input once the value has max tags', async () => {
      const { user } = await render(<Topics tags={['react']} rootProps={{ max: 2 }} />)

      expect(root()).not.toHaveAttribute('data-full')
      await user.type(input(), 'vue{Enter}')
      ;[root(), list(), input()].forEach((element) => {
        expect(element).toHaveAttribute('data-full')
      })
    })

    it('sets data-filled on Root, List and Input while a tag exists', async () => {
      const { user } = await render(<Topics tags={['react']} />)

      ;[root(), list(), input()].forEach((element) => {
        expect(element).toHaveAttribute('data-filled')
      })
      await user.click(remove('react'))
      expect(tags()).toEqual([])
      ;[root(), list(), input()].forEach((element) => {
        expect(element).not.toHaveAttribute('data-filled')
      })
    })

    it('sets data-focused on Root, List and Input while focus is inside the Root', async () => {
      const { user } = await render(<Topics />)

      expect(root()).not.toHaveAttribute('data-focused')
      await user.tab()
      expect(tag('react')).toHaveFocus()
      ;[root(), list(), input()].forEach((element) => {
        expect(element).toHaveAttribute('data-focused')
      })
      await user.click(button('After'))
      expect(root()).not.toHaveAttribute('data-focused')
    })
  })

  describe('adding', () => {
    it('Enter adds the text, empties the Input and does not submit the form', async () => {
      const onSubmit = vi.fn(submitOnly)
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ onValueChange }} onSubmit={onSubmit} />)

      await user.type(input(), 'react')
      expect(input().value).toBe('react')
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual([['react']])
      expect(details(onValueChange).reason).toBe('keyboard')
      expect(tags()).toEqual(['react'])
      expect(input().value).toBe('')
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('Enter prevents the default action only when it adds', async () => {
      const { user } = await render(<Topics tags={[]} />)

      await user.type(input(), 'react')
      expect(await fireEvent.keyDown(input(), { key: 'Enter' })).toBe(false)
      expect(tags()).toEqual(['react'])
      expect(await fireEvent.keyDown(input(), { key: 'Enter' })).toBe(true)
      expect(tags()).toEqual(['react'])
    })

    it('Enter in an empty Input submits the form', async () => {
      const onSubmit = vi.fn(submitOnly)
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ onValueChange }} onSubmit={onSubmit} />)

      await user.click(input())
      await user.keyboard('{Enter}')
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('a typed comma adds the text before it and keeps the rest in the Input', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await user.type(input(), 'react')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.type(input(), ',vu')
      expect(values(onValueChange)).toEqual([['react']])
      expect(details(onValueChange).reason).toBe('input-change')
      expect(input().value).toBe('vu')
    })

    it('adds from the text of an input event alone, without a keydown', async () => {
      const onValueChange = vi.fn()
      await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await focus(input())
      await inputText(input(), 'react')
      expect(onValueChange).not.toHaveBeenCalled()
      await inputText(input(), 'react,vu')
      expect(values(onValueChange)).toEqual([['react']])
      expect(details(onValueChange).reason).toBe('input-change')
      expect(input().value).toBe('vu')
    })

    it.each([
      { name: 'uncontrolled text', controlledText: false },
      { name: 'a controlled inputValue', controlledText: true },
    ])(
      'typing a,b,c,d, with no pause between keys adds every tag with $name',
      async ({ controlledText }) => {
        const onValueChange = vi.fn()
        await render(
          <Topics tags={[]} controlledText={controlledText} rootProps={{ onValueChange }} />,
        )

        await focus(input())
        await typeInOneTask('a,b,c,d,')
        await settle()
        expect(values(onValueChange).at(-1)).toEqual(['a', 'b', 'c', 'd'])
        expect(input().value).toBe('')
      },
    )

    it('adds every complete segment of one input event in one change', async () => {
      const onValueChange = vi.fn()
      await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await focus(input())
      await inputText(input(), 'react,vue,sv')
      expect(values(onValueChange)).toEqual([['react', 'vue']])
      expect(input().value).toBe('sv')
    })

    it.each([
      { name: 'a semicolon', delimiters: [';'], typed: 'react;vu', rest: 'vu' },
      { name: 'a space', delimiters: [' '], typed: 'react vu', rest: 'vu' },
      { name: 'a two-character delimiter', delimiters: ['::'], typed: 'react::vu', rest: 'vu' },
    ])('adds at $name from delimiters', async ({ delimiters, typed, rest }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ delimiters, onValueChange }} />)

      await user.type(input(), typed)
      expect(values(onValueChange)).toEqual([['react']])
      expect(input().value).toBe(rest)
    })

    it('a comma is text when it is not one of the delimiters', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics tags={[]} rootProps={{ delimiters: [';'], onValueChange }} />,
      )

      await user.type(input(), 'react,vue')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('react,vue')
    })

    it('a two-character delimiter does not split on its first character', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics tags={[]} rootProps={{ delimiters: ['::'], onValueChange }} />,
      )

      await user.type(input(), 'react:')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.type(input(), ':')
      expect(values(onValueChange)).toEqual([['react']])
    })

    it('delimiters={[]} leaves only Enter', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics tags={[]} rootProps={{ delimiters: [], onValueChange }} />,
      )

      await user.type(input(), 'react,vue')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual([['react,vue']])
    })

    it('a paste with commas and line breaks adds every segment in one change', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await user.click(input())
      await user.paste('react, vue\nsvelte\r\nsolid')
      expect(values(onValueChange)).toEqual([['react', 'vue', 'svelte', 'solid']])
      expect(details(onValueChange).reason).toBe('input-paste')
      expect(details(onValueChange).added).toEqual(['react', 'vue', 'svelte', 'solid'])
      expect(input().value).toBe('')
    })

    it('a paste ending without a delimiter adds its last segment too', async () => {
      const onValueChange = vi.fn()
      await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await focus(input())
      expect(await pasteInto(input(), 'react,vue')).toBe(false)
      expect(values(onValueChange)).toEqual([['react', 'vue']])
      expect(input().value).toBe('')
    })

    it('a paste splits at line breaks with delimiters={[]}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics tags={[]} rootProps={{ delimiters: [], onValueChange }} />,
      )

      await user.click(input())
      await user.paste('react\nvue')
      expect(values(onValueChange)).toEqual([['react', 'vue']])
    })

    it('a paste with no delimiter and no line break stays text', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await user.click(input())
      await user.paste('react')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('react')
    })

    it('a drop with delimiters adds every segment in one change, reason drop', async () => {
      const onValueChange = vi.fn()
      await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      expect(await dropOnto(input(), 'react,vue\nsvelte')).toBe(false)
      expect(values(onValueChange)).toEqual([['react', 'vue', 'svelte']])
      expect(details(onValueChange).reason).toBe('drop')
      expect(input().value).toBe('')
    })

    it('adds nothing while composing and once after compositionend', async () => {
      const onValueChange = vi.fn()
      await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await focus(input())
      await fireEvent.compositionStart(input(), { data: '' })
      await inputText(input(), 'にほん,', { isComposing: true })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('にほん,')
      await fireEvent.compositionEnd(input(), { data: 'にほん,' })
      expect(values(onValueChange)).toEqual([['にほん']])
      expect(input().value).toBe('')
    })

    it('adds the text typed in an Input that replaced the composing one', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Replaced field="one" onValueChange={onValueChange} />)
      const replaced = input()
      await focus(replaced)
      await fireEvent.compositionStart(replaced, { data: '' })
      await setProps({ field: 'two' })
      expect(input()).not.toBe(replaced)

      await inputText(input(), 'react,')
      expect(values(onValueChange)).toEqual([['react']])
    })

    it.each([
      { name: 'isComposing', init: { key: 'Enter', isComposing: true } },
      { name: 'keyCode 229', init: { key: 'Enter', keyCode: 229 } },
    ])('Enter with $name does not add', async ({ init }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await user.type(input(), 'react')
      expect(composingKey(input(), 'Enter')).toBe(true)
      expect(await fireEvent.keyDown(input(), init)).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('react')
    })

    it('adds the text when focus leaves the Root, reason input-blur', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await user.type(input(), 'react')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.tab()
      expect(button('After')).toHaveFocus()
      expect(values(onValueChange)).toEqual([['react']])
      expect(details(onValueChange).reason).toBe('input-blur')
      expect(input().value).toBe('')
    })

    it('addOnBlur={false} keeps the text when focus leaves', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics tags={[]} rootProps={{ addOnBlur: false, onValueChange }} />,
      )

      await user.type(input(), 'react')
      await user.tab()
      expect(button('After')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('react')
    })

    it('does not add when focus moves to a tag', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await user.type(input(), 'solid')
      await user.tab({ shift: true })
      expect(tag('react')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('solid')
    })

    it('does not add when focus moves to Clear inside the Root', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics options={{ clear: true }} rootProps={{ onValueChange }} />,
      )

      await user.type(input(), 'solid')
      await user.tab()
      expect(clear()).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('solid')
    })

    it('actionsRef.add runs the text through the rules as a list and returns whether it added', async () => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(<Topics tags={['react']} rootProps={{ onValueChange, actionsRef }} />)

      let result: boolean | undefined
      await act(async () => {
        result = actionsRef.current.add('vue, svelte')
      })
      expect(result).toBe(true)
      expect(values(onValueChange)).toEqual([['react', 'vue', 'svelte']])
      expect(details(onValueChange).reason).toBe('imperative-action')
      await act(async () => {
        result = actionsRef.current.add('react')
      })
      expect(result).toBe(false)
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('rules', () => {
    it('trims each segment', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ onValueChange }} />)

      await user.type(input(), '  react  {Enter}')
      expect(values(onValueChange)).toEqual([['react']])
    })

    it('drops empty segments without refusing them', async () => {
      const onValueChange = vi.fn()
      const onTagReject = vi.fn()
      await render(<Topics tags={[]} rootProps={{ onValueChange, onTagReject }} />)

      await focus(input())
      await pasteInto(input(), 'react,, ,\n,vue')
      expect(values(onValueChange)).toEqual([['react', 'vue']])
      expect(onTagReject).not.toHaveBeenCalled()
    })

    it('Enter on blank text adds nothing and refuses nothing', async () => {
      const onValueChange = vi.fn()
      const onTagReject = vi.fn()
      const { user } = await render(<Topics tags={[]} rootProps={{ onValueChange, onTagReject }} />)

      await user.type(input(), '   {Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onTagReject).not.toHaveBeenCalled()
    })

    it('refuses a duplicate: keeps its text, sets data-rejected and aria-invalid until the text changes', async () => {
      const onValueChange = vi.fn()
      const onTagReject = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange, onTagReject }} />)

      expect(input()).not.toHaveAttribute('aria-invalid')
      expect(input()).not.toHaveAttribute('data-rejected')
      await user.type(input(), 'vue{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
      expect(input().value).toBe('vue')
      expect(input()).toHaveAttribute('data-rejected', 'duplicate')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
      await user.type(input(), 's')
      expect(input()).not.toHaveAttribute('data-rejected')
      expect(input()).not.toHaveAttribute('aria-invalid')
    })

    it('a refused entry does not make the Field invalid', async () => {
      const { user } = await render(<Topics options={{ field: true }} />)

      await user.type(input(), 'vue{Enter}')
      expect(input()).toHaveAttribute('data-rejected', 'duplicate')
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
    })

    it('refuses a duplicate of an earlier segment in the same gesture', async () => {
      const onValueChange = vi.fn()
      const onTagReject = vi.fn()
      await render(<Topics tags={[]} rootProps={{ onValueChange, onTagReject }} />)

      await focus(input())
      await pasteInto(input(), 'react, react')
      expect(values(onValueChange)).toEqual([['react']])
      expect(onTagReject).toHaveBeenCalledTimes(1)
      expect(onTagReject.mock.calls[0][0]).toEqual([
        { text: 'react', errors: ['duplicate'], message: undefined },
      ])
    })

    it('compares duplicates after trimming', async () => {
      const onTagReject = vi.fn()
      const { user } = await render(<Topics rootProps={{ onTagReject }} />)

      await user.type(input(), ' vue {Enter}')
      expect(onTagReject).toHaveBeenCalledTimes(1)
      expect(onTagReject.mock.calls[0][0][0].errors).toEqual(['duplicate'])
      expect(input().value).toBe(' vue ')
    })

    it('refuses a repeat of an earlier refused segment as a duplicate too', async () => {
      const onTagReject = vi.fn()
      await render(
        <Topics
          tags={[]}
          rootProps={{ onTagReject, validateTag: (value: string) => value !== 'x' }}
        />,
      )

      await focus(input())
      await pasteInto(input(), 'x, x')
      expect(onTagReject.mock.calls[0][0]).toEqual([
        { text: 'x', errors: ['invalid'], message: undefined },
        { text: 'x', errors: ['invalid', 'duplicate'], message: undefined },
      ])
    })

    it('allowDuplicates adds a tag equal to one already there', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ allowDuplicates: true, onValueChange }} />)

      await user.type(input(), 'vue{Enter}')
      expect(values(onValueChange)).toEqual([['react', 'vue', 'svelte', 'vue']])
      expect(input()).not.toHaveAttribute('data-rejected')
    })

    it('validateTag receives the trimmed text and the value', async () => {
      const validateTag = vi.fn(() => true)
      const { user } = await render(<Topics tags={['react']} rootProps={{ validateTag }} />)

      await user.type(input(), ' vue {Enter}')
      expect(validateTag).toHaveBeenCalledTimes(1)
      expect(validateTag.mock.calls[0]).toEqual(['vue', ['react']])
      expect(tags()).toEqual(['react', 'vue'])
    })

    it('validateTag returning false refuses the entry as invalid', async () => {
      const onValueChange = vi.fn()
      const onTagReject = vi.fn()
      const { user } = await render(
        <Topics
          tags={[]}
          rootProps={{
            validateTag: (value: string) => value.length > 2,
            onValueChange,
            onTagReject,
          }}
        />,
      )

      await user.type(input(), 'vu{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onTagReject.mock.calls[0][0]).toEqual([
        { text: 'vu', errors: ['invalid'], message: undefined },
      ])
      expect(input()).toHaveAttribute('data-rejected', 'invalid')
      expect(input().value).toBe('vu')
    })

    it('validateTag returning a string refuses the entry with that message', async () => {
      const onTagReject = vi.fn()
      const { user } = await render(
        <Topics
          tags={[]}
          rootProps={{
            validateTag: (value: string) => (value.includes('@') ? true : 'Type an email address'),
            onTagReject,
          }}
        />,
      )

      await user.type(input(), 'ada{Enter}')
      expect(onTagReject.mock.calls[0][0]).toEqual([
        { text: 'ada', errors: ['invalid'], message: 'Type an email address' },
      ])
      await waitFor(() => {
        expect(announced()).toBe('Type an email address')
      })
    })

    it('max refuses the rest of a paste as too-many-tags and puts it back in the Input', async () => {
      const onValueChange = vi.fn()
      const onTagReject = vi.fn()
      await render(<Topics tags={['react']} rootProps={{ max: 2, onValueChange, onTagReject }} />)

      await focus(input())
      await pasteInto(input(), 'vue, svelte, solid')
      expect(values(onValueChange)).toEqual([['react', 'vue']])
      expect(onTagReject).toHaveBeenCalledTimes(1)
      expect(onTagReject.mock.calls[0][0]).toEqual([
        { text: 'svelte', errors: ['too-many-tags'], message: undefined },
        { text: 'solid', errors: ['too-many-tags'], message: undefined },
      ])
      expect(input().value).toBe('svelte, solid')
      expect(input()).toHaveAttribute('data-rejected', 'too-many-tags')
    })

    it('onTagReject receives every rejection of a gesture in one call', async () => {
      const onTagReject = vi.fn()
      await render(
        <Topics rootProps={{ onTagReject, validateTag: (value: string) => value !== 'x' }} />,
      )

      await focus(input())
      await pasteInto(input(), 'vue, x, solid, react')
      expect(onTagReject).toHaveBeenCalledTimes(1)
      expect(onTagReject.mock.calls[0][0]).toEqual([
        { text: 'vue', errors: ['duplicate'], message: undefined },
        { text: 'x', errors: ['invalid'], message: undefined },
        { text: 'react', errors: ['duplicate'], message: undefined },
      ])
    })

    it('a gesture with accepted and refused segments adds the accepted ones and leaves only the refused text', async () => {
      const onValueChange = vi.fn()
      await render(<Topics rootProps={{ onValueChange }} />)

      await focus(input())
      await pasteInto(input(), 'solid, vue, angular')
      expect(values(onValueChange)).toEqual([['react', 'vue', 'svelte', 'solid', 'angular']])
      expect(details(onValueChange).added).toEqual(['solid', 'angular'])
      expect(input().value).toBe('vue')
      expect(input()).toHaveAttribute('data-rejected', 'duplicate')
    })

    it('joins refused segments with the first delimiter and a space', async () => {
      await render(<Topics rootProps={{ delimiters: [';', ','] }} />)

      await focus(input())
      await pasteInto(input(), 'vue;react')
      expect(input().value).toBe('vue; react')
    })
  })

  describe('removal', () => {
    it.each([{ key: 'Delete' }, { key: 'Backspace' }])(
      '$key on a tag removes it, reason keyboard, and focuses the next tag',
      async ({ key }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Topics rootProps={{ onValueChange }} />)

        await user.tab()
        await user.keyboard('{ArrowRight}')
        expect(tag('vue')).toHaveFocus()
        await user.keyboard(`{${key}}`)
        expect(values(onValueChange)).toEqual([['react', 'svelte']])
        expect(details(onValueChange).reason).toBe('keyboard')
        expect(details(onValueChange).removed).toEqual(['vue'])
        expect(details(onValueChange).added).toEqual([])
        expect(queryTag('vue')).toBe(null)
        expect(tag('svelte')).toHaveFocus()
      },
    )

    it('focuses the previous tag after removing the last one', async () => {
      const { user } = await render(<Topics />)

      await focus(tag('svelte'))
      await user.keyboard('{Delete}')
      expect(tags()).toEqual(['react', 'vue'])
      expect(tag('vue')).toHaveFocus()
    })

    it('does not take focus back when it left the Root before the removal rendered', async () => {
      await render(<Topics />)

      await focus(tag('vue'))
      await act(async () => {
        tag('vue').dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
        )
        button('After').focus()
      })
      await settle()
      expect(tags()).toEqual(['react', 'svelte'])
      expect(button('After')).toHaveFocus()
    })

    it('focuses the Input after removing the only tag', async () => {
      const { user } = await render(<Topics tags={['react']} />)

      await user.tab()
      expect(tag('react')).toHaveFocus()
      await user.keyboard('{Delete}')
      expect(tags()).toEqual([])
      expect(input()).toHaveFocus()
    })

    it('a repeated (held) removal key does not remove', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await user.tab()
      expect(tag('react')).toHaveFocus()
      await fireEvent.keyDown(tag('react'), { key: 'Backspace', repeat: true })
      await fireEvent.keyDown(tag('react'), { key: 'Delete', repeat: true })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })

    it('ignores a second removal key arriving in the same task', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(tag('vue')).toHaveFocus()
      await keysInOneTask('Backspace', 'Backspace')
      expect(values(onValueChange)).toEqual([['react', 'svelte']])
      expect(tags()).toEqual(['react', 'svelte'])
    })

    it('a second removal key in a later task removes again', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      await keysInOneTask('Backspace')
      await keysInOneTask('Backspace')
      expect(values(onValueChange)).toEqual([['react', 'svelte'], ['react']])
    })

    it('a TagRemove click removes its tag, reason chip-remove-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await user.click(remove('vue'))
      expect(values(onValueChange)).toEqual([['react', 'svelte']])
      expect(details(onValueChange).reason).toBe('chip-remove-press')
      expect(details(onValueChange).removed).toEqual(['vue'])
      expect(tags()).toEqual(['react', 'svelte'])
    })

    it('a mousedown on TagRemove is prevented and does not move focus', async () => {
      const { user } = await render(<Topics />)

      await user.click(input())
      expect(input()).toHaveFocus()
      expect(await fireEvent.mouseDown(remove('vue'))).toBe(false)
      expect(input()).toHaveFocus()
    })

    it('a TagRemove click with focus in the Input keeps focus in the Input', async () => {
      const { user } = await render(<Topics />)

      await user.click(input())
      await user.click(remove('vue'))
      expect(tags()).toEqual(['react', 'svelte'])
      expect(input()).toHaveFocus()
    })

    it('a TagRemove click with focus on another tag moves focus as a removal does', async () => {
      const { user } = await render(<Topics />)

      await user.tab()
      expect(tag('react')).toHaveFocus()
      await user.click(remove('vue'))
      expect(tags()).toEqual(['react', 'svelte'])
      expect(tag('svelte')).toHaveFocus()
    })

    it.each([{ key: '{Enter}' }, { key: ' ' }])(
      'a TagRemove pressed with $key while focused moves focus to the Input',
      async ({ key }) => {
        const { user } = await render(<Topics />)

        await user.tab()
        await user.tab()
        expect(remove('react')).toHaveFocus()
        await user.keyboard(key)
        expect(tags()).toEqual(['vue', 'svelte'])
        expect(input()).toHaveFocus()
      },
    )

    it('a TagRemove click with focus outside the Root leaves focus where it was', async () => {
      const { user } = await render(<Topics />)

      await user.click(button('After'))
      await user.click(remove('vue'))
      expect(tags()).toEqual(['react', 'svelte'])
      expect(button('After')).toHaveFocus()
    })

    it.each([
      { name: 'disabled', props: { disabled: true } },
      { name: 'removable={false}', props: { removable: false } },
    ])('a $name tag is never removed by a key or its TagRemove', async ({ props }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics options={{ tagProps: { vue: props } }} rootProps={{ onValueChange }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Delete}')
      await wait(20)
      await user.keyboard('{Backspace}')
      await user.click(remove('vue'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })

    it('removes the tag at its registered position when values repeat', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics
          tags={['react', 'vue', 'react']}
          rootProps={{ allowDuplicates: true, onValueChange }}
        />,
      )

      await user.click(remove('react#2'))
      expect(values(onValueChange)).toEqual([['react', 'vue']])
      await focus(tag('react'))
      await user.keyboard('{Delete}')
      expect(values(onValueChange)[1]).toEqual(['vue'])
    })

    it('removes nothing while the Root is disabled or read-only', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Topics rootProps={{ readOnly: true, onValueChange }} />,
      )

      await user.tab()
      expect(tag('react')).toHaveFocus()
      await user.keyboard('{Delete}')
      await user.click(remove('vue'))
      expect(onValueChange).not.toHaveBeenCalled()
      await setProps({ rootProps: { disabled: true, onValueChange } })
      await user.click(remove('vue'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })
  })

  describe('between the Input and the tags', () => {
    it('Left with the caret at 0 and no selection focuses the last tag', async () => {
      const { user } = await render(<Topics />)

      await user.click(input())
      await user.keyboard('{ArrowLeft}')
      expect(tag('svelte')).toHaveFocus()
    })

    it('Left with text and the caret at 0 focuses the last tag', async () => {
      const { user } = await render(<Topics />)

      await user.type(input(), 'so')
      input().setSelectionRange(0, 0)
      await user.keyboard('{ArrowLeft}')
      expect(tag('svelte')).toHaveFocus()
      expect(input().value).toBe('so')
    })

    it.each([
      { name: 'the caret past 0', start: 1, end: 1 },
      { name: 'a selection from 0', start: 0, end: 2 },
    ])('Left with $name stays in the Input', async ({ start, end }) => {
      const { user } = await render(<Topics />)

      await user.type(input(), 'so')
      input().setSelectionRange(start, end)
      await user.keyboard('{ArrowLeft}')
      expect(input()).toHaveFocus()
    })

    it('Right with the caret at 0 focuses the last tag in RTL, and Left does not', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Topics />
        </DirectionProvider>,
      )

      await user.click(input())
      await user.keyboard('{ArrowLeft}')
      expect(input()).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(tag('svelte')).toHaveFocus()
    })

    it('Backspace in an empty Input focuses the last tag and removes nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await user.click(input())
      await user.keyboard('{Backspace}')
      expect(tag('svelte')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })

    it('Backspace in an Input with text deletes text and stays', async () => {
      const { user } = await render(<Topics />)

      await user.type(input(), 'so{Backspace}')
      expect(input().value).toBe('s')
      expect(input()).toHaveFocus()
    })

    it('a held (repeated) Backspace in an empty Input stays in the Input', async () => {
      const { user } = await render(<Topics />)

      await user.click(input())
      await fireEvent.keyDown(input(), { key: 'Backspace', repeat: true })
      expect(input()).toHaveFocus()
      await fireEvent.keyDown(input(), { key: 'Backspace' })
      expect(tag('svelte')).toHaveFocus()
    })

    it('Backspace from the Input focuses a locked last tag, and a second Backspace does nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics
          options={{ tagProps: { svelte: { removable: false } } }}
          rootProps={{ onValueChange }}
        />,
      )

      await user.click(input())
      await user.keyboard('{Backspace}')
      expect(tag('svelte')).toHaveFocus()
      await user.keyboard('{Backspace}')
      expect(tag('svelte')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('Right on the last tag focuses the Input', async () => {
      const { user } = await render(<Topics />)

      await focus(tag('svelte'))
      await user.keyboard('{ArrowRight}')
      expect(input()).toHaveFocus()
    })

    it('Left on the last tag focuses the Input in RTL', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Topics />
        </DirectionProvider>,
      )

      await focus(tag('svelte'))
      await user.keyboard('{ArrowLeft}')
      expect(input()).toHaveFocus()
    })

    it('Escape on a tag focuses the Input', async () => {
      const { user } = await render(<Topics />)

      await focus(tag('vue'))
      await user.keyboard('{Escape}')
      expect(input()).toHaveFocus()
    })

    it.each([
      { name: 'a letter', key: 's', expected: 's' },
      { name: 'Space', key: ' ', expected: ' ' },
    ])('$name on a tag focuses the Input and is typed there', async ({ key, expected }) => {
      const { user } = await render(<Topics />)

      await focus(tag('vue'))
      await user.keyboard(key)
      expect(input()).toHaveFocus()
      expect(input().value).toBe(expected)
      expect(tag('vue')).toBeInTheDocument()
    })

    it('Enter on a tag does nothing when not editable', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ onValueChange }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}')
      expect(tag('vue')).toHaveFocus()
      expect(queryEdit('vue')).toBe(null)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('Ctrl+A on a tag does nothing', async () => {
      const { user } = await render(<Topics />)

      await focus(tag('vue'))
      await user.keyboard('{Control>}a{/Control}')
      expect(tag('vue')).toHaveFocus()
      expect(input().value).toBe('')
    })

    it('Shift+Tab from the Input lands on the tab stop row, not on a TagRemove', async () => {
      const { user } = await render(<Topics />)

      await focus(tag('vue'))
      await user.keyboard('{Escape}')
      expect(input()).toHaveFocus()
      await user.tab({ shift: true })
      expect(tag('vue')).toHaveFocus()
    })

    it('Tab from a tag reaches its TagRemove, then the Input', async () => {
      const { user } = await render(<Topics before />)

      await user.tab()
      expect(button('Before')).toHaveFocus()
      await user.tab()
      expect(tag('react')).toHaveFocus()
      await user.tab()
      expect(remove('react')).toHaveFocus()
      await user.tab()
      expect(input()).toHaveFocus()
    })

    it.each([
      { name: 'the List', target: () => list() },
      { name: 'the Root', target: () => root() },
    ])('a press on the empty area of $name focuses the Input', async ({ target }) => {
      const { user } = await render(<Topics />)

      expect(input()).not.toHaveFocus()
      await user.click(target())
      expect(input()).toHaveFocus()
    })

    it('a press on a tag focuses the tag, not the Input', async () => {
      const { user } = await render(<Topics />)

      await user.click(text('vue'))
      expect(tag('vue')).toHaveFocus()
    })
  })

  describe('navigation', () => {
    it('Right and Left move through the tags in reading order', async () => {
      const { user } = await render(<Topics />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(tag('vue')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(tag('svelte')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(tag('vue')).toHaveFocus()
      expect(tag('vue')).toHaveAttribute('tabindex', '0')
      expect(tag('react')).toHaveAttribute('tabindex', '-1')
    })

    it('Left and Right are swapped in RTL', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Topics />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(tag('vue')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(tag('react')).toHaveFocus()
    })

    it('Left on the first tag stays without loopFocus', async () => {
      const { user } = await render(<Topics />)

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(tag('react')).toHaveFocus()
    })

    it('Ctrl+Home and Ctrl+End go to the first and the last tag', async () => {
      const { user } = await render(<Topics />)

      await focus(tag('vue'))
      await user.keyboard('{Control>}{End}{/Control}')
      expect(tag('svelte')).toHaveFocus()
      await user.keyboard('{Control>}{Home}{/Control}')
      expect(tag('react')).toHaveFocus()
    })

    it('moves onto disabled tags', async () => {
      const { user } = await render(<Topics options={{ tagProps: { vue: { disabled: true } } }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(tag('vue')).toHaveFocus()
    })

    it('has no typeahead: a letter goes to the Input', async () => {
      const { user } = await render(<Topics />)

      await user.tab()
      await user.keyboard('v')
      expect(input()).toHaveFocus()
      expect(input().value).toBe('v')
    })

    it.skipIf(isJSDOM)(
      'Down and Up move by visual line, Home and End to the ends of the line',
      async () => {
        const { user } = await render(
          <Topics
            tags={['a1', 'a2', 'a3', 'b1', 'b2', 'b3']}
            options={{
              listProps: { style: { display: 'flex', flexWrap: 'wrap', width: '300px' } },
              tagProps: Object.fromEntries(
                ['a1', 'a2', 'a3', 'b1', 'b2', 'b3'].map((value) => [
                  value,
                  { style: { width: '100px', boxSizing: 'border-box' } },
                ]),
              ),
            }}
          />,
        )

        await user.tab()
        await user.keyboard('{ArrowRight}')
        expect(tag('a2')).toHaveFocus()
        await user.keyboard('{ArrowDown}')
        expect(tag('b2')).toHaveFocus()
        await user.keyboard('{Home}')
        expect(tag('b1')).toHaveFocus()
        await user.keyboard('{End}')
        expect(tag('b3')).toHaveFocus()
        await user.keyboard('{ArrowUp}')
        expect(tag('a3')).toHaveFocus()
      },
    )
  })

  describe('prop: editable', () => {
    const EDITABLE = { editable: true }

    it('Enter opens TagEditInput in place of TagText, focused with its text selected', async () => {
      const { user } = await render(<Topics rootProps={EDITABLE} options={{ edit: true }} />)

      expect(queryEdit('vue')).toBe(null)
      await focus(tag('vue'))
      await user.keyboard('{Enter}')
      expect(edit('vue')).toHaveFocus()
      expect(queryText('vue')).toBe(null)
      expect(edit('vue').value).toBe('vue')
      expect(edit('vue').selectionStart).toBe(0)
      expect(edit('vue').selectionEnd).toBe(3)
      expect(edit('vue')).toHaveAttribute('type', 'text')
      expect(edit('vue')).toHaveAttribute('aria-label', 'Edit vue')
      expect(content('vue').contains(edit('vue'))).toBe(true)
      ;[tag('vue'), content('vue')].forEach((element) => {
        expect(element).toHaveAttribute('data-editing')
      })
    })

    it('a double-click opens TagEditInput focused with its text selected', async () => {
      const { user } = await render(<Topics rootProps={EDITABLE} options={{ edit: true }} />)

      await user.dblClick(text('vue'))
      expect(edit('vue')).toHaveFocus()
      expect(edit('vue').selectionStart).toBe(0)
      expect(edit('vue').selectionEnd).toBe(3)
    })

    it('Enter saves the new text, reason keyboard, and focuses the row', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ ...EDITABLE, onValueChange }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}')
      await user.keyboard('nuxt{Enter}')
      expect(values(onValueChange)).toEqual([['react', 'nuxt', 'svelte']])
      expect(details(onValueChange).reason).toBe('keyboard')
      expect(details(onValueChange).added).toEqual(['nuxt'])
      expect(details(onValueChange).removed).toEqual(['vue'])
      expect(queryEdit('nuxt')).toBe(null)
      expect(tag('nuxt')).toHaveFocus()
    })

    it('saves through the rules: a duplicate is refused and the edit stays open', async () => {
      const onValueChange = vi.fn()
      const onTagReject = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ ...EDITABLE, onValueChange, onTagReject }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}')
      await user.keyboard('react{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onTagReject.mock.calls[0][0]).toEqual([
        { text: 'react', errors: ['duplicate'], message: undefined },
      ])
      expect(edit('vue')).toHaveFocus()
      expect(edit('vue').value).toBe('react')
    })

    it("the tag's own text is not a duplicate of itself", async () => {
      const onTagReject = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ ...EDITABLE, onTagReject }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}')
      expect(edit('vue')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onTagReject).not.toHaveBeenCalled()
      expect(queryEdit('vue')).toBe(null)
      expect(tag('vue')).toHaveFocus()
    })

    it('Escape cancels, restores the text and focuses the row', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ ...EDITABLE, onValueChange }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}nuxt')
      expect(edit('vue').value).toBe('nuxt')
      await user.keyboard('{Escape}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(queryEdit('vue')).toBe(null)
      expect(text('vue').textContent).toBe('vue')
      expect(tag('vue')).toHaveFocus()
    })

    it('blur saves, reason input-blur', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ ...EDITABLE, onValueChange }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}nuxt')
      await user.click(button('After'))
      expect(values(onValueChange)).toEqual([['react', 'nuxt', 'svelte']])
      expect(details(onValueChange).reason).toBe('input-blur')
    })

    it('saving empty text removes the tag', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ ...EDITABLE, onValueChange }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}{Backspace}')
      expect(edit('vue').value).toBe('')
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual([['react', 'svelte']])
      expect(details(onValueChange).removed).toEqual(['vue'])
    })

    it('arrows, Home, End and Backspace stay in the text while editing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics rootProps={{ ...EDITABLE, onValueChange }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}{End}{ArrowLeft}{ArrowRight}{ArrowDown}{Home}')
      expect(edit('vue')).toHaveFocus()
      expect(edit('vue').selectionStart).toBe(0)
      await user.keyboard('{End}{Backspace}')
      expect(edit('vue')).toHaveFocus()
      expect(edit('vue').value).toBe('vu')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'editable is false', rootProps: {}, options: {} },
      {
        name: 'the tag is disabled',
        rootProps: EDITABLE,
        options: { tagProps: { vue: { disabled: true } } },
      },
      { name: 'the Root is read-only', rootProps: { ...EDITABLE, readOnly: true }, options: {} },
    ])('offers no editing when $name', async ({ rootProps, options }) => {
      const { user } = await render(
        <Topics rootProps={rootProps} options={{ ...options, edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}')
      await user.dblClick(text('vue'))
      expect(queryEdit('vue')).toBe(null)
      expect(tag('vue')).not.toHaveAttribute('data-editing')
    })
  })

  describe('prop: allowMove', () => {
    it('Ctrl+X then Ctrl+V on a target reorders the value, reason keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ allowMove: true, onValueChange }} />)

      await user.tab()
      expect(tag('react')).toHaveFocus()
      await user.keyboard('{Control>}x{/Control}')
      expect(tag('react')).toHaveAttribute('data-moving')
      await user.keyboard('{ArrowRight}{ArrowRight}{Control>}v{/Control}')
      expect(values(onValueChange)).toEqual([['vue', 'svelte', 'react']])
      expect(details(onValueChange).reason).toBe('keyboard')
      expect(tags()).toEqual(['vue', 'svelte', 'react'])
      expect(tag('react')).not.toHaveAttribute('data-moving')
    })

    it('Escape cancels a pending move and stays on the tag', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ allowMove: true, onValueChange }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      expect(tag('react')).toHaveAttribute('data-moving')
      await user.keyboard('{Escape}')
      expect(tag('react')).not.toHaveAttribute('data-moving')
      expect(tag('react')).toHaveFocus()
      await user.keyboard('{ArrowRight}{Control>}v{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('canMove refuses a move', async () => {
      const onValueChange = vi.fn()
      const canMove = vi.fn(() => false)
      const { user } = await render(
        <Topics rootProps={{ allowMove: true, canMove, onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowRight}{ArrowRight}{Control>}v{/Control}')
      expect(canMove).toHaveBeenCalled()
      expect(canMove.mock.calls.at(-1)![0]).toMatchObject({ items: ['react'], target: 'svelte' })
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })

    it('does not move without allowMove', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      expect(tag('react')).not.toHaveAttribute('data-moving')
      await user.keyboard('{ArrowRight}{ArrowRight}{Control>}v{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('form and Field', () => {
    it('renders one hidden input per tag under the name', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Topics rootProps={{ name: 'topics' }} />
        </form>,
      )

      expect(entries()).toEqual([
        ['topics', 'react'],
        ['topics', 'vue'],
        ['topics', 'svelte'],
      ])
      await user.click(remove('vue'))
      await user.type(input(), 'solid{Enter}')
      expect(entries()).toEqual([
        ['topics', 'react'],
        ['topics', 'svelte'],
        ['topics', 'solid'],
      ])
    })

    it('submits nothing without a name', async () => {
      await render(
        <form data-testid="form">
          <Topics />
        </form>,
      )

      expect(entries()).toEqual([])
    })

    it('passes form through to the hidden inputs', async () => {
      await render(
        <div>
          <form data-testid="form" id="topics-form" />
          <Topics tags={['react']} rootProps={{ name: 'topics', form: 'topics-form' }} />
        </div>,
      )

      expect(entries()).toEqual([['topics', 'react']])
    })

    it('required blocks an empty submit, marks the Field invalid and focuses the Input', async () => {
      const onSubmit = vi.fn(submitOnly)
      const { user } = await render(
        <Form onSubmit={onSubmit}>
          <Topics
            tags={[]}
            rootProps={{ name: 'topics', required: true }}
            options={{ field: { name: 'topics' } }}
          />
          <button type="submit">Submit</button>
        </Form>,
      )

      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      await user.click(button('Submit'))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
      expect(input()).toHaveFocus()
      await user.type(input(), 'react{Enter}')
      await user.click(button('Submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
    })

    it('the Field validate receives the array of tags', async () => {
      const validate = vi.fn((value: unknown) =>
        Array.isArray(value) && value.length > 3 ? 'Too many' : null,
      )
      const { user } = await render(
        <Topics options={{ field: { validate, validationMode: 'onChange' } }} />,
      )

      await user.type(input(), 'solid{Enter}')
      expect(validate).toHaveBeenCalled()
      expect(validate.mock.calls.at(-1)![0]).toEqual(['react', 'vue', 'svelte', 'solid'])
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
    })

    it('validationMode onBlur validates when focus leaves the Root, not when it moves to a tag', async () => {
      const validate = vi.fn(() => null)
      const { user } = await render(
        <Topics options={{ field: { validate, validationMode: 'onBlur' } }} />,
      )

      await user.click(input())
      await user.tab({ shift: true })
      expect(tag('react')).toHaveFocus()
      expect(validate).not.toHaveBeenCalled()
      await user.click(button('After'))
      expect(validate).toHaveBeenCalledTimes(1)
      expect(validate.mock.calls[0][0]).toEqual([...TOPICS])
    })

    it('sets data-filled, data-dirty and data-touched on the Field', async () => {
      const { user } = await render(<Topics tags={[]} options={{ field: true }} />)

      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')
      expect(field).not.toHaveAttribute('data-touched')
      await user.type(input(), 'react{Enter}')
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(field).toHaveAttribute('data-focused')
      await user.click(button('After'))
      expect(field).toHaveAttribute('data-touched')
      expect(field).not.toHaveAttribute('data-focused')
    })

    it('a form reset restores defaultValue and defaultInputValue, reason none, silently', async () => {
      const onValueChange = vi.fn()
      const onInputValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Topics
            uncontrolled
            tags={['react']}
            rootProps={{
              name: 'topics',
              defaultInputValue: 'vu',
              onValueChange,
              onInputValueChange,
            }}
          />
          <button type="reset">Reset</button>
        </form>,
      )

      expect(input().value).toBe('vu')
      await user.type(input(), 'e{Enter}')
      expect(tags()).toEqual(['react', 'vue'])
      await waitFor(() => {
        expect(announced()).toBe('vue added')
      })
      await user.click(button('Reset'))
      await waitFor(() => {
        expect(values(onValueChange).at(-1)).toEqual(['react'])
      })
      expect(details(onValueChange).reason).toBe('none')
      expect(onInputValueChange.mock.calls.at(-1)![0]).toBe('vu')
      expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('none')
      expect(tags()).toEqual(['react'])
      expect(input().value).toBe('vu')
      expect(entries()).toEqual([['topics', 'react']])
      await settle()
      expect(announced()).not.toContain('removed')
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Topics uncontrolled tags={['react']} rootProps={{ name: 'topics', onValueChange }} />
          <button type="reset">Reset</button>
        </form>,
      )

      await user.type(input(), 'vue{Enter}')
      expect(tags()).toEqual(['react', 'vue'])
      expect(await cancelledReset(() => user.click(button('Reset')))).toBe(1)
      expect(tags()).toEqual(['react', 'vue'])
      expect(entries()).toEqual([
        ['topics', 'react'],
        ['topics', 'vue'],
      ])
      expect(values(onValueChange)).toEqual([['react', 'vue']])
    })

    it('disabled: the Input is disabled, no tag is a tab stop and nothing changes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ disabled: true, onValueChange }} />)

      expect(input()).toBeDisabled()
      expect(list()).toHaveAttribute('aria-disabled', 'true')
      TOPICS.forEach((value) => {
        expect(tag(value)).not.toHaveAttribute('tabindex')
      })
      await user.tab()
      expect(button('After')).toHaveFocus()
      await user.click(remove('vue'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('is disabled by a disabled Field', async () => {
      await render(<Topics options={{ field: { disabled: true } }} />)

      expect(input()).toBeDisabled()
      expect(root()).toHaveAttribute('data-disabled')
    })

    it('readOnly: Enter on text in the Input adds nothing and is not prevented', async () => {
      const onValueChange = vi.fn()
      await render(
        <Topics rootProps={{ readOnly: true, defaultInputValue: 'solid', onValueChange }} />,
      )

      await focus(input())
      expect(input().value).toBe('solid')
      expect(await fireEvent.keyDown(input(), { key: 'Enter' })).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })

    it('readOnly: tags focusable, the Input read-only, the List aria-readonly, nothing added or removed', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ readOnly: true, onValueChange }} />)

      expect(input()).toHaveAttribute('readonly')
      expect(list()).toHaveAttribute('aria-readonly', 'true')
      await user.tab()
      expect(tag('react')).toHaveFocus()
      await user.keyboard('{Delete}')
      await focus(input())
      await pasteInto(input(), 'solid, astro')
      await user.keyboard('{Enter}')
      await user.click(button('After'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })
  })

  describe('Clear', () => {
    it('removes every tag and the text in one change, reason clear-press, and focuses the Input', async () => {
      const onValueChange = vi.fn()
      const onInputValueChange = vi.fn()
      const { user } = await render(
        <Topics options={{ clear: true }} rootProps={{ onValueChange, onInputValueChange }} />,
      )

      await user.type(input(), 'so')
      await user.click(clear())
      expect(values(onValueChange)).toEqual([[]])
      expect(details(onValueChange).reason).toBe('clear-press')
      expect(details(onValueChange).removed).toEqual([...TOPICS])
      expect(onInputValueChange.mock.calls.at(-1)![0]).toBe('')
      expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
      expect(tags()).toEqual([])
      expect(input().value).toBe('')
      expect(input()).toHaveFocus()
    })

    it('keeps locked and disabled tags', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics
          options={{
            clear: true,
            tagProps: { react: { removable: false }, svelte: { disabled: true } },
          }}
          rootProps={{ onValueChange }}
        />,
      )

      await user.click(clear())
      expect(values(onValueChange)).toEqual([['react', 'svelte']])
      expect(details(onValueChange).removed).toEqual(['vue'])
    })

    it('focuses the Input when pressed while focus is outside the Root', async () => {
      const { user } = await render(<Topics options={{ clear: true }} />)

      await user.click(button('After'))
      await user.click(clear())
      expect(tags()).toEqual([])
      expect(input()).toHaveFocus()
    })

    it('is a button in the Tab order after the Input', async () => {
      const { user } = await render(<Topics options={{ clear: true }} />)

      expect(clear().tagName).toBe('BUTTON')
      expect(clear()).toHaveAttribute('type', 'button')
      await user.click(input())
      await user.tab()
      expect(clear()).toHaveFocus()
    })

    it('renders only while there is something to clear, unless keepMounted', async () => {
      const { user, setProps } = await render(<Topics tags={[]} options={{ clear: true }} />)

      expect(queryClear()).toBe(null)
      await user.type(input(), 's')
      expect(clear()).toBeInTheDocument()
      await user.keyboard('{Backspace}')
      expect(queryClear()).toBe(null)
      await setProps({ options: { clear: { keepMounted: true } } })
      expect(clear()).toBeInTheDocument()
    })

    it('is aria-disabled and does nothing when read-only', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Topics options={{ clear: true }} rootProps={{ readOnly: true, onValueChange }} />,
      )

      expect(clear()).toHaveAttribute('aria-disabled', 'true')
      expect(clear()).toHaveAttribute('data-disabled')
      await user.click(clear())
      expect(onValueChange).not.toHaveBeenCalled()
      expect(tags()).toEqual([...TOPICS])
    })
  })

  describe('announcements', () => {
    it('announces one tag added', async () => {
      const { user } = await render(<Topics tags={[]} />)

      await user.type(input(), 'react{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('react added')
      })
    })

    it('announces the count of several tags added in one gesture', async () => {
      await render(<Topics tags={[]} />)

      await focus(input())
      await pasteInto(input(), 'react, vue, svelte')
      await waitFor(() => {
        expect(announced()).toBe('3 tags added')
      })
    })

    it('announces one tag removed', async () => {
      const { user } = await render(<Topics />)

      await focus(tag('vue'))
      await user.keyboard('{Delete}')
      await waitFor(() => {
        expect(announced()).toBe('vue removed')
      })
    })

    it('announces a refusal', async () => {
      const { user } = await render(<Topics />)

      await user.type(input(), 'vue{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('vue is already added')
      })
    })

    it('announces an invalid entry and the max', async () => {
      const { user } = await render(
        <Topics
          tags={['react']}
          rootProps={{ max: 1, validateTag: (value: string) => value !== 'x' }}
        />,
      )

      await user.type(input(), 'x{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('x is not valid')
      })
      await user.clear(input())
      await user.type(input(), 'vue{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('No more than 1 tags')
      })
    })

    it('announces the count of several refused entries', async () => {
      await render(<Topics />)

      await focus(input())
      await pasteInto(input(), 'vue, react')
      await waitFor(() => {
        expect(announced()).toBe('2 entries were not added')
      })
    })

    it('announces an add and a refusal in one text, the add first', async () => {
      await render(<Topics />)

      await focus(input())
      await pasteInto(input(), 'solid, astro, vue')
      await waitFor(() => {
        expect(announced()).toBe('2 tags added. vue is already added')
      })
    })

    it('announces an edit', async () => {
      const { user } = await render(
        <Topics rootProps={{ editable: true }} options={{ edit: true }} />,
      )

      await focus(tag('vue'))
      await user.keyboard('{Enter}nuxt{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('vue changed to nuxt')
      })
    })

    it('announces Clear', async () => {
      const { user } = await render(<Topics options={{ clear: true }} />)

      await user.click(input())
      await user.click(clear())
      await waitFor(() => {
        expect(announced()).toBe('All tags removed')
      })
    })

    it('announces a move', async () => {
      const { user } = await render(<Topics rootProps={{ allowMove: true }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowRight}{Control>}v{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('react moved after vue')
      })
    })

    it('uses the Tag label as the name', async () => {
      const { user } = await render(<Topics options={{ tagProps: { vue: { label: 'Vue.js' } } }} />)

      await focus(tag('vue'))
      await user.keyboard('{Delete}')
      await waitFor(() => {
        expect(announced()).toBe('Vue.js removed')
      })
    })

    it('is silent for a controlled change made while focus is outside the Root', async () => {
      const { user, setProps } = await render(<Topics rootProps={{ value: ['react'] }} />)

      await user.click(button('After'))
      await setProps({ rootProps: { value: ['react', 'vue'] } })
      expect(tags()).toEqual(['react', 'vue'])
      await settle()
      expect(announced()).toBe('')
    })

    it('changes the region text when the same text is announced twice', async () => {
      const { user } = await render(<Topics />)

      await user.type(input(), 'vue{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('vue is already added')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((mutations) => records.push(...mutations))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.keyboard('{Enter}')
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('vue is already added')
    })

    it('replaces a text through labels, and an empty text is silent', async () => {
      const { user } = await render(
        <Topics tags={[]} rootProps={{ labels: { added: '{name} is in', removed: '' } }} />,
      )

      await user.type(input(), 'react{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('react is in')
      })
      await user.keyboard('{Backspace}{Backspace}')
      expect(tags()).toEqual([])
      await settle()
      expect(announced()).toBe('react is in')
    })

    it('replaces the count text through labels', async () => {
      await render(<Topics rootProps={{ labels: { count: '{count} topics' } }} />)

      expect(count().textContent).toBe('3 topics')
    })
  })

  describe('composition with Autocomplete', () => {
    it('Enter on a highlighted suggestion adds that suggestion once, not the typed text', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Suggested onValueChange={onValueChange} />)

      await user.type(input(), 'a')
      await screen.findByTestId('suggestions')
      await user.keyboard('{ArrowDown}')
      await waitFor(() => {
        expect(input()).toHaveAttribute('aria-activedescendant')
      })
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual([['react', 'angular']])
      expect(details(onValueChange).reason).toBe('imperative-action')
      expect(tags()).toEqual(['react', 'angular'])
      expect(input().value).toBe('')
    })

    it('a pressed suggestion is added', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Suggested onValueChange={onValueChange} />)

      await user.type(input(), 's')
      await user.click(await screen.findByRole('option', { name: 'solid' }))
      expect(values(onValueChange)).toEqual([['react', 'solid']])
    })

    it('Enter without a highlighted suggestion adds the typed text', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Suggested onValueChange={onValueChange} />)

      await user.type(input(), 'vue')
      expect(input()).not.toHaveAttribute('aria-activedescendant')
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual([['react', 'vue']])
    })

    it.each([{ key: '{Backspace}' }, { key: '{ArrowLeft}' }])(
      '$key in the empty Input leaves an open popup alone',
      async ({ key }) => {
        const { user } = await render(<Suggested />)

        await user.click(input())
        await user.keyboard('{ArrowDown}')
        await screen.findByTestId('suggestions')
        expect(input()).toHaveAttribute('aria-expanded', 'true')
        await user.keyboard(key)
        expect(input()).toHaveFocus()
        expect(tag('react')).not.toHaveFocus()
      },
    )
  })

  describe('reasons and details', () => {
    it.each([
      {
        name: 'a typed delimiter',
        reason: 'input-change',
        run: async ({ user }: any) => user.type(input(), 'solid,'),
      },
      {
        name: 'Enter',
        reason: 'keyboard',
        run: async ({ user }: any) => user.type(input(), 'solid{Enter}'),
      },
      {
        name: 'a paste',
        reason: 'input-paste',
        run: async () => {
          await focus(input())
          await pasteInto(input(), 'solid,')
        },
      },
      {
        name: 'a drop',
        reason: 'drop',
        run: async () => dropOnto(input(), 'solid,'),
      },
      {
        name: 'a blur',
        reason: 'input-blur',
        run: async ({ user }: any) => {
          await user.type(input(), 'solid')
          await user.click(button('After'))
        },
      },
    ])('adds with reason $reason for $name', async ({ reason, run }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onValueChange }} />)

      await run({ user })
      expect(values(onValueChange)).toEqual([['react', 'vue', 'svelte', 'solid']])
      expect(details(onValueChange).reason).toBe(reason)
      expect(details(onValueChange).added).toEqual(['solid'])
      expect(details(onValueChange).removed).toEqual([])
    })

    it('reports input-change while typing and input-clear when an add empties the Input', async () => {
      const onInputValueChange = vi.fn()
      const { user } = await render(<Topics rootProps={{ onInputValueChange }} />)

      await user.type(input(), 's')
      expect(onInputValueChange.mock.calls.at(-1)![0]).toBe('s')
      expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-change')
      await user.keyboard('{Enter}')
      expect(onInputValueChange.mock.calls.at(-1)![0]).toBe('')
      expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
    })

    it('follows a controlled inputValue', async () => {
      const onInputValueChange = vi.fn()
      const { user, setProps } = await render(
        <Topics rootProps={{ inputValue: 'so', onInputValueChange }} />,
      )

      expect(input().value).toBe('so')
      await user.type(input(), 'l')
      expect(onInputValueChange.mock.calls.at(-1)![0]).toBe('sol')
      expect(input().value).toBe('so')
      await setProps({ rootProps: { inputValue: 'solid', onInputValueChange } })
      expect(input().value).toBe('solid')
    })

    it('cancel() keeps the value and the text of the Input', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: { cancel(): void }) =>
        eventDetails.cancel(),
      )
      const { user } = await render(<Topics uncontrolled rootProps={{ onValueChange }} />)

      await user.type(input(), 'solid{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(tags()).toEqual([...TOPICS])
      expect(input().value).toBe('solid')
    })

    it('makes one change for a removal of a tag in an uncontrolled field', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Topics uncontrolled rootProps={{ onValueChange }} />)

      await user.click(remove('react'))
      expect(values(onValueChange)).toEqual([['vue', 'svelte']])
      expect(tags()).toEqual(['vue', 'svelte'])
    })
  })

  describe('server rendering', () => {
    it('the first enabled tag has tabindex="0"; the hidden inputs and the count text are in the markup', async () => {
      await renderToString(
        <Topics
          rootProps={{ name: 'topics' }}
          options={{ tagProps: { react: { disabled: true } } }}
        />,
      )

      expect(tag('vue')).toHaveAttribute('tabindex', '0')
      expect(tag('react')).not.toHaveAttribute('tabindex', '0')
      expect(
        Array.from(document.querySelectorAll('input[type="hidden"][name="topics"]')).map(
          (element) => (element as HTMLInputElement).value,
        ),
      ).toEqual([...TOPICS])
      expect(count().textContent).toBe('3 tags')
    })
  })

  describe('development warnings', () => {
    it('does not warn for a named field with an Input after the List', async () => {
      await expect(async () => {
        await render(<Topics options={{ clear: true }} />)
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns when the tag list has no accessible name', async () => {
      await expect(async () => {
        await render(<Topics options={{ listLabel: false }} />)
        await wait(20)
      }).toWarnDev('TagsInput')
    })

    it('warns without an Input', async () => {
      await expect(async () => {
        await render(
          <TagsInput.Root defaultValue={['react']}>
            <TagsInput.List aria-label="Topics">{renderTags(['react'])}</TagsInput.List>
          </TagsInput.Root>,
        )
        await wait(20)
      }).toWarnDev('Input')
    })

    it('warns when the Input comes before the List', async () => {
      await expect(async () => {
        await render(
          <TagsInput.Root defaultValue={['react']}>
            <TagsInput.Input />
            <TagsInput.List aria-label="Topics">{renderTags(['react'])}</TagsInput.List>
          </TagsInput.Root>,
        )
        await wait(20)
      }).toWarnDev('Input')
    })

    it('warns for a Clear without a name', async () => {
      await expect(async () => {
        await render(<Topics options={{ clear: { 'aria-label': undefined } }} />)
        await wait(20)
      }).toWarnDev('Clear')
    })

    it('warns for a TagContent that is not the only element child of its Tag', async () => {
      await expect(async () => {
        await render(
          <TagsInput.Root defaultValue={['react']}>
            <TagsInput.List aria-label="Topics">
              <TagsInput.Tag value="react">
                <TagsInput.TagContent>
                  <TagsInput.TagText />
                </TagsInput.TagContent>
                <span>Beside</span>
              </TagsInput.Tag>
            </TagsInput.List>
            <TagsInput.Input />
          </TagsInput.Root>,
        )
        await wait(20)
      }).toWarnDev('TagContent')
    })

    it('warns when the rendered tags do not match the value', async () => {
      await expect(async () => {
        await render(
          <TagsInput.Root value={['react', 'vue']}>
            <TagsInput.List aria-label="Topics">{renderTags(['vue', 'react'])}</TagsInput.List>
            <TagsInput.Input />
          </TagsInput.Root>,
        )
        await wait(20)
      }).toWarnDev('value')
    })
  })
})
