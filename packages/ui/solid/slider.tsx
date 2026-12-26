import { omit, Repeat } from 'solid-js'
import { Slider as SliderPrimitive } from '@hamur/ui-solid/slider'
import type { SliderRootProps } from '@hamur/ui-solid/slider'
import {
  sliderClassName,
  sliderControlClassName,
  sliderRangeClassName,
  sliderThumbClassName,
  sliderTrackClassName,
} from '../styles/slider.ts'
import { cn } from '../styles/utils.ts'

function Slider(props: SliderRootProps & { getAriaLabel?: (index: number) => string }) {
  const rest = omit(props, 'class', 'min', 'max', 'children', 'aria-label', 'getAriaLabel')
  const count = () => {
    const value = props.value ?? props.defaultValue
    return Array.isArray(value) ? value.length : value === undefined ? 2 : 1
  }

  return (
    <SliderPrimitive.Root
      class={cn(sliderClassName, props.class)}
      data-slot="slider"
      min={props.min ?? 0}
      max={props.max ?? 100}
      thumbAlignment="edge"
      {...rest}
    >
      {props.children}
      <SliderPrimitive.Control class={sliderControlClassName}>
        <SliderPrimitive.Track data-slot="slider-track" class={sliderTrackClassName}>
          <SliderPrimitive.Indicator data-slot="slider-range" class={sliderRangeClassName} />
        </SliderPrimitive.Track>
        <Repeat count={count()}>
          {(index) => (
            <SliderPrimitive.Thumb
              index={index}
              data-slot="slider-thumb"
              aria-label={typeof props['aria-label'] === 'string' ? props['aria-label'] : undefined}
              getAriaLabel={props.getAriaLabel}
              class={sliderThumbClassName}
            />
          )}
        </Repeat>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

const SliderLabel = SliderPrimitive.Label
const SliderValue = SliderPrimitive.Value

export { Slider, SliderLabel, SliderValue }
