import { Separator } from '@hamur/ui/solid/separator'

export default function SeparatorDemo() {
  return (
    <div class="w-64 text-sm">
      <p class="font-medium">hamur</p>
      <p class="text-muted-foreground">Five frameworks, one set of parts.</p>
      <Separator class="my-3" />
      <div class="flex h-5 items-center gap-3">
        <span>Docs</span>
        <Separator orientation="vertical" />
        <span>Source</span>
        <Separator orientation="vertical" />
        <span>Blog</span>
      </div>
    </div>
  )
}
