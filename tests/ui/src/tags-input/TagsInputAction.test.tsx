import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@mui/internal-test-utils'
import { TagsInput } from '@base-ui/react/tags-input'
import { createRenderer } from '#test-utils'
import { deferred, describeActionContract, settle } from '../action-contract'
import {
  clear,
  edit,
  focus,
  input,
  pasteInto,
  queryTag,
  remove,
  renderTags,
  root,
  tag,
  tags,
  wait,
} from './fixtures'

/** The value, as the form submits it. */
const submitted = () =>
  new FormData(screen.getByTestId('form') as HTMLFormElement).getAll('topics') as string[]

/**
 * The app renders the tags from its own copy: the copy follows `onValueChange` and goes back to
 * the last saved tags in `onActionError`, or where the action fails when it has none. A
 * `controlled` value the action does not update keeps the saved tags.
 */
function Topics(props: {
  tags?: string[]
  rootProps?: Record<string, any>
  edit?: boolean
  controlled?: string[]
  update?: boolean
}) {
  const { rootProps = {}, tags: initial = [], update = true } = props
  const { onValueChange, valueChangeAction, onActionError, ...other } = rootProps
  const saved = React.useRef(initial)
  const [shown, setShown] = React.useState(initial)
  const action = (next: string[], details: any) => {
    const back = (error: unknown) => {
      if (!onActionError) setShown(saved.current)
      throw error
    }
    const result = valueChangeAction(next, details)
    if (typeof result?.then !== 'function') return result
    return result.then(() => {
      if (update) saved.current = next
      else setShown(saved.current)
    }, back)
  }
  const failed = (error: unknown, details: any) => {
    setShown(saved.current)
    onActionError(error, details)
  }
  const value = props.controlled ? { value: props.controlled } : { defaultValue: initial }
  return (
    <form data-testid="form">
      <TagsInput.Root
        data-testid="root"
        name="topics"
        {...value}
        onValueChange={(next: string[], details: any) => {
          onValueChange?.(next, details)
          if (!details.isCanceled) setShown(next)
        }}
        {...(valueChangeAction ? { valueChangeAction: action } : {})}
        {...(onActionError ? { onActionError: failed } : {})}
        {...other}
      >
        <TagsInput.List data-testid="list" aria-label="Topics">
          {renderTags(shown, { edit: props.edit })}
        </TagsInput.List>
        <TagsInput.Input data-testid="input" />
        <TagsInput.Clear data-testid="clear" aria-label="Clear all" />
      </TagsInput.Root>
      <button type="button">After</button>
    </form>
  )
}

function Controlled(props: { save: (value: string[]) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState<string[]>([])
  return (
    <Topics
      controlled={value}
      update={props.update}
      rootProps={{
        valueChangeAction: async (next: string[]) => {
          await props.save(next)
          if (props.update) setValue(next)
        },
      }}
    />
  )
}

function ControlledText(props: { rootProps: Record<string, any>; onText: (text: string) => void }) {
  const [text, setText] = React.useState('')
  const onInputValueChange = (next: string) => {
    setText(next)
    props.onText(next)
  }
  return <Topics rootProps={{ ...props.rootProps, inputValue: text, onInputValueChange }} />
}

const NAMES = ['react', 'vue', 'svelte']

async function add(user: any, text: string) {
  await user.click(input())
  await user.keyboard(`${text}{Enter}`)
}

describeActionContract({
  title: '<TagsInput.Root /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => <Topics rootProps={props} />,
  renderControlled: (props) => <Controlled {...props} />,
  press: (user, index) => add(user, NAMES[index]),
  root,
  shown: () => submitted().join(','),
  presses: [0, 1, 2],
  values: [['react'], ['react', 'vue'], ['react', 'vue', 'svelte']],
  shownAfter: ['react', 'react,vue', 'react,vue,svelte'],
  initial: '',
  blocked: { disabled: true },
})

/** An action whose runs settle by hand. */
function manual() {
  const runs = [deferred(), deferred(), deferred()]
  const valueChangeAction = vi.fn()
  const onActionError = vi.fn()
  valueChangeAction.mockImplementation(() => runs[valueChangeAction.mock.calls.length - 1].promise)
  return { runs, valueChangeAction, onActionError, rootProps: { valueChangeAction, onActionError } }
}

const valuesOf = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])

describe('<TagsInput.Root /> prop: valueChangeAction, the changes', () => {
  const { render } = createRenderer()

  it('runs once per change: an add, a removal, an edit and a clear', async () => {
    const action = vi.fn()
    const { user } = await render(
      <Topics
        tags={['react', 'vue']}
        edit
        rootProps={{ editable: true, valueChangeAction: action }}
      />,
    )

    await add(user, 'svelte')
    expect(valuesOf(action)).toEqual([['react', 'vue', 'svelte']])

    await user.click(remove('vue'))
    expect(valuesOf(action).slice(1)).toEqual([['react', 'svelte']])

    await focus(tag('react'))
    await user.keyboard('{Enter}')
    expect(edit('react')).toHaveFocus()
    await user.keyboard('angular{Enter}')
    expect(valuesOf(action).slice(2)).toEqual([['angular', 'svelte']])

    await user.click(clear())
    expect(valuesOf(action).slice(3)).toEqual([[]])
  })

  it('runs once for a paste that adds several tags', async () => {
    const { valueChangeAction, rootProps } = manual()
    await render(<Topics rootProps={rootProps} />)
    await focus(input())
    await pasteInto(input(), 'react, vue, svelte')
    expect(valuesOf(valueChangeAction)).toEqual([NAMES])
    expect(tags()).toEqual(NAMES)
  })

  it('does not run while typing or for a refused tag', async () => {
    const action = vi.fn()
    const onInputValueChange = vi.fn()
    const onTagReject = vi.fn()
    const { user } = await render(
      <Topics
        tags={['react']}
        rootProps={{ valueChangeAction: action, onInputValueChange, onTagReject }}
      />,
    )

    await user.click(input())
    await user.keyboard('react')
    expect(onInputValueChange).toHaveBeenCalled()
    expect(action).not.toHaveBeenCalled()

    await user.keyboard('{Enter}')
    expect(onTagReject).toHaveBeenCalledTimes(1)
    expect(action).not.toHaveBeenCalled()
  })

  it('computes a second change from the tags shown, and drops it when the first one fails', async () => {
    const { runs, valueChangeAction, onActionError, rootProps } = manual()
    const { user } = await render(<Topics tags={['react']} rootProps={rootProps} />)

    await add(user, 'vue')
    runs[0].resolve()
    await settle()
    await add(user, 'svelte')
    await add(user, 'angular')
    expect(valuesOf(valueChangeAction)).toEqual([
      ['react', 'vue'],
      ['react', 'vue', 'svelte'],
    ])
    expect(submitted()).toEqual(['react', 'vue', 'svelte', 'angular'])

    runs[1].reject(new Error('offline'))
    await settle()
    expect(submitted()).toEqual(['react', 'vue'])
    expect(tags()).toEqual(['react', 'vue'])
    expect(valueChangeAction).toHaveBeenCalledTimes(2)
    expect(onActionError).toHaveBeenCalledTimes(1)
  })

  it('marks the Root, the List, the Input and Clear with data-pending', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(<Topics tags={['react']} rootProps={rootProps} />)
    const parts = () => [root(), screen.getByTestId('list'), input(), clear()]
    const pending = () => parts().map((part) => part.hasAttribute('data-pending'))
    expect(pending()).toEqual([false, false, false, false])

    await add(user, 'vue')
    expect(pending()).toEqual([true, true, true, true])

    runs[0].resolve()
    await settle()
    expect(pending()).toEqual([false, false, false, false])
  })
})

describe('<TagsInput.Root /> prop: valueChangeAction, the typed text after a rollback', () => {
  const { render } = createRenderer()

  it('puts the text of the failed tag back into the empty Input', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(<Topics rootProps={rootProps} />)
    await add(user, 'react')
    expect(input()).toHaveValue('')

    runs[0].reject(new Error('offline'))
    await settle()
    expect(tags()).toEqual([])
    expect(input()).toHaveValue('react')
    expect(input()).toHaveFocus()
  })

  it('keeps text typed since', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(<Topics rootProps={rootProps} />)
    await add(user, 'react')
    await user.keyboard('vu')

    runs[0].reject(new Error('offline'))
    await settle()
    expect(input()).toHaveValue('vu')
  })

  it('leaves a controlled text to the app', async () => {
    const { runs, rootProps } = manual()
    const onText = vi.fn()
    const { user } = await render(<ControlledText rootProps={rootProps} onText={onText} />)
    await add(user, 'react')
    expect(tags()).toEqual(['react'])
    expect(input()).toHaveValue('')
    onText.mockClear()

    runs[0].reject(new Error('offline'))
    await settle()
    expect(tags()).toEqual([])
    expect(onText).not.toHaveBeenCalled()
  })

  it('keeps the typed text when the action throws at once', async () => {
    const { user } = await render(
      <Topics
        rootProps={{
          onActionError: () => {},
          valueChangeAction: () => {
            throw new Error('refused')
          },
        }}
      />,
    )
    await add(user, 'react')
    await settle()
    expect(tags()).toEqual([])
    expect(input()).toHaveValue('react')
  })
})

describe('<TagsInput.Root /> prop: valueChangeAction, focus after a rollback', () => {
  const { render } = createRenderer()

  it('moves to the tag before when the focused tag disappears', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(<Topics tags={['react', 'vue']} rootProps={rootProps} />)
    await add(user, 'svelte')
    await focus(tag('svelte'))

    runs[0].reject(new Error('offline'))
    await wait(50)
    expect(queryTag('svelte')).toBe(null)
    expect(tag('vue')).toHaveFocus()
  })

  it('moves to the Input when no tag is left', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(<Topics rootProps={rootProps} />)
    await add(user, 'react')
    await focus(remove('react'))

    runs[0].reject(new Error('offline'))
    await wait(50)
    expect(queryTag('react')).toBe(null)
    expect(input()).toHaveFocus()
  })

  it('moves to the next tag when the focused one goes back to its text before the edit', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(
      <Topics tags={['react', 'vue']} edit rootProps={{ ...rootProps, editable: true }} />,
    )
    await focus(tag('react'))
    await user.keyboard('{Enter}')
    await user.keyboard('angular{Enter}')
    await settle()
    expect(tags()).toEqual(['angular', 'vue'])
    expect(tag('angular')).toHaveFocus()

    runs[0].reject(new Error('offline'))
    await wait(50)
    expect(tags()).toEqual(['react', 'vue'])
    expect(tag('vue')).toHaveFocus()
  })

  it('stays on a tag that is still there', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(<Topics tags={['react', 'vue']} rootProps={rootProps} />)
    await focus(tag('react'))
    await user.keyboard('{Delete}')
    await settle()
    expect(tag('vue')).toHaveFocus()

    runs[0].reject(new Error('offline'))
    await wait(50)
    expect(tags()).toEqual(['react', 'vue'])
    expect(tag('vue')).toHaveFocus()
  })

  it('is left alone outside the component', async () => {
    const { runs, rootProps } = manual()
    const { user } = await render(<Topics tags={['react']} rootProps={rootProps} />)
    await add(user, 'vue')
    const after = screen.getByRole('button', { name: 'After' })
    await focus(after)

    runs[0].reject(new Error('offline'))
    await wait(50)
    expect(tags()).toEqual(['react'])
    expect(after).toHaveFocus()
  })

  it('does not add the text left in the Input when the focused tag disappears', async () => {
    const { runs, valueChangeAction, rootProps } = manual()
    const { user } = await render(<Topics tags={['react']} rootProps={rootProps} />)
    await add(user, 'vue')
    await user.keyboard('sve')
    await focus(tag('vue'))

    runs[0].reject(new Error('offline'))
    await wait(50)
    expect(tags()).toEqual(['react'])
    expect(tag('react')).toHaveFocus()
    expect(input()).toHaveValue('sve')
    expect(valueChangeAction).toHaveBeenCalledTimes(1)
  })

  it('ends an edit of a tag that disappears without a change', async () => {
    const { runs, valueChangeAction, rootProps } = manual()
    const { user } = await render(
      <Topics tags={['react']} edit rootProps={{ ...rootProps, editable: true }} />,
    )
    await add(user, 'vue')
    await focus(tag('vue'))
    await user.keyboard('{Enter}')
    await user.keyboard('nuxt')
    expect(edit('vue')).toHaveFocus()

    runs[0].reject(new Error('offline'))
    await wait(50)
    expect(tags()).toEqual(['react'])
    expect(tag('react')).toHaveFocus()
    expect(valueChangeAction).toHaveBeenCalledTimes(1)
  })
})
