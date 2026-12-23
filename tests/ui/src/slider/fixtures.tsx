import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Slider } from '@base-ui/react/slider'

export const CONTROL_WIDTH = 400
export const THUMB_SIZE = 20

export interface RangeSliderProps {
  rootProps?: Record<string, any>
  rtl?: boolean
  /** Insets the layers by half a thumb, as a page with `thumbAlignment="edge"` does. */
  inset?: boolean
}

/**
 * A slider with a layer behind it, a clipped copy of which shows the range from the Root's two
 * variables. The layers sit outside the Control; every part is found by `data-testid`.
 */
export function RangeSlider(props: RangeSliderProps) {
  const { rootProps, rtl = false, inset = false } = props
  const value = rootProps?.value ?? rootProps?.defaultValue
  const thumbs = Array.isArray(value) ? value.length : 1
  const slider = (
    <Slider.Root data-testid="root" {...rootProps}>
      <div
        data-testid="layers"
        aria-hidden="true"
        style={{
          position: 'relative',
          height: '40px',
          margin: `0 ${inset ? THUMB_SIZE / 2 : 0}px`,
        }}
      >
        <div
          data-testid="selected"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'black',
            clipPath: rtl
              ? 'inset(0 var(--slider-range-start) 0 calc(100% - var(--slider-range-end)))'
              : 'inset(0 calc(100% - var(--slider-range-end)) 0 var(--slider-range-start))',
          }}
        />
      </div>
      <Slider.Control data-testid="control" style={{ display: 'block', height: `${THUMB_SIZE}px` }}>
        <Slider.Track
          data-testid="track"
          style={{ display: 'block', position: 'relative', height: '4px' }}
        >
          <Slider.Indicator data-testid="indicator" />
          {Array.from({ length: thumbs }, (_, index) => (
            <Slider.Thumb
              key={index}
              index={index}
              data-testid={`thumb-${index}`}
              style={{ width: `${THUMB_SIZE}px`, height: `${THUMB_SIZE}px` }}
            />
          ))}
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
  return (
    <div dir={rtl ? 'rtl' : 'ltr'} style={{ width: `${CONTROL_WIDTH}px`, padding: '20px' }}>
      <DirectionProvider direction={rtl ? 'rtl' : 'ltr'}>{slider}</DirectionProvider>
    </div>
  )
}

/** A parent that holds the value: `set` moves it from outside, `hold` drops the changes. */
export function ControlledRange(props: { hold?: boolean }) {
  const [value, setValue] = React.useState<number[]>([20, 60])
  return (
    <div>
      <button type="button" data-testid="set" onClick={() => setValue([30, 90])}>
        set
      </button>
      <RangeSlider
        rootProps={{
          value,
          onValueChange: (next: number[]) => {
            if (!props.hold) {
              setValue(next)
            }
          },
        }}
      />
    </div>
  )
}

/** A change that disables the slider, or moves the focus to the button before it. */
export function ReactingRange(props: { to: 'disable' | 'move' }) {
  const [disabled, setDisabled] = React.useState(false)
  return (
    <div>
      <button type="button" data-testid="elsewhere">
        elsewhere
      </button>
      <RangeSlider
        rootProps={{
          defaultValue: [20, 60],
          disabled,
          onValueChange: () => {
            if (props.to === 'disable') {
              setDisabled(true)
            } else {
              byTestId('elsewhere').focus()
            }
          },
        }}
      />
    </div>
  )
}

/** A Root with its own `style`, and a button that changes it. */
export function StyledRange() {
  const [wide, setWide] = React.useState(false)
  return (
    <div>
      <button type="button" data-testid="widen" onClick={() => setWide(true)}>
        widen
      </button>
      <RangeSlider
        rootProps={{
          defaultValue: [20, 60],
          style: { width: wide ? '300px' : '200px', '--own-gap': '3px' },
        }}
      />
    </div>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const control = () => byTestId('control')
export const inputs = () => screen.getAllByRole('slider') as HTMLInputElement[]

export const range = (element: HTMLElement = root()) => [
  element.style.getPropertyValue('--slider-range-start'),
  element.style.getPropertyValue('--slider-range-end'),
]
