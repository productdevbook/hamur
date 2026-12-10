import { ScrollArea, ScrollBar } from '@hamur/ui/react/scroll-area'

const works = [
  { artist: 'Ornella Binni', hue: 'bg-muted' },
  { artist: 'Tom Byrom', hue: 'bg-secondary' },
  { artist: 'Vladimir Malyavko', hue: 'bg-accent' },
  { artist: 'Lena Sokolova', hue: 'bg-muted' },
  { artist: 'Kai Lindqvist', hue: 'bg-secondary' },
]

export default function ScrollAreaHorizontalScrolling() {
  return (
    <ScrollArea className="w-96 max-w-full rounded-md border whitespace-nowrap">
      <div className="flex w-max gap-4 p-4">
        {works.map((work) => (
          <figure key={work.artist} className="shrink-0">
            <div className={`h-40 w-32 rounded-md ${work.hue}`} />
            <figcaption className="pt-2 text-xs text-muted-foreground">
              Photo by <span className="font-semibold text-foreground">{work.artist}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}
