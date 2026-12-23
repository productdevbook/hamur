import { beforeEach, describe, expect, it } from 'vitest'
import { Tooltip } from '@base-ui/react/tooltip'
import { fireEvent, flushMicrotasks, screen } from '@mui/internal-test-utils'
import { advanceReactClock, createRenderer, resetBrowserPointer } from '#test-utils'

const DELAY = 600
const TIMEOUT = 400

function Tip(props: { name: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger data-testid={props.name}>{props.name}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner>
          <Tooltip.Popup data-testid={`${props.name}-popup`}>Content</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function Toolbar(props: { first?: boolean }) {
  return (
    <Tooltip.Provider delay={DELAY} timeout={TIMEOUT}>
      {props.first ? <Tip name="first" /> : null}
      <Tip name="second" />
    </Tooltip.Provider>
  )
}

const popup = (name: string) => screen.queryByTestId(`${name}-popup`)

describe('<Tooltip.Provider />', () => {
  beforeEach(resetBrowserPointer)

  const { render, clock } = createRenderer()

  clock.withFakeTimers()

  const tick = (milliseconds: number) => advanceReactClock(clock, milliseconds)

  async function hover(name: string) {
    fireEvent.mouseEnter(screen.getByTestId(name))
    fireEvent.mouseMove(screen.getByTestId(name))
    await flushMicrotasks()
  }

  async function unhover(name: string) {
    fireEvent.mouseLeave(screen.getByTestId(name))
    await flushMicrotasks()
    await tick(1)
    expect(popup(name)).toBe(null)
  }

  async function opensAtOnce(name: string) {
    await hover(name)
    await tick(1)
    expect(popup(name)).not.toBe(null)
  }

  async function opensAfterTheDelay(name: string) {
    await hover(name)
    await tick(DELAY - 1)
    expect(popup(name)).toBe(null)
    await tick(1)
    expect(popup(name)).not.toBe(null)
  }

  describe('prop: timeout', () => {
    it('brings the delay back after an earlier trigger was removed within the timeout', async () => {
      const { setProps } = await render(<Toolbar first />)
      await opensAfterTheDelay('first')
      await unhover('first')
      await opensAtOnce('second')
      await unhover('second')
      await setProps({ first: false })

      await tick(TIMEOUT)
      await opensAfterTheDelay('second')
    })

    it('brings the delay back after a removed trigger came back and opened within the timeout', async () => {
      const { setProps } = await render(<Toolbar first />)
      await opensAfterTheDelay('first')
      await unhover('first')
      await opensAtOnce('second')
      await unhover('second')
      await setProps({ first: false })
      await setProps({ first: true })
      await opensAtOnce('first')
      await unhover('first')

      await tick(TIMEOUT)
      await opensAfterTheDelay('second')
    })

    it('brings the delay back after the trigger that closed last was removed', async () => {
      const { setProps } = await render(<Toolbar first />)
      await opensAfterTheDelay('first')
      await unhover('first')
      await setProps({ first: false })

      await tick(TIMEOUT)
      await opensAfterTheDelay('second')
    })
  })
})
