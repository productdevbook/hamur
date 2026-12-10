import { Separator } from '@hamur/ui/react/separator'

export default function SeparatorDemo() {
  return (
    <div className="w-64 text-sm">
      <p className="font-medium">hamur</p>
      <p className="text-muted-foreground">Five frameworks, one set of parts.</p>
      <Separator className="my-3" />
      <div className="flex h-5 items-center gap-3">
        <span>Docs</span>
        <Separator orientation="vertical" />
        <span>Source</span>
        <Separator orientation="vertical" />
        <span>Blog</span>
      </div>
    </div>
  )
}
