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

function Slider(props: SliderRootProps) {
  const rest = omit(props, 'class', 'min', 'max')
  // One thumb per value: a range takes two, a single number one.
  const count = () =>
    Array.isArray(props.value)
      ? props.value.length
      : Array.isArray(props.defaultValue)
        ? props.defaultValue.length
        : 2

  return (
    <SliderPrimitive.Root
      class={cn(sliderClassName, props.class)}
      data-slot="slider"
      min={props.min ?? 0}
      max={props.max ?? 100}
      thumbAlignment="edge"
      {...rest}
    >
      <SliderPrimitive.Control class={sliderControlClassName}>
        <SliderPrimitive.Track data-slot="slider-track" class={sliderTrackClassName}>
          <SliderPrimitive.Indicator data-slot="slider-range" class={sliderRangeClassName} />
        </SliderPrimitive.Track>
        <Repeat count={count()}>
          {() => <SliderPrimitive.Thumb data-slot="slider-thumb" class={sliderThumbClassName} />}
        </Repeat>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
