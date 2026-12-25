import { Slider as SliderPrimitive } from '@hamur/ui-react/slider'
import {
  sliderClassName,
  sliderControlClassName,
  sliderRangeClassName,
  sliderThumbClassName,
  sliderTrackClassName,
} from '../styles/slider.ts'
import { cn } from '../styles/utils.ts'

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: SliderPrimitive.Root.Props) {
  const current = value ?? defaultValue ?? [min, max]
  const count = Array.isArray(current) ? current.length : 1

  return (
    <SliderPrimitive.Root
      className={cn(sliderClassName, className)}
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className={sliderControlClassName}>
        <SliderPrimitive.Track data-slot="slider-track" className={sliderTrackClassName}>
          <SliderPrimitive.Indicator data-slot="slider-range" className={sliderRangeClassName} />
        </SliderPrimitive.Track>
        {Array.from({ length: count }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            index={index}
            className={sliderThumbClassName}
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
