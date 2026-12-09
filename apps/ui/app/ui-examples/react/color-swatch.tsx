import { ColorSwatch } from '@/components/ui/color-swatch'

// shadcn has no Color Swatch; the content follows the headless Color Swatch's demo.
export default function ColorSwatchDemo() {
  return (
    <div className="flex items-center gap-2">
      <ColorSwatch color="#ef4444" />
      <ColorSwatch color="#3366ff" />
      <ColorSwatch color="#3366ff80" />
      <ColorSwatch color={null} />
    </div>
  )
}
