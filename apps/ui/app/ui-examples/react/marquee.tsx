import {
  Marquee,
  MarqueeContent,
  MarqueePlayControl,
  MarqueeViewport,
} from '@hamur/ui/react/marquee'

const headlines = ['Release 2.4 is out', 'New docs search', 'Dark mode for charts', 'Faster builds']

export default function MarqueeDemo() {
  return (
    <Marquee aria-label="Latest news" className="w-full max-w-md">
      <MarqueePlayControl />
      <MarqueeViewport>
        <MarqueeContent>
          {headlines.map((headline) => (
            <a key={headline} href="#" className="text-sm whitespace-nowrap">
              {headline}
            </a>
          ))}
        </MarqueeContent>
      </MarqueeViewport>
    </Marquee>
  )
}
