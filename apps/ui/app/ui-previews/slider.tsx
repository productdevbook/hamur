import { Slider } from '@hamur/ui/react/slider'

export default function SliderDemo() {
  return (
    <div className="w-60">
      <Slider defaultValue={[75]} max={100} step={1} aria-label="Volume" />
    </div>
  )
}
