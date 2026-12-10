import { Slider } from '@/components/ui/slider'

export default function SliderDemo() {
  return <Slider defaultValue={[75]} max={100} step={1} class="w-[60%]" aria-label="Volume" />
}
