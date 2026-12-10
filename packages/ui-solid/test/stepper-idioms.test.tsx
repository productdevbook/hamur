import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Stepper } from '../src/stepper'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const q = (container: Element, selector: string) => [
  ...container.querySelectorAll<HTMLElement>(selector),
]
const triggers = (container: Element) => q(container, '[data-testid^="trigger"]')
const panels = (container: Element) => q(container, '[data-testid^="panel"]')
const current = (container: Element) =>
  triggers(container).findIndex((trigger) => trigger.hasAttribute('data-current'))

const STEPS = ['one', 'two', 'three']

function steps(
  rootProps: Record<string, unknown> = {},
  itemProps: (value: string) => Record<string, unknown> = () => ({}),
  listProps: Record<string, unknown> = {},
) {
  return (
    <Stepper.Root linear={false} {...rootProps}>
      <Stepper.List data-testid="list" {...listProps}>
        {STEPS.map((value) => (
          <Stepper.Item value={value} data-testid={`item-${value}`} {...itemProps(value)}>
            <Stepper.Trigger data-testid={`trigger-${value}`}>
              <Stepper.Indicator data-testid={`indicator-${value}`} />
              <Stepper.Title data-testid={`title-${value}`}>Title {value}</Stepper.Title>
              <Stepper.Description data-testid={`description-${value}`}>
                About {value}
              </Stepper.Description>
            </Stepper.Trigger>
            <Stepper.Separator data-testid={`separator-${value}`} />
          </Stepper.Item>
        ))}
      </Stepper.List>
      {STEPS.map((value) => (
        <Stepper.Panel value={value} data-testid={`panel-${value}`}>
          Panel {value}
        </Stepper.Panel>
      ))}
      <Stepper.Previous data-testid="previous">Back</Stepper.Previous>
      <Stepper.Next data-testid="next">Next</Stepper.Next>
      <Stepper.Value data-testid="value" />
    </Stepper.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

describe('Stepper idioms', () => {
  it('renders the list pattern: current step, ids and the status region after the Root', async () => {
    const { container } = render(() => steps({ defaultValue: 'two' }))
    await settle()
    const [one, two, three] = triggers(container)
    expect(container.firstElementChild?.getAttribute('data-orientation')).toBe('horizontal')
    expect(container.firstElementChild?.getAttribute('data-pattern')).toBe('list')
    expect(container.firstElementChild?.nextElementSibling?.getAttribute('role')).toBe('status')
    expect(two.getAttribute('aria-current')).toBe('step')
    expect(one.hasAttribute('aria-current')).toBe(false)
    expect(three.hasAttribute('data-current')).toBe(false)
    expect(two.getAttribute('data-index')).toBe('1')
    const title = container.querySelector<HTMLElement>('[data-testid="title-two"]')!
    const description = container.querySelector<HTMLElement>('[data-testid="description-two"]')!
    expect(two.getAttribute('aria-labelledby')).toBe(title.id)
    expect(two.getAttribute('aria-describedby')).toBe(description.id)
    expect(container.querySelector('[data-testid="indicator-three"]')?.textContent).toBe('3')
    expect(
      container.querySelector('[data-testid="indicator-three"]')?.getAttribute('aria-hidden'),
    ).toBe('true')
    expect(
      container.querySelector('[data-testid="separator-one"]')?.getAttribute('aria-hidden'),
    ).toBe('true')
    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('Step 2 of 3')
    expect(container.querySelector('[data-testid="item-two"]')?.tagName).toBe('LI')
    expect(container.querySelector('[data-testid="list"]')?.tagName).toBe('OL')
  })

  it('moves on a press and reports the change with its details, and cancels', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => steps({ defaultValue: 'one', onValueChange }))
    await settle()
    triggers(container)[2].click()
    await settle()
    expect(current(container)).toBe(2)
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toBe('three')
    expect(details.reason).toBe('trigger-press')
    expect(details.event).toBeInstanceOf(Event)
    expect(details.activationDirection).toBeDefined()

    const canceled = render(() =>
      steps({ defaultValue: 'one', onValueChange: (_: unknown, d: any) => d.cancel() }),
    )
    await settle()
    triggers(canceled.container)[1].click()
    await settle()
    expect(current(canceled.container)).toBe(0)
  })

  it('follows a controlled value signal and is not changed by a press', async () => {
    const [value, setValue] = createSignal('one')
    const { container } = render(() =>
      steps({
        get value() {
          return value()
        },
      }),
    )
    await settle()
    triggers(container)[2].click()
    await settle()
    expect(current(container)).toBe(0)
    setValue('three')
    await settle()
    expect(current(container)).toBe(2)
    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('Step 3 of 3')
  })

  it('moves with Next and Previous, which are aria-disabled at the bounds', async () => {
    const { container } = render(() => steps({ defaultValue: 'one' }))
    await settle()
    const next = container.querySelector<HTMLElement>('[data-testid="next"]')!
    const previous = container.querySelector<HTMLElement>('[data-testid="previous"]')!
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    expect(next.hasAttribute('aria-disabled')).toBe(false)
    next.click()
    await settle()
    next.click()
    await settle()
    expect(current(container)).toBe(2)
    expect(next.getAttribute('aria-disabled')).toBe('true')
    next.click()
    await settle()
    expect(current(container)).toBe(2)
    previous.click()
    await settle()
    expect(current(container)).toBe(1)
  })

  it('shows the Panel of the current step and hides the others', async () => {
    const { container } = render(() => steps({ defaultValue: 'two' }))
    await settle()
    const [one, two] = panels(container)
    expect(two.hasAttribute('hidden')).toBe(false)
    expect(two.hasAttribute('data-current')).toBe(true)
    expect(two.getAttribute('role')).toBe('group')
    expect(one.hasAttribute('hidden')).toBe(true)
    expect(one.hasAttribute('inert')).toBe(true)
    expect(one.hasAttribute('data-hidden')).toBe(true)
    const title = container.querySelector<HTMLElement>('[data-testid="title-two"]')!
    expect(two.getAttribute('aria-labelledby')).toBe(title.id)
  })

  it('unmounts a Panel that is not current without keepMounted', async () => {
    const { container } = render(() => (
      <Stepper.Root defaultValue="a">
        <Stepper.List>
          <Stepper.Item value="a">
            <Stepper.Trigger>A</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value="b">
            <Stepper.Trigger>B</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Panel value="a" keepMounted={false} data-testid="panel-a">
          PA
        </Stepper.Panel>
        <Stepper.Panel value="b" keepMounted={false} data-testid="panel-b">
          PB
        </Stepper.Panel>
      </Stepper.Root>
    ))
    await settle()
    expect(panels(container).map((panel) => panel.textContent)).toEqual(['PA'])
    container.querySelectorAll('button')[1].click()
    await settle()
    expect(panels(container).map((panel) => panel.textContent)).toEqual(['PB'])
  })

  it('blocks a disabled step, and a later step in linear mode until the first is completed', async () => {
    const { container } = render(() =>
      steps({ defaultValue: 'one' }, (value) => (value === 'two' ? { disabled: true } : {})),
    )
    await settle()
    const [, two] = triggers(container)
    expect(two.getAttribute('aria-disabled')).toBe('true')
    expect(two.hasAttribute('data-disabled')).toBe(true)
    two.click()
    await settle()
    expect(current(container)).toBe(0)

    const linear = render(() => steps({ defaultValue: 'one', linear: true }))
    await settle()
    const [, second, third] = triggers(linear.container)
    expect(third.hasAttribute('data-unreachable')).toBe(true)
    third.click()
    await settle()
    expect(current(linear.container)).toBe(0)
    expect(second.hasAttribute('data-unreachable')).toBe(false)
  })

  it('writes completed and invalid on the Item and its parts', async () => {
    const { container } = render(() =>
      steps({ defaultValue: 'three' }, (value) => ({
        completed: value === 'one',
        invalid: value === 'two',
      })),
    )
    await settle()
    const [one, two] = triggers(container)
    expect(one.hasAttribute('data-completed')).toBe(true)
    expect(two.hasAttribute('data-invalid')).toBe(true)
    expect(one.hasAttribute('data-invalid')).toBe(false)
    expect(
      container.querySelector('[data-testid="item-one"]')?.hasAttribute('data-completed'),
    ).toBe(true)
    expect(container.querySelector('[data-testid="title-two"]')?.textContent).toContain('Title two')
    expect(
      container.querySelector('[data-testid="title-one"]')?.textContent?.length,
    ).toBeGreaterThan('Title one'.length)
  })

  it('follows an Item prop that is a signal', async () => {
    const [done, setDone] = createSignal(false)
    const { container } = render(() =>
      steps({ defaultValue: 'two' }, (v) => ({
        get completed() {
          return v === 'one' ? done() : undefined
        },
      })),
    )
    await settle()
    const [one] = triggers(container)
    expect(one.hasAttribute('data-completed')).toBe(false)
    setDone(true)
    await settle()
    expect(one.hasAttribute('data-completed')).toBe(true)
  })

  it('exposes next, previous and validate through actionsRef', async () => {
    const actionsRef: { current: Stepper.Root.Actions | null } = { current: null }
    const { container } = render(() => steps({ defaultValue: 'one', actionsRef }))
    await settle()
    expect(actionsRef.current).not.toBeNull()
    expect(actionsRef.current!.next()).toBe(true)
    await settle()
    expect(current(container)).toBe(1)
    expect(actionsRef.current!.previous()).toBe(true)
    await settle()
    expect(current(container)).toBe(0)
    expect(typeof actionsRef.current!.validate()).toBe('boolean')
  })

  it('renders links with getStepHref in the list pattern', async () => {
    const { container } = render(() =>
      steps({ defaultValue: 'one', getStepHref: (value: string) => `/step/${value}` }),
    )
    await settle()
    const links = triggers(container)
    expect(links[1].tagName).toBe('A')
    expect(links[1].getAttribute('href')).toBe('/step/two')
    expect(links[0].getAttribute('aria-current')).toBe('step')
  })

  it('renders the tabs pattern with roles, one tab stop and arrow keys', async () => {
    const { container } = render(() => steps({ defaultValue: 'two', pattern: 'tabs' }))
    await settle()
    const list = container.querySelector('[data-testid="list"]')!
    expect(list.getAttribute('role')).toBe('tablist')
    const [one, two, three] = triggers(container)
    expect(two.getAttribute('role')).toBe('tab')
    expect(two.getAttribute('aria-selected')).toBe('true')
    expect(one.getAttribute('aria-selected')).toBe('false')
    expect(two.getAttribute('tabindex')).toBe('0')
    expect(one.getAttribute('tabindex')).toBe('-1')
    expect(panels(container)[1].getAttribute('role')).toBe('tabpanel')
    expect(two.getAttribute('aria-controls')).toBe(panels(container)[1].id)
    two.focus()
    await key(two, 'ArrowRight')
    expect(document.activeElement).toBe(three)
    await key(three, 'Enter')
    expect(current(container)).toBe(2)
    expect(three.getAttribute('aria-selected')).toBe('true')
  })

  it('passes the position, the count, the value and the title to a function child of Value', async () => {
    const seen: unknown[] = []
    const { container } = render(() => (
      <Stepper.Root defaultValue="b">
        <Stepper.List>
          <Stepper.Item value="a">
            <Stepper.Trigger>
              <Stepper.Title>First</Stepper.Title>
            </Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value="b">
            <Stepper.Trigger>
              <Stepper.Title>Second</Stepper.Title>
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Value data-testid="value">
          {(values) => {
            seen.push(values)
            return `${values.index}/${values.count} ${values.title}`
          }}
        </Stepper.Value>
      </Stepper.Root>
    ))
    await settle()
    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('2/2 Second')
    expect(seen.at(-1)).toMatchObject({ index: 2, count: 2, value: 'b', title: 'Second' })
  })

  it('takes the labels of the status text and the Value', async () => {
    const { container } = render(() =>
      steps({ defaultValue: 'two', labels: { value: 'At {index} of {count}' } }),
    )
    await settle()
    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('At 2 of 3')
  })

  it('takes class, style and children as functions of the state, render, ref and handlers', async () => {
    const refs: Element[] = []
    const onClick = vi.fn()
    const { container } = render(() => (
      <Stepper.Root
        defaultValue="a"
        orientation="vertical"
        className={(s: any) => `root-${s.orientation}`}
      >
        <Stepper.List>
          <Stepper.Item value="a">
            <Stepper.Trigger
              data-testid="trigger"
              className={(s: any) => (s.current ? 'is-current' : 'not-current')}
              style={(s: any) => ({ 'font-size': s.current ? '20px' : '10px' })}
              ref={(element: HTMLElement) => refs.push(element)}
              onClick={onClick}
            >
              {(s: any) => (s.current ? 'now' : 'later')}
            </Stepper.Trigger>
            <Stepper.Indicator
              data-testid="custom"
              render={(props: any, s: any) => (
                <b {...props} data-render={String(s.current)}>
                  mark
                </b>
              )}
            />
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))
    await settle()
    expect(container.firstElementChild?.className).toBe('root-vertical')
    const trigger = container.querySelector<HTMLElement>('[data-testid="trigger"]')!
    expect(trigger.className).toBe('is-current')
    expect(trigger.style.fontSize).toBe('20px')
    expect(trigger.textContent).toBe('now')
    expect(refs).toContain(trigger)
    trigger.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    const custom = container.querySelector<HTMLElement>('[data-testid="custom"]')!
    expect(custom.tagName).toBe('B')
    expect(custom.getAttribute('data-render')).toBe('true')
    expect(custom.getAttribute('aria-hidden')).toBe('true')
  })

  it('takes a non-native trigger through render and nativeButton', async () => {
    const { container } = render(() => (
      <Stepper.Root defaultValue="a" linear={false}>
        <Stepper.List>
          <Stepper.Item value="a">
            <Stepper.Trigger>A</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value="b">
            <Stepper.Trigger
              data-testid="custom"
              nativeButton={false}
              render={(props: any) => <span {...props} />}
            >
              B
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))
    await settle()
    const custom = container.querySelector<HTMLElement>('[data-testid="custom"]')!
    expect(custom.tagName).toBe('SPAN')
    expect(custom.getAttribute('role')).toBe('button')
    custom.click()
    await settle()
    expect(custom.hasAttribute('data-current')).toBe(true)
  })

  it('registers a step added later and drops one that is removed', async () => {
    const [list, setList] = createSignal(['a', 'b'])
    const { container } = render(() => (
      <Stepper.Root defaultValue="a" linear={false}>
        <Stepper.List>
          {list().map((value) => (
            <Stepper.Item value={value}>
              <Stepper.Trigger data-testid={`trigger-${value}`}>{value}</Stepper.Trigger>
            </Stepper.Item>
          ))}
        </Stepper.List>
        <Stepper.Value data-testid="value" />
      </Stepper.Root>
    ))
    await settle()
    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('Step 1 of 2')
    setList(['a', 'b', 'c'])
    await settle()
    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('Step 1 of 3')
    expect(container.querySelector('[data-testid="trigger-c"]')?.getAttribute('data-index')).toBe(
      '2',
    )
    setList(['a'])
    await settle()
    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('Step 1 of 1')
  })

  it('falls back to the first enabled step when an uncontrolled value matches no step', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => steps({ defaultValue: 'nowhere', onValueChange }))
    await settle()
    expect(current(container)).toBe(0)
    expect(onValueChange).toHaveBeenCalled()
    expect(onValueChange.mock.calls[0][0]).toBe('one')
  })

  it('ignores user interaction when disabled', async () => {
    const { container } = render(() => steps({ defaultValue: 'one', disabled: true }))
    await settle()
    expect(container.firstElementChild?.hasAttribute('data-disabled')).toBe(true)
    triggers(container)[1].click()
    container.querySelector<HTMLElement>('[data-testid="next"]')!.click()
    await settle()
    expect(current(container)).toBe(0)
  })

  it('throws outside a Root, and warns for a Trigger outside an Item', async () => {
    expect(message(() => <Stepper.List />)).toBe(
      'Base UI: StepperRootContext is missing. Stepper parts must be placed within <Stepper.Root>.',
    )
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(() => (
      <Stepper.Root>
        <Stepper.Trigger data-testid="loose">x</Stepper.Trigger>
      </Stepper.Root>
    ))
    await settle()
    expect(container.querySelector('[data-testid="loose"]')?.tagName).toBe('BUTTON')
    warn.mockRestore()
  })
})
