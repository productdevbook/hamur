import { describe, expect, it, vi } from 'vitest'
import { TagGroup } from '@base-ui/react/tag-group'
import { createRenderer } from '#test-utils'
import { fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  FILTERS,
  Filters,
  announced,
  button,
  content,
  focus,
  group,
  keysInOneTask,
  queryEmpty,
  queryTag,
  remove,
  renderTags,
  selected,
  settle,
  status,
  tag,
  tags,
  text,
  wait,
} from './fixtures'

/**
 * The behavior tests of Tag Group. Upstream has no tag group, so this file is the spec
 * (`docs/design/log/tags-input.md`: the decisions shared with Tags Input, the API and the neutral
 * suite plan, on top of `tags-input-research.md`): it is written once in the neutral form and runs
 * on every adapter and on the React mirror.
 *
 * Tags are found by `data-testid` (`tag-<value>`, `remove-<value>`, `text-<value>`), so a broken
 * accessible name fails its own test only. The default group holds Open, Bug, Urgent and Docs,
 * named "Filters", with a TagRemove in every tag and an Empty part, then an After button. The app
 * owns the tags: it removes the ones `onRemove` reports and applies the moves `onItemMove` reports.
 * The selection, typeahead and move model are Grid List's, tested in full by its suite; this file
 * tests them through the tag parts.
 */

const MULTIPLE = { selectable: true, multiple: true }
const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
const details = (spy: { mock: { calls: any[][] } }, index = -1) => spy.mock.calls.at(index)![1]

describe('<TagGroup />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and ARIA', () => {
    it('renders a grid of rows, each with one gridcell as its only element child', async () => {
      await render(<Filters />)

      expect(group()).toHaveAttribute('role', 'grid')
      expect(screen.getByRole('grid', { name: 'Filters' })).toBe(group())
      expect(tags()).toEqual([...FILTERS])
      FILTERS.forEach((value) => {
        expect(tag(value)).toHaveAttribute('role', 'row')
        expect(tag(value).children).toHaveLength(1)
        expect(tag(value).firstElementChild).toBe(content(value))
        expect(content(value)).toHaveAttribute('role', 'gridcell')
      })
    })

    it('names a row by its TagText and a TagRemove "Remove {tag}"', async () => {
      await render(<Filters rootProps={{ onRemove: vi.fn() }} />)

      expect(tag('bug')).toHaveAttribute('aria-labelledby', text('bug').id)
      expect(screen.getByRole('row', { name: 'Bug' })).toBe(tag('bug'))
      expect(remove('bug')).toHaveAttribute('type', 'button')
      expect(remove('bug')).toHaveAttribute('aria-label', 'Remove')
      expect(screen.getByRole('button', { name: 'Remove Bug' })).toBe(remove('bug'))
      expect(remove('bug')).not.toHaveAttribute('aria-disabled')
    })

    it('renders String(value) in a TagText without children', async () => {
      await render(
        <TagGroup.Root aria-label="Numbers">
          <TagGroup.Tag value={42}>
            <TagGroup.TagContent>
              <TagGroup.TagText data-testid="text-42" />
            </TagGroup.TagContent>
          </TagGroup.Tag>
        </TagGroup.Root>,
      )

      expect(text('42').textContent).toBe('42')
      expect(screen.getByRole('row', { name: '42' })).toBeInTheDocument()
    })

    it('sets aria-disabled on every TagRemove when the Root has no onRemove', async () => {
      await expect(async () => {
        await render(<Filters options={{ remove: true }} />)
      }).toWarnDev('onRemove')

      FILTERS.forEach((value) => {
        expect(remove(value)).toHaveAttribute('aria-disabled', 'true')
      })
    })

    it.each([
      { name: 'selectable and multiple', rootProps: MULTIPLE, expected: 'true' },
      { name: 'multiple only', rootProps: { multiple: true }, expected: null },
      { name: 'selectable only', rootProps: { selectable: true }, expected: null },
    ])('aria-multiselectable is $expected when $name', async ({ rootProps, expected }) => {
      await render(<Filters rootProps={rootProps} />)

      expect(group().getAttribute('aria-multiselectable')).toBe(expected)
    })

    it('sets aria-selected true or false on every selectable tag, none on selectable={false}', async () => {
      await render(
        <Filters
          rootProps={{ selectable: true, defaultValue: 'bug' }}
          options={{ tagProps: { docs: { selectable: false } } }}
        />,
      )

      expect(tag('bug')).toHaveAttribute('aria-selected', 'true')
      expect(tag('open')).toHaveAttribute('aria-selected', 'false')
      expect(tag('urgent')).toHaveAttribute('aria-selected', 'false')
      expect(tag('docs')).not.toHaveAttribute('aria-selected')
    })

    it('sets no aria-selected when the group is not selectable', async () => {
      await render(<Filters />)

      expect(group().querySelectorAll('[aria-selected]')).toHaveLength(0)
    })

    it('never sets aria-posinset, aria-setsize or aria-roledescription', async () => {
      await render(<Filters rootProps={MULTIPLE} />)

      expect(
        group().querySelectorAll('[aria-posinset], [aria-setsize], [aria-roledescription]'),
      ).toHaveLength(0)
    })

    it("renders the status region as the Root's next sibling", async () => {
      await render(<Filters />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(status().textContent).toBe('')
    })

    it('renders a group with data-empty and the Empty part while there are no tags', async () => {
      await render(<Filters tags={[]} />)

      expect(group()).toHaveAttribute('role', 'group')
      expect(group()).toHaveAttribute('data-empty')
      expect(screen.getByRole('group', { name: 'Filters' })).toBe(group())
      expect(queryEmpty()).not.toBe(null)
      expect(queryEmpty()).not.toHaveAttribute('role')
    })

    it('renders no Empty part while there are tags', async () => {
      await render(<Filters />)

      expect(group()).not.toHaveAttribute('data-empty')
      expect(queryEmpty()).toBe(null)
    })

    it('makes the first enabled tag the only tab stop', async () => {
      await render(<Filters options={{ tagProps: { open: { disabled: true } } }} />)

      expect(tag('bug')).toHaveAttribute('tabindex', '0')
      ;['open', 'urgent', 'docs'].forEach((value) => {
        expect(tag(value)).toHaveAttribute('tabindex', '-1')
      })
      expect(group()).not.toHaveAttribute('tabindex')
    })
  })

  describe('data attributes', () => {
    it('sets data-selectable, data-multiple and data-disabled on the Root', async () => {
      const { setProps } = await render(<Filters />)

      expect(group()).not.toHaveAttribute('data-selectable')
      expect(group()).not.toHaveAttribute('data-multiple')
      expect(group()).not.toHaveAttribute('data-disabled')
      await setProps({ rootProps: { ...MULTIPLE, disabled: true } })
      expect(group()).toHaveAttribute('data-selectable')
      expect(group()).toHaveAttribute('data-multiple')
      expect(group()).toHaveAttribute('data-disabled')
    })

    it('sets data-selected on a selected tag, its content and text', async () => {
      const { user } = await render(<Filters rootProps={{ selectable: true }} />)

      expect(tag('bug')).not.toHaveAttribute('data-selected')
      await user.click(text('bug'))
      ;[tag('bug'), content('bug'), text('bug')].forEach((element) => {
        expect(element).toHaveAttribute('data-selected')
      })
      expect(tag('open')).not.toHaveAttribute('data-selected')
    })

    it('sets data-highlighted while focus is on the tag or inside it', async () => {
      const { user } = await render(<Filters rootProps={{ onRemove: vi.fn() }} />)

      await user.tab()
      expect(tag('open')).toHaveFocus()
      ;[tag('open'), content('open'), text('open')].forEach((element) => {
        expect(element).toHaveAttribute('data-highlighted')
      })
      await user.tab()
      expect(remove('open')).toHaveFocus()
      expect(tag('open')).toHaveAttribute('data-highlighted')
      await user.tab()
      expect(button('After')).toHaveFocus()
      expect(tag('open')).not.toHaveAttribute('data-highlighted')
    })

    it('sets data-disabled and data-removable on the tag parts', async () => {
      await render(
        <Filters
          options={{ tagProps: { bug: { disabled: true }, urgent: { removable: false } } }}
        />,
      )

      ;[tag('bug'), content('bug'), text('bug')].forEach((element) => {
        expect(element).toHaveAttribute('data-disabled')
      })
      expect(tag('open')).not.toHaveAttribute('data-disabled')
      expect(tag('open')).toHaveAttribute('data-removable')
      expect(tag('urgent')).not.toHaveAttribute('data-removable')
    })
  })

  describe('removal', () => {
    it.each([{ key: 'Delete' }, { key: 'Backspace' }])(
      '$key on a tag calls onRemove with it, reason keyboard, and focus goes to the next tag',
      async ({ key }) => {
        const onRemove = vi.fn()
        const { user } = await render(<Filters rootProps={{ onRemove }} />)

        await user.tab()
        await user.keyboard('{ArrowRight}')
        expect(tag('bug')).toHaveFocus()
        await user.keyboard(`{${key}}`)
        expect(values(onRemove)).toEqual([['bug']])
        expect(details(onRemove).reason).toBe('keyboard')
        expect(queryTag('bug')).toBe(null)
        await waitFor(() => {
          expect(tag('urgent')).toHaveFocus()
        })
      },
    )

    it('focus goes to the previous tag after the last one is removed', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters rootProps={{ onRemove }} />)

      await focus(tag('docs'))
      await user.keyboard('{Delete}')
      expect(tags()).toEqual(['open', 'bug', 'urgent'])
      await waitFor(() => {
        expect(tag('urgent')).toHaveFocus()
      })
    })

    it('focus goes to the Root, with tabindex -1, after the only tag is removed', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters tags={['open']} rootProps={{ onRemove }} />)

      await user.tab()
      expect(tag('open')).toHaveFocus()
      expect(group()).not.toHaveAttribute('tabindex')
      await user.keyboard('{Delete}')
      expect(tags()).toEqual([])
      await waitFor(() => {
        expect(group()).toHaveFocus()
      })
      expect(group()).toHaveAttribute('tabindex', '-1')
      expect(group()).toHaveAttribute('role', 'group')
      expect(queryEmpty()).not.toBe(null)
    })

    it('drops the tabindex of the empty Root once focus leaves it', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters tags={['open']} rootProps={{ onRemove }} />)

      await user.tab()
      await user.keyboard('{Delete}')
      await waitFor(() => {
        expect(group()).toHaveFocus()
      })
      await user.tab()
      expect(button('After')).toHaveFocus()
      expect(group()).not.toHaveAttribute('tabindex')
    })

    it('removes every selected removable tag in one onRemove when the focused tag is selected', async () => {
      const onRemove = vi.fn()
      const { user } = await render(
        <Filters
          rootProps={{ ...MULTIPLE, defaultValue: ['urgent', 'open', 'docs', 'bug'], onRemove }}
          options={{ tagProps: { docs: { disabled: true }, bug: { removable: false } } }}
        />,
      )

      await focus(tag('urgent'))
      await user.keyboard('{Delete}')
      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(values(onRemove)).toEqual([['open', 'urgent']])
    })

    it('removes only the focused tag when it is not selected', async () => {
      const onRemove = vi.fn()
      const { user } = await render(
        <Filters rootProps={{ ...MULTIPLE, defaultValue: ['open', 'urgent'], onRemove }} />,
      )

      await focus(tag('bug'))
      await user.keyboard('{Delete}')
      expect(values(onRemove)).toEqual([['bug']])
    })

    it('does nothing without onRemove', async () => {
      let user: any
      await expect(async () => {
        user = (await render(<Filters options={{ remove: true }} />)).user
      }).toWarnDev('onRemove')

      await user.tab()
      await user.keyboard('{Delete}')
      await user.click(remove('bug'))
      expect(tags()).toEqual([...FILTERS])
      expect(tag('open')).toHaveFocus()
    })

    it('a TagRemove click calls onRemove with its tag, reason chip-remove-press', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters rootProps={{ onRemove }} />)

      await user.click(remove('urgent'))
      expect(values(onRemove)).toEqual([['urgent']])
      expect(details(onRemove).reason).toBe('chip-remove-press')
    })

    it('a mousedown on TagRemove is prevented and does not move focus', async () => {
      const { user } = await render(<Filters rootProps={{ onRemove: vi.fn() }} />)

      await user.click(button('After'))
      expect(await fireEvent.mouseDown(remove('bug'))).toBe(false)
      expect(button('After')).toHaveFocus()
    })

    it('a TagRemove pressed with Enter while focused moves focus to the next tag', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters rootProps={{ onRemove }} />)

      await user.tab()
      await user.tab()
      expect(remove('open')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(values(onRemove)).toEqual([['open']])
      await waitFor(() => {
        expect(tag('bug')).toHaveFocus()
      })
    })

    it('a repeated (held) removal key does not remove', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters rootProps={{ onRemove }} />)

      await user.tab()
      await fireEvent.keyDown(tag('open'), { key: 'Delete', repeat: true })
      expect(onRemove).not.toHaveBeenCalled()
    })

    it('ignores a second removal key arriving in the same task', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters rootProps={{ onRemove }} />)

      await user.tab()
      expect(tag('open')).toHaveFocus()
      await keysInOneTask('Delete', 'Delete')
      expect(values(onRemove)).toEqual([['open']])
      expect(tags()).toEqual(['bug', 'urgent', 'docs'])
    })

    it.each([
      { name: 'disabled', props: { disabled: true } },
      { name: 'removable={false}', props: { removable: false } },
    ])('a $name tag is never removed by a key or its TagRemove', async ({ props }) => {
      const onRemove = vi.fn()
      const { user } = await render(
        <Filters rootProps={{ onRemove }} options={{ tagProps: { bug: props } }} />,
      )

      expect(remove('bug')).toHaveAttribute('aria-disabled', 'true')
      await focus(tag('bug'))
      await user.keyboard('{Delete}')
      await wait(20)
      await user.keyboard('{Backspace}')
      await user.click(remove('bug'))
      expect(onRemove).not.toHaveBeenCalled()
    })

    it('removes nothing while the Root is disabled', async () => {
      const onRemove = vi.fn()
      const { user } = await render(<Filters rootProps={{ onRemove, disabled: true }} />)

      await user.click(remove('bug'))
      await focus(tag('bug'))
      await user.keyboard('{Delete}')
      expect(onRemove).not.toHaveBeenCalled()
    })
  })

  describe('selection', () => {
    it('a press selects a tag, reason pointer', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Filters rootProps={{ selectable: true, onValueChange }} />)

      await user.click(text('bug'))
      expect(values(onValueChange)).toEqual(['bug'])
      expect(details(onValueChange).reason).toBe('pointer')
      expect(selected()).toEqual(['bug'])
      await user.click(text('urgent'))
      expect(selected()).toEqual(['urgent'])
    })

    it('Space toggles the selection, reason keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Filters rootProps={{ ...MULTIPLE, onValueChange }} />)

      await user.tab()
      await user.keyboard(' ')
      expect(values(onValueChange)).toEqual([['open']])
      expect(details(onValueChange).reason).toBe('keyboard')
      await user.keyboard('{ArrowRight} ')
      expect(selected()).toEqual(['open', 'bug'])
      await user.keyboard(' ')
      expect(selected()).toEqual(['open'])
    })

    it('Ctrl+A selects every enabled tag when multiple', async () => {
      const { user } = await render(
        <Filters rootProps={MULTIPLE} options={{ tagProps: { docs: { disabled: true } } }} />,
      )

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(selected()).toEqual(['open', 'bug', 'urgent'])
    })

    it('does not select when not selectable', async () => {
      const { user } = await render(<Filters />)

      await user.click(text('bug'))
      await user.keyboard(' ')
      expect(group().querySelectorAll('[data-selected]')).toHaveLength(0)
    })

    it('never selects a disabled tag', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Filters
          rootProps={{ selectable: true, onValueChange }}
          options={{ tagProps: { bug: { disabled: true } } }}
        />,
      )

      await user.click(text('bug'))
      await focus(tag('bug'))
      await user.keyboard(' ')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('disallowEmptySelection keeps the last selected tag', async () => {
      const { user } = await render(
        <Filters
          rootProps={{ ...MULTIPLE, defaultValue: ['bug'], disallowEmptySelection: true }}
        />,
      )

      await user.click(text('bug'))
      expect(selected()).toEqual(['bug'])
    })

    it('follows a controlled value', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Filters rootProps={{ selectable: true, value: 'bug', onValueChange }} />,
      )

      await user.click(text('open'))
      expect(values(onValueChange)).toEqual(['open'])
      expect(selected()).toEqual(['bug'])
      await setProps({ rootProps: { selectable: true, value: 'docs', onValueChange } })
      expect(selected()).toEqual(['docs'])
    })

    it('matches object values with isItemEqualToValue', async () => {
      await render(
        <TagGroup.Root
          aria-label="People"
          selectable
          defaultValue={{ id: 2 }}
          isItemEqualToValue={(item: { id: number }, value: { id: number }) => item.id === value.id}
        >
          {[1, 2].map((id) => (
            <TagGroup.Tag key={id} value={{ id }} data-testid={`tag-${id}`}>
              <TagGroup.TagContent>
                <TagGroup.TagText>{`Person ${id}`}</TagGroup.TagText>
              </TagGroup.TagContent>
            </TagGroup.Tag>
          ))}
        </TagGroup.Root>,
      )

      expect(tag('2')).toHaveAttribute('aria-selected', 'true')
      expect(tag('1')).toHaveAttribute('aria-selected', 'false')
    })
  })

  describe('prop: onAction', () => {
    it('Enter calls onAction on the tag', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Filters rootProps={{ selectable: true }} options={{ tagProps: { bug: { onAction } } }} />,
      )

      await focus(tag('bug'))
      await user.keyboard('{Enter}')
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual([])
    })

    it.each([
      { name: 'selectOnPress={false}', rootProps: { selectable: true, selectOnPress: false } },
      { name: 'a group that is not selectable', rootProps: {} },
    ])('a press calls onAction with $name', async ({ rootProps }) => {
      const onAction = vi.fn()
      const { user } = await render(
        <Filters rootProps={rootProps} options={{ tagProps: { bug: { onAction } } }} />,
      )

      await user.click(text('bug'))
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(selected()).toEqual([])
    })

    it('a press selects and does not call onAction when selectOnPress', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Filters rootProps={{ selectable: true }} options={{ tagProps: { bug: { onAction } } }} />,
      )

      await user.click(text('bug'))
      expect(onAction).not.toHaveBeenCalled()
      expect(selected()).toEqual(['bug'])
    })

    it('does not call onAction on a disabled tag', async () => {
      const onAction = vi.fn()
      const { user } = await render(
        <Filters options={{ tagProps: { bug: { onAction, disabled: true } } }} />,
      )

      await focus(tag('bug'))
      await user.keyboard('{Enter}')
      await user.click(text('bug'))
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('keyboard', () => {
    it('Right and Left move through the tags and stop at the ends', async () => {
      const { user } = await render(<Filters />)

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(tag('open')).toHaveFocus()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(tag('urgent')).toHaveFocus()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(tag('docs')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(tag('urgent')).toHaveFocus()
    })

    it('loopFocus wraps at the ends', async () => {
      const { user } = await render(<Filters rootProps={{ loopFocus: true }} />)

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(tag('docs')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(tag('open')).toHaveFocus()
    })

    it('Ctrl+Home and Ctrl+End go to the first and the last tag', async () => {
      const { user } = await render(<Filters />)

      await focus(tag('bug'))
      await user.keyboard('{Control>}{End}{/Control}')
      expect(tag('docs')).toHaveFocus()
      await user.keyboard('{Control>}{Home}{/Control}')
      expect(tag('open')).toHaveFocus()
    })

    it('moves onto disabled tags', async () => {
      const { user } = await render(<Filters options={{ tagProps: { bug: { disabled: true } } }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(tag('bug')).toHaveFocus()
    })

    it('typeahead focuses the next tag whose text starts with the typed characters', async () => {
      const { user } = await render(<Filters />)

      await user.tab()
      await user.keyboard('u')
      expect(tag('urgent')).toHaveFocus()
      await wait(800)
      await user.keyboard('d')
      expect(tag('docs')).toHaveFocus()
    })

    it('Tab from a tag reaches its TagRemove, then leaves the group', async () => {
      const { user } = await render(<Filters before rootProps={{ onRemove: vi.fn() }} />)

      await user.tab()
      expect(button('Before')).toHaveFocus()
      await user.tab()
      expect(tag('open')).toHaveFocus()
      await user.tab()
      expect(remove('open')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it("Shift+Tab into the group lands on the tab stop tag, not on the last tag's TagRemove", async () => {
      const { user } = await render(<Filters rootProps={{ onRemove: vi.fn() }} />)

      await focus(tag('bug'))
      await user.click(button('After'))
      await user.tab({ shift: true })
      expect(tag('bug')).toHaveFocus()
    })

    it('a disabled Root has no tab stop', async () => {
      const { user } = await render(<Filters before rootProps={{ disabled: true }} />)

      FILTERS.forEach((value) => {
        expect(tag(value)).not.toHaveAttribute('tabindex')
      })
      expect(group()).toHaveAttribute('aria-disabled', 'true')
      await user.tab()
      expect(button('Before')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })
  })

  describe('moves', () => {
    it('Ctrl+X then Ctrl+V on a target calls onItemMove, reason keyboard', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Filters rootProps={{ allowMove: true, onItemMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      expect(tag('open')).toHaveAttribute('data-moving')
      expect(group()).toHaveAttribute('data-moving')
      await user.keyboard('{ArrowRight}{ArrowRight}{Control>}v{/Control}')
      expect(values(onItemMove)).toEqual([{ items: ['open'], target: 'urgent', position: 'after' }])
      expect(details(onItemMove).reason).toBe('keyboard')
      expect(tags()).toEqual(['bug', 'urgent', 'open', 'docs'])
      expect(group()).not.toHaveAttribute('data-moving')
    })

    it('canMove refuses a move', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(
        <Filters rootProps={{ allowMove: true, canMove: () => false, onItemMove }} />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowRight}{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })

    it('Escape cancels a pending move', async () => {
      const onItemMove = vi.fn()
      const { user } = await render(<Filters rootProps={{ allowMove: true, onItemMove }} />)

      await user.tab()
      await user.keyboard('{Control>}x{/Control}')
      expect(group()).toHaveAttribute('data-moving')
      await user.keyboard('{Escape}')
      expect(group()).not.toHaveAttribute('data-moving')
      await user.keyboard('{ArrowRight}{Control>}v{/Control}')
      expect(onItemMove).not.toHaveBeenCalled()
    })
  })

  describe('announcements', () => {
    it('announces one tag removed', async () => {
      const { user } = await render(<Filters rootProps={{ onRemove: vi.fn() }} />)

      await focus(tag('bug'))
      await user.keyboard('{Delete}')
      await waitFor(() => {
        expect(announced()).toBe('Bug removed')
      })
    })

    it('announces the count of several tags removed', async () => {
      const { user } = await render(
        <Filters rootProps={{ ...MULTIPLE, defaultValue: ['open', 'bug'], onRemove: vi.fn() }} />,
      )

      await focus(tag('bug'))
      await user.keyboard('{Delete}')
      await waitFor(() => {
        expect(announced()).toBe('2 tags removed')
      })
    })

    it('uses the Tag label as the name', async () => {
      const { user } = await render(
        <Filters
          rootProps={{ onRemove: vi.fn() }}
          options={{ tagProps: { bug: { label: 'Bug label' } } }}
        />,
      )

      await focus(tag('bug'))
      await user.keyboard('{Delete}')
      await waitFor(() => {
        expect(announced()).toBe('Bug label removed')
      })
    })

    it('announces a selection', async () => {
      const { user } = await render(<Filters rootProps={{ selectable: true }} />)

      await user.click(text('bug'))
      await waitFor(() => {
        expect(announced()).toBe('Bug selected')
      })
    })

    it('announces a move', async () => {
      const { user } = await render(
        <Filters rootProps={{ allowMove: true, onItemMove: vi.fn() }} />,
      )

      await user.tab()
      await user.keyboard('{Control>}x{/Control}{ArrowRight}{Control>}v{/Control}')
      await waitFor(() => {
        expect(announced()).toBe('Open moved after Bug')
      })
    })

    it('replaces a text through labels', async () => {
      const { user } = await render(
        <Filters rootProps={{ onRemove: vi.fn(), labels: { removed: '{name} gone' } }} />,
      )

      await focus(tag('bug'))
      await user.keyboard('{Delete}')
      await waitFor(() => {
        expect(announced()).toBe('Bug gone')
      })
    })

    it('is silent for a controlled selection change made while focus is outside', async () => {
      const { user, setProps } = await render(
        <Filters rootProps={{ selectable: true, value: 'bug' }} />,
      )

      await user.click(button('After'))
      await setProps({ rootProps: { selectable: true, value: 'docs' } })
      expect(selected()).toEqual(['docs'])
      await settle()
      expect(announced()).toBe('')
    })
  })

  describe('server rendering', () => {
    it('the server markup has tabindex="0" on the first enabled tag', async () => {
      await renderToString(<Filters options={{ tagProps: { open: { disabled: true } } }} />)

      expect(tag('bug')).toHaveAttribute('tabindex', '0')
      expect(tag('open')).not.toHaveAttribute('tabindex', '0')
    })
  })

  describe('development warnings', () => {
    it('does not warn for a named group without TagRemove and no onRemove', async () => {
      await expect(async () => {
        await render(<Filters />)
        await wait(20)
      }).not.toWarnDev()
    })

    it('does not warn for a named group with onRemove', async () => {
      await expect(async () => {
        await render(<Filters rootProps={{ onRemove: vi.fn() }} />)
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns when the group has no accessible name', async () => {
      await expect(async () => {
        await render(
          <TagGroup.Root onRemove={() => {}}>
            {renderTags(['open'], { remove: false })}
          </TagGroup.Root>,
        )
        await wait(20)
      }).toWarnDev('TagGroup')
    })

    it('warns for a TagRemove without onRemove', async () => {
      await expect(async () => {
        await render(<Filters options={{ remove: true }} />)
        await wait(20)
      }).toWarnDev('onRemove')
    })

    it('warns for two tags with equal values', async () => {
      await expect(async () => {
        await render(
          <TagGroup.Root aria-label="Filters">
            {renderTags(['open'], { remove: false })}
            <TagGroup.Tag value="open">
              <TagGroup.TagContent>
                <TagGroup.TagText>Open again</TagGroup.TagText>
              </TagGroup.TagContent>
            </TagGroup.Tag>
          </TagGroup.Root>,
        )
        await wait(20)
      }).toWarnDev('TagGroup')
    })
  })
})
