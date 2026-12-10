import { For } from 'solid-js'
import {
  Marquee,
  MarqueeContent,
  MarqueePlayControl,
  MarqueeViewport,
} from '@/components/ui/marquee'

const headlines = ['Release 2.4 is out', 'New docs search', 'Dark mode for charts', 'Faster builds']

export default function MarqueeDemo() {
  return (
    <Marquee aria-label="Latest news" class="w-full max-w-md">
      <MarqueePlayControl />
      <MarqueeViewport>
        <MarqueeContent>
          <For each={headlines}>
            {(headline) => (
              <a href="#" class="text-sm whitespace-nowrap">
                {headline}
              </a>
            )}
          </For>
        </MarqueeContent>
      </MarqueeViewport>
    </Marquee>
  )
}
