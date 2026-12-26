import { Header, HeaderRow } from '@hamur/ui/solid/header'

export default function HeaderDemo() {
  return (
    <div class="h-52 w-sm max-w-full overflow-y-auto rounded-xl border border-border">
      <Header>
        <HeaderRow scrollPolicy="static" class="min-h-9 bg-muted py-1 text-xs">
          Autumn collection
        </HeaderRow>
        <HeaderRow>
          <strong>Field notes</strong>
          <a href="/ui/components">Browse</a>
        </HeaderRow>
      </Header>
      <div class="space-y-6 p-4 text-sm">
        <p>01 · Coastal paths</p>
        <p>02 · Wild gardens</p>
        <p>03 · Wetlands</p>
        <p>04 · Forest streams</p>
        <p>05 · Hill walks</p>
      </div>
    </div>
  )
}
