import { Island, useRoute } from "@hamur/adapter-react"
import DefineFields from "#examples/islands/angular/DefineFields"
import DialogDetachedTriggersControlled from "#examples/islands/angular/DialogDetachedTriggersControlled"
import DialogDetachedTriggersSimple from "#examples/islands/angular/DialogDetachedTriggersSimple"
import Slider from "#examples/islands/angular/Slider"
import SliderRangeSlider from "#examples/islands/angular/SliderRangeSlider"
import Tabs from "#examples/islands/angular/Tabs"
import TabsAnimatedPanels from "#examples/islands/angular/TabsAnimatedPanels"

const examples = {
  DefineFields,
  DialogDetachedTriggersControlled,
  DialogDetachedTriggersSimple,
  Slider,
  SliderRangeSlider,
  Tabs,
  TabsAnimatedPanels,
}

export default function Example() {
  const name = useRoute().params.name as keyof typeof examples
  return (
    <main>
      <h1>{name}</h1>
      <Island component={examples[name]} />
    </main>
  )
}
