import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act } from '@mui/internal-test-utils'
import {
  ANNOUNCE,
  Basic,
  Controlled,
  InFieldset,
  InForm,
  LINES,
  Repeater,
  Rtl,
  Teams,
  announced,
  commit,
  description,
  el,
  entries,
  focus,
  idsOf,
  input,
  list,
  order,
  perform,
  ported,
  press,
  query,
  realWait,
  reasons,
  root,
  said,
  statusRegion,
  type,
  values,
} from './fixtures'

describe.skipIf(!ported)('<Repeater />', () => {
  const { render, renderToString } = createRenderer()

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const key = async (element: HTMLElement, name: string, init: KeyboardEventInit = {}) => {
    await act(async () => {
      element.focus()
      element.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
      )
    })
    await commit()
  }

  describe('rows', () => {
    it('renders a list with one row for each item, the field names and the button names', async () => {
      await render(<Basic />)

      expect(list().tagName).toBe('UL')
      expect(list()).toHaveAttribute('role', 'list')
      expect(order()).toEqual(['a', 'b', 'c'])
      expect(el('item-b')).toHaveAttribute('data-index', '1')
      expect(input('price-b').name).toBe('lines.1.price')
      expect(el('remove-b')).toHaveAccessibleName('Remove item 2')
      expect(el('handle-b')).toHaveAccessibleName('Reorder item 2')
      expect(el('previous-b')).toHaveAccessibleName('Move item 2 up')
      expect(el('add')).toHaveAttribute('type', 'button')
      expect(el('remove-a')).toHaveAttribute('type', 'button')
      expect(query('undo')).toBe(null)
    })

    it('names the rows with itemToStringLabel', async () => {
      await render(
        <Basic rootProps={{ itemToStringLabel: (line: { id: string }) => `line ${line.id}` }} />,
      )

      expect(el('remove-c')).toHaveAccessibleName('Remove line c')
      expect(el('handle-c')).toHaveAccessibleName('Reorder line c')
    })

    it('names the fields from the index alone without a name', async () => {
      await render(<Basic rootProps={{ name: undefined }} />)

      expect(input('price-c').name).toBe('2.price')
    })

    it('composes the names of a nested Repeater', async () => {
      await render(<Basic nested />)

      expect(input('price-b-tax').name).toBe('lines.1.taxes.0.price')
      await press(el('remove-a'))
      expect(input('price-b-tax').name).toBe('lines.0.taxes.0.price')
    })

    it('uses labels in place of the default texts', async () => {
      await render(<Basic rootProps={{ labels: { remove: 'Delete {name}' } }} />)

      expect(el('remove-a')).toHaveAccessibleName('Delete item 1')
      expect(el('handle-a')).toHaveAccessibleName('Reorder item 1')
    })

    it('tells two rows with equal content apart by their keys', async () => {
      await render(
        <Basic
          defaultValue={[
            { id: 'a', name: 'same' },
            { id: 'b', name: 'same' },
          ]}
        />,
      )
      await type('price-b', 'second')

      await press(el('remove-a'))

      expect(order()).toEqual(['b'])
      expect(input('price-b').value).toBe('second')
    })

    it('tells the keys 1 and "1" apart', async () => {
      const getItemKey = (line: { id: string }) => (line.id === 'a' ? 1 : line.id === 'b' ? '1' : 2)
      await render(<Basic rootProps={{ getItemKey }} />)
      await type('price-a', 'first')
      await type('price-b', 'second')

      await press(el('next-a'))

      expect(order()).toEqual(['b', 'a', 'c'])
      expect(input('price-a').value).toBe('first')
      expect(input('price-b').value).toBe('second')
    })

    it('shows the content of a frozen item that replaced one', async () => {
      const remote: { current: any } = { current: null }
      const line = (name: string) => Object.freeze({ id: 'a', name })
      await render(<Controlled remote={remote} initial={[line('before')]} />)
      const field = input('price-a')
      expect(el('name-a')).toHaveTextContent('before')

      await perform(() => remote.current([line('after')]))
      await commit()

      expect(el('name-a')).toHaveTextContent('after')
      expect(input('price-a')).toBe(field)
    })

    it('marks an empty Repeater', async () => {
      await render(<Basic defaultValue={[]} />)

      expect(root()).toHaveAttribute('data-empty')
      expect(list()).toHaveAttribute('data-empty')
      expect(root()).not.toHaveAttribute('data-at-min')
      await press(el('add'))
      expect(root()).not.toHaveAttribute('data-empty')
    })
  })

  describe('add', () => {
    it('appends a new item, reports it and focuses its first field', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      await press(el('add'))

      expect(order()).toEqual(['a', 'b', 'c', 'new1'])
      expect(reasons(onValueChange)).toEqual(['trigger-press'])
      expect(onValueChange.mock.calls[0][1]).toMatchObject({
        item: { id: 'new1' },
        from: -1,
        to: 3,
      })
      expect(input('price-new1').name).toBe('lines.3.price')
      expect(document.activeElement).toBe(input('price-new1'))
    })

    it('focuses the first field, not the Handle before it, and announces nothing', async () => {
      await render(<Basic />)

      await press(el('add'))

      expect(document.activeElement).not.toBe(el('handle-new1'))
      expect(await said()).toBe('')
    })

    it('focuses the Item of a row without a control', async () => {
      await render(<Basic fields="none" handles={false} moveButtons={false} />)

      await press(el('add'))

      expect(document.activeElement).toBe(el('item-new1'))
      expect(el('item-new1')).toHaveAttribute('tabindex', '-1')
    })

    it('adds nothing when the change is canceled', async () => {
      await render(<Basic rootProps={{ onValueChange: (_: unknown, d: any) => d.cancel() }} />)

      await press(el('add'))

      expect(order()).toEqual(['a', 'b', 'c'])
      expect(document.activeElement).toBe(el('add'))
    })

    it('does nothing at max, keeps the focus and is described by the limit', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ max: 3, onValueChange }} />)

      expect(el('add')).toHaveAttribute('aria-disabled', 'true')
      expect(el('add')).not.toHaveAttribute('disabled')
      expect(root()).toHaveAttribute('data-at-max')
      expect(description(el('add'))).toBe('Limit of 3 reached')
      await press(el('add'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(['a', 'b', 'c'])
      expect(document.activeElement).toBe(el('add'))
    })

    it('has no limit text below max', async () => {
      await render(<Basic rootProps={{ max: 4 }} />)

      expect(el('add')).not.toHaveAttribute('aria-disabled', 'true')
      expect(root()).not.toHaveAttribute('data-at-max')
      expect(description(el('add'))).toBe('')
    })
  })

  describe('remove', () => {
    it.each([
      { name: 'the next row for a middle one', remove: 'b', focused: 'c' },
      { name: 'the previous row for the last one', remove: 'c', focused: 'b' },
      { name: 'the next row for the first one', remove: 'a', focused: 'b' },
    ])('focuses the first field of $name', async ({ remove, focused }) => {
      await render(<Basic />)
      await focus(el(`remove-${remove}`))
      expect(document.activeElement).toBe(el(`remove-${remove}`))

      await press(el(`remove-${remove}`))

      expect(order()).toEqual(LINES.map((line) => line.id).filter((id) => id !== remove))
      expect(document.activeElement).toBe(input(`price-${focused}`))
    })

    it('focuses Add after the only row', async () => {
      await render(<Basic defaultValue={[{ id: 'a' }]} />)

      await press(el('remove-a'))

      expect(order()).toEqual([])
      expect(document.activeElement).toBe(el('add'))
    })

    it('focuses the Root after the only row when there is no Add', async () => {
      await render(<Basic defaultValue={[{ id: 'a' }]} add={false} />)

      await press(el('remove-a'))

      expect(document.activeElement).toBe(root())
    })

    it('never focuses the Remove button of the next row', async () => {
      await render(<Basic fields="none" handles={false} moveButtons={false} />)

      await press(el('remove-a'))

      expect(document.activeElement).toBe(el('add'))
    })

    it('reports the item and its place', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      await press(el('remove-b'))

      expect(idsOf(values(onValueChange)[0])).toEqual(['a', 'c'])
      expect(reasons(onValueChange)).toEqual(['item-remove-press'])
      expect(onValueChange.mock.calls[0][1]).toMatchObject({ item: { id: 'b' }, from: 1, to: -1 })
    })

    it('keeps the row, the focus and no Undo when the change is canceled', async () => {
      await render(<Basic rootProps={{ onValueChange: (_: unknown, d: any) => d.cancel() }} />)

      await press(el('remove-b'))

      expect(order()).toEqual(['a', 'b', 'c'])
      expect(document.activeElement).toBe(el('remove-b'))
      expect(query('undo')).toBe(null)
      expect(await said()).toBe('')
    })

    it('does nothing at min, keeps the focus and is described by the limit', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ min: 3, onValueChange }} />)

      expect(el('remove-a')).toHaveAttribute('aria-disabled', 'true')
      expect(el('remove-a')).not.toHaveAttribute('disabled')
      expect(root()).toHaveAttribute('data-at-min')
      expect(description(el('remove-a'))).toContain('At least 3 required')
      await press(el('remove-a'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(['a', 'b', 'c'])
      expect(document.activeElement).toBe(el('remove-a'))
    })

    it('does nothing while Remove is disabled, and removes with a sibling that is not', async () => {
      await render(<Basic removeProps={(line) => ({ disabled: line.id === 'a' })} />)

      await press(el('remove-a'))
      expect(order()).toEqual(['a', 'b', 'c'])
      await press(el('remove-b'))
      expect(order()).toEqual(['a', 'c'])
    })

    it('says which row left, how many are left and that it can be undone', async () => {
      await render(<Basic />)

      await press(el('remove-b'))

      expect(await said()).toBe('item 2 removed, 2 left. Undo is available.')
    })

    it('does not speak of Undo without the part', async () => {
      await render(<Basic undo={false} />)

      await press(el('remove-b'))

      expect(await said()).toBe('item 2 removed, 2 left.')
    })

    it('says nothing when the label is empty', async () => {
      await render(<Basic rootProps={{ labels: { removed: '' } }} />)

      await press(el('remove-b'))

      expect(await said()).toBe('')
    })

    it('writes the message once', async () => {
      await render(<Basic />)
      const written: string[] = []
      const observer = new MutationObserver(() => written.push(announced()))
      observer.observe(statusRegion(), { childList: true, characterData: true, subtree: true })

      await press(el('remove-b'))
      await realWait(ANNOUNCE * 2)
      observer.disconnect()

      expect(written).toEqual(['item 2 removed, 2 left. Undo is available.'])
    })
  })

  describe('undo', () => {
    it('brings the row back with what was typed, focused and announced', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await type('price-b', 'typed')
      const row = el('item-b')
      const field = input('price-b')

      await press(el('remove-b'))
      expect(row).toHaveAttribute('data-removed')
      expect(row).toHaveAttribute('hidden')
      expect(row).toHaveAttribute('inert')
      expect(field).toBeDisabled()
      expect(field).not.toHaveAttribute('name')
      await press(el('undo'))

      expect(order()).toEqual(['a', 'b', 'c'])
      expect(input('price-b')).toBe(field)
      expect(field.value).toBe('typed')
      expect(field).toBeEnabled()
      expect(field.name).toBe('lines.1.price')
      expect(document.activeElement).toBe(field)
      expect(query('undo')).toBe(null)
      expect(onValueChange.mock.calls[1][1]).toMatchObject({
        reason: 'undo-press',
        from: -1,
        to: 1,
      })
      expect(await said()).toBe('item 2 restored, position 2 of 3')
    })

    it('holds only the last removal', async () => {
      await render(<Basic />)

      await press(el('remove-a'))
      await press(el('remove-b'))
      expect(query('item-a')).toBe(null)
      await press(el('undo'))

      expect(order()).toEqual(['b', 'c'])
    })

    it('keeps Undo when it is canceled', async () => {
      await render(
        <Basic
          rootProps={{
            onValueChange: (_: unknown, d: any) => {
              if (d.reason === 'undo-press') d.cancel()
            },
          }}
        />,
      )
      await press(el('remove-b'))

      await press(el('undo'))

      expect(order()).toEqual(['a', 'c'])
      expect(query('undo')).not.toBe(null)
    })

    it.each([
      { name: 'an add', act: () => press(el('add')) },
      { name: 'a move', act: () => press(el('next-a')) },
      {
        name: 'a submit',
        act: async () => {
          await perform(() => (el('form') as HTMLFormElement).requestSubmit())
          await commit()
        },
      },
      { name: 'a reset', act: () => press(el('reset')) },
    ])('is given up by $name', async ({ act: change }) => {
      await render(<InForm onFormSubmit={() => {}} />)
      await type('price-a', '1')
      await type('price-c', '3')
      await press(el('remove-b'))
      expect(query('undo')).not.toBe(null)
      expect(query('item-b')).not.toBe(null)

      await change()

      expect(query('undo')).toBe(null)
      if (!order().includes('b')) expect(query('item-b')).toBe(null)
    })

    it('leaves the typed rows of the first value after a reset', async () => {
      await render(<InForm />)
      await press(el('remove-b'))

      await press(el('reset'))

      expect(order()).toEqual(['a', 'b', 'c'])
      expect(input('price-b')).toBeEnabled()
    })
  })

  describe('move', () => {
    it('moves a row with a MoveButton, keeps its value and renames the fields', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await type('price-a', 'first')

      await press(el('next-a'))

      expect(order()).toEqual(['b', 'a', 'c'])
      expect(input('price-a').value).toBe('first')
      expect(input('price-a').name).toBe('lines.1.price')
      expect(input('price-b').name).toBe('lines.0.price')
      expect(document.activeElement).toBe(el('next-a'))
      expect(onValueChange.mock.calls[0][1]).toMatchObject({
        reason: 'trigger-press',
        from: 0,
        to: 1,
      })
      expect(await said()).toBe('item 1 moved to position 2 of 3')
    })

    it('moves a row with Alt and an arrow on the Handle and keeps focus there', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      await key(el('handle-c'), 'ArrowUp', { altKey: true })

      expect(order()).toEqual(['a', 'c', 'b'])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(document.activeElement).toBe(el('handle-c'))
    })

    it('mirrors the arrows of a horizontal Repeater in a right-to-left layout', async () => {
      await render(<Rtl />)

      await key(el('handle-a'), 'Enter')
      await key(el('handle-a'), 'ArrowLeft')
      await key(el('handle-a'), 'Enter')

      expect(order()).toEqual(['b', 'a', 'c'])
    })

    it('respects canMove', async () => {
      await render(<Basic rootProps={{ canMove: ({ to }: { to: number }) => to !== 0 }} />)

      expect(el('previous-b')).toHaveAttribute('aria-disabled', 'true')
      await press(el('previous-b'))
      expect(order()).toEqual(['a', 'b', 'c'])
      await press(el('next-b'))
      expect(order()).toEqual(['a', 'c', 'b'])
    })
  })

  describe('disabled and readOnly', () => {
    it.each([
      { name: 'disabled', rootProps: { disabled: true }, disabled: true },
      { name: 'readOnly', rootProps: { readOnly: true }, disabled: false },
    ])('changes nothing while $name', async ({ rootProps, disabled }) => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ ...rootProps, onValueChange }} />)

      expect(el('add')).toHaveAttribute('aria-disabled', 'true')
      expect(el('remove-a')).toHaveAttribute('aria-disabled', 'true')
      expect(root().hasAttribute('data-disabled')).toBe(disabled)
      expect(root().hasAttribute('data-readonly')).toBe(!disabled)
      await press(el('add'))
      await press(el('remove-a'))
      await press(el('next-a'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(['a', 'b', 'c'])
    })

    it('is disabled by a disabled Fieldset around it, and not by an enabled one', async () => {
      const view = await render(<InFieldset />)

      expect(root()).toHaveAttribute('data-disabled')
      await press(el('remove-a'))
      expect(order()).toEqual(['a', 'b', 'c'])
      await view.setProps({ disabled: false })
      await press(el('remove-a'))
      expect(order()).toEqual(['b', 'c'])
    })
  })

  describe('actionsRef', () => {
    it('adds at an index without moving focus and announces it', async () => {
      const actionsRef = React.createRef<any>()
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ actionsRef, onValueChange }} />)
      await focus(el('outside'))

      await perform(() => expect(actionsRef.current.add({ id: 'x' }, 1)).toBe(true))
      await commit()

      expect(order()).toEqual(['a', 'x', 'b', 'c'])
      expect(document.activeElement).toBe(el('outside'))
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
      expect(await said()).toBe('item 2 added, position 2 of 4')
    })

    it('removes, moves and undoes by key', async () => {
      const actionsRef = React.createRef<any>()
      await render(<Basic rootProps={{ actionsRef }} />)

      await perform(() => expect(actionsRef.current.remove('b')).toBe(true))
      await commit()
      expect(order()).toEqual(['a', 'c'])
      await perform(() => expect(actionsRef.current.undo()).toBe(true))
      await commit()
      expect(order()).toEqual(['a', 'b', 'c'])
      await perform(() => expect(actionsRef.current.move('c', 0)).toBe(true))
      await commit()
      expect(order()).toEqual(['c', 'a', 'b'])
    })

    it.each([
      { name: 'add at max', rootProps: { max: 3 }, run: (a: any) => a.add() },
      { name: 'remove at min', rootProps: { min: 3 }, run: (a: any) => a.remove('a') },
      { name: 'remove of no row', rootProps: {}, run: (a: any) => a.remove('zz') },
      { name: 'undo of nothing', rootProps: {}, run: (a: any) => a.undo() },
      { name: 'add while readOnly', rootProps: { readOnly: true }, run: (a: any) => a.add() },
    ])('returns false for $name', async ({ rootProps, run }) => {
      const actionsRef = React.createRef<any>()
      await render(<Basic rootProps={{ ...rootProps, actionsRef }} />)

      let result: boolean | undefined
      await perform(() => {
        result = run(actionsRef.current)
      })
      await commit()

      expect(result).toBe(false)
      expect(order()).toEqual(['a', 'b', 'c'])
    })
  })

  describe('controlled', () => {
    it('keeps the row while the value is not changed', async () => {
      await render(<Controlled frozen />)

      await press(el('remove-b'))

      expect(order()).toEqual(['a', 'b', 'c'])
      expect(el('item-b')).not.toHaveAttribute('hidden')
      expect(query('undo')).toBe(null)
    })

    it('removes and undoes with a value the app holds', async () => {
      await render(<Controlled />)
      await type('price-b', 'typed')

      await press(el('remove-b'))
      expect(order()).toEqual(['a', 'c'])
      await press(el('undo'))

      expect(order()).toEqual(['a', 'b', 'c'])
      expect(input('price-b').value).toBe('typed')
    })

    it('says nothing of a removal and an undo the value does not take', async () => {
      const remote: { current: any } = { current: null }
      await render(<Controlled frozen remote={remote} />)

      await press(el('remove-b'))
      expect(await said()).toBe('')
      await perform(() => remote.current([{ id: 'a' }, { id: 'c' }]))
      await commit()
      expect(await said()).toBe('item 2 removed, 2 left. Undo is available.')
      await press(el('undo'))

      expect(order()).toEqual(['a', 'c'])
      expect(await said()).not.toContain('restored')
    })

    it('focuses the row that was asked for when the value takes it later', async () => {
      const remote: { current: any } = { current: null }
      const onValueChange = vi.fn()
      await render(<Controlled frozen remote={remote} onValueChange={onValueChange} />)

      await press(el('add'))
      expect(document.activeElement).toBe(el('add'))
      await perform(() => remote.current(onValueChange.mock.calls[0][0]))
      await commit()

      expect(document.activeElement).toBe(input('price-new1'))
    })

    it('moves focus when a value from outside takes the focused row away', async () => {
      const remote: { current: any } = { current: null }
      await render(<Controlled remote={remote} />)
      await focus(input('price-b'))

      await perform(() => remote.current([{ id: 'a' }, { id: 'c' }]))
      await commit()

      expect(document.activeElement).toBe(input('price-c'))
    })

    it('leaves focus where it is when another row is taken away', async () => {
      const remote: { current: any } = { current: null }
      await render(<Controlled remote={remote} />)
      await focus(input('price-a'))

      await perform(() => remote.current([{ id: 'a' }, { id: 'c' }]))
      await commit()

      expect(document.activeElement).toBe(input('price-a'))
    })
  })

  describe('Form', () => {
    it('keeps what was typed and the dirty state with the row', async () => {
      await render(<InForm />)
      await type('price-c', '30')
      expect(input('price-c')).toHaveAttribute('data-dirty')

      await press(el('remove-a'))
      await press(el('previous-c'))

      expect(order()).toEqual(['c', 'b'])
      expect(input('price-c').value).toBe('30')
      expect(input('price-c')).toHaveAttribute('data-dirty')
      expect(input('price-b')).not.toHaveAttribute('data-dirty')
    })

    it.each([
      { name: 'a removal of an earlier row', act: () => press(el('remove-a')), after: '0' },
      { name: 'a move', act: () => press(el('previous-b')), after: '0' },
    ])('keeps an error with its row through $name', async ({ act: change, after }) => {
      await render(<InForm errors={{ 'lines.1.price': 'Too high' }} />)
      expect(el('error-b')).toHaveTextContent('Too high')

      await change()

      expect(input('price-b').name).toBe(`lines.${after}.price`)
      expect(el('error-b')).toHaveTextContent('Too high')
      expect(input('price-b')).toHaveAttribute('aria-invalid', 'true')
      for (const other of order().filter((id) => id !== 'b')) {
        expect(input(`price-${other}`)).not.toHaveAttribute('aria-invalid')
      }
    })

    it.each([
      { name: 'moved', act: () => press(el('previous-b')), errors: { b: 'B', a: '' } },
      { name: 'removed', act: () => press(el('remove-a')), errors: { b: 'B' } },
    ])(
      'gives an error of a pending submit to the row it sent once a row was $name',
      async ({ act: change, errors }) => {
        let answer!: (result: unknown) => void
        const submitAction = vi.fn(
          () =>
            new Promise((resolve) => {
              answer = resolve
            }),
        )
        await render(<InForm submitAction={submitAction} defaultValue={LINES.slice(0, 2)} />)
        await type('price-a', '1')
        await type('price-b', '2')
        await perform(() => (el('form') as HTMLFormElement).requestSubmit())
        await commit()
        expect(submitAction).toHaveBeenCalledTimes(1)

        await change()
        await perform(() => answer({ errors: { 'lines.1.price': 'B' } }))
        await commit()

        expect(input('price-b').name).toBe('lines.0.price')
        for (const [id, text] of Object.entries(errors)) {
          expect(query(`error-${id}`)?.textContent ?? '').toBe(text)
        }
      },
    )

    it('keeps the errors of nested rows that change with the rows around them', async () => {
      const remote: { current: any } = { current: null }
      const errors = {
        'teams.0.members.0.email': 'A1',
        'teams.0.members.1.email': 'A2',
        'teams.1.members.0.email': 'B1',
        'teams.1.members.1.email': 'B2',
      }
      await render(<Teams remote={remote} errors={errors} />)
      expect(el('error-a1')).toHaveTextContent('A1')

      await perform(() =>
        remote.current([
          { id: 'b', members: [{ id: 'b1' }, { id: 'b2' }] },
          { id: 'a', members: [{ id: 'a2' }, { id: 'a1' }] },
        ]),
      )
      await commit()

      expect(input('email-a2').name).toBe('teams.1.members.0.email')
      for (const id of ['a1', 'a2', 'b1', 'b2']) {
        expect(el(`error-${id}`)).toHaveTextContent(id.toUpperCase())
      }
    })

    it('leaves the radios a reset cleared when rows move later', async () => {
      const remote: { current: any } = { current: null }
      await render(<InForm radios controlled remote={remote} />)
      await press(el('goods-a'))
      expect(input('goods-a').checked).toBe(true)

      await press(el('reset'))
      await perform(() => remote.current([{ id: 'b' }, { id: 'a' }, { id: 'c' }]))
      await commit()

      expect(input('goods-a').name).toBe('lines.1.kind')
      expect(input('goods-a').checked).toBe(false)
    })

    it('submits the new indexes and leaves out a removed row, also an empty required one', async () => {
      const onFormSubmit = vi.fn()
      await render(<InForm onFormSubmit={onFormSubmit} />)
      await type('price-a', '10')
      await type('price-c', '30')
      await press(el('remove-b'))

      expect(entries()).toEqual(['lines.0.price=10', 'lines.1.price=30'])
      await perform(() => (el('form') as HTMLFormElement).requestSubmit())
      await commit()

      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({
        'lines.0.price': '10',
        'lines.1.price': '30',
      })
    })

    it('disables the native controls of a removed row until it is brought back', async () => {
      await render(<InForm radios />)
      await press(el('service-b'))

      await press(el('remove-b'))

      expect(input('service-b')).toBeDisabled()
      expect(entries().filter((entry) => entry.includes('kind'))).toEqual([])
      await press(el('undo'))
      expect(input('service-b')).toBeEnabled()
      expect(entries()).toContain('lines.1.kind=service')
    })

    it('does not submit while a shown required field is empty', async () => {
      const onFormSubmit = vi.fn()
      await render(<InForm onFormSubmit={onFormSubmit} />)
      await type('price-a', '10')
      await type('price-c', '30')

      await perform(() => (el('form') as HTMLFormElement).requestSubmit())
      await commit()

      expect(onFormSubmit).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'a move', act: () => press(el('next-a')) },
      { name: 'a removal of an earlier row', act: () => press(el('remove-a')) },
      {
        name: 'a removal and an undo',
        act: async () => {
          await press(el('remove-b'))
          await press(el('undo'))
        },
      },
    ])('keeps the radio choice of every row through $name', async ({ act: change }) => {
      await render(<InForm radios />)
      await press(el('goods-a'))
      await press(el('service-b'))
      await press(el('goods-c'))

      await change()

      expect(input('service-b').checked).toBe(true)
      expect(input('goods-b').checked).toBe(false)
      expect(input('goods-c').checked).toBe(true)
      if (order().includes('a')) expect(input('goods-a').checked).toBe(true)
    })
  })

  describe('server rendering', () => {
    it('renders the rows with their names and nothing to undo', async () => {
      const { container } = await renderToString(<Basic />)

      expect(container.querySelector('[data-testid="price-b"]')).toHaveAttribute(
        'name',
        'lines.1.price',
      )
      expect(container.querySelectorAll('li')).toHaveLength(3)
      expect(container.querySelector('[data-testid="undo"]')).toBe(null)
    })

    it('hydrates without an error and then adds', async () => {
      const error = vi.spyOn(console, 'error')
      const { hydrate } = await renderToString(<Basic />)

      await hydrate()
      await press(el('add'))

      expect(order()).toEqual(['a', 'b', 'c', 'new1'])
      expect(error).not.toHaveBeenCalled()
      // The harness removes the server container outside act, and Chromium blurs a removed focused element.
      await act(() => input('price-new1').blur())
    })
  })

  it('exports its parts', () => {
    expect(Object.keys(Repeater)).toEqual(
      expect.arrayContaining([
        'Root',
        'List',
        'Item',
        'Add',
        'Remove',
        'Handle',
        'MoveButton',
        'Undo',
      ]),
    )
  })
})
