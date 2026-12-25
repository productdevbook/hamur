import { Slider } from '@hamur/ui/solid/slider'

export default function SliderDemo() {
  return (
    <div class="w-60 max-w-full">
      <Slider defaultValue={[75]} max={100} step={1} aria-label="Volume" />
    </div>
  )
}
