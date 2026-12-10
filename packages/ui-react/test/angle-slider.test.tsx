import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { AngleSlider } from '../src/angle-slider'
import { Field } from '../src/field'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let warnSpy: ReturnType<typeof vi.spyOn>
let cleanup: (() => void) | undefined

beforeEach(() => {
  vi.useFakeTimers()
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup?.()
  cleanup = undefined
  warnSpy.mockRestore()
  vi.useRealTimers()
  reset()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  await act(async () => {
    vi.runAllTimers()
  })
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
}

const messages = () => warnSpy.mock.calls.map((call) => String(call[0]))

function Slider(props: { label?: boolean; thumbProps?: AngleSlider.Thumb.Props }) {
  return (
    <AngleSlider.Root defaultValue={90}>
      {props.label ? <AngleSlider.Label>Rotation</AngleSlider.Label> : null}
      <AngleSlider.Control>
        <AngleSlider.Thumb {...props.thumbProps} />
      </AngleSlider.Control>
    </AngleSlider.Root>
  )
}

describe('AngleSlider development warning', () => {
  it('warns that a slider with no accessible name is announced without its purpose', async () => {
    await render(<Slider />)

    expect(messages()).toHaveLength(1)
    expect(messages()[0]).toContain('AngleSlider: the slider has no accessible name')
  })

  it.each([
    { name: 'a Label', element: <Slider label /> },
    { name: 'aria-label', element: <Slider thumbProps={{ 'aria-label': 'Rotation' }} /> },
    { name: 'aria-labelledby', element: <Slider thumbProps={{ 'aria-labelledby': 'heading' }} /> },
    {
      name: 'a Field label',
      element: (
        <Field.Root>
          <Field.Label>Heading</Field.Label>
          <Slider />
        </Field.Root>
      ),
    },
  ])('does not warn when $name names the input', async ({ element }) => {
    await render(element)

    expect(messages()).toEqual([])
  })
})
