import { Marquee } from '@hamur/ui-react/marquee'

const headlines = [
  'Rail line to the coast reopens',
  'Library extends weekend hours',
  'Night market returns to the harbor',
  'Home team wins the regional final',
  'New bike lanes open on Main Street',
]

export default function MarqueeVerticalExample() {
  return (
    <div>
      <h3 id="marquee-headlines" className="marquee-heading">
        Headlines
      </h3>
      <Marquee.Root
        className="marquee marquee-vertical"
        orientation="vertical"
        aria-labelledby="marquee-headlines"
        style={{ width: 340, maxWidth: '100%' }}
      >
        <Marquee.PlayControl className="button button-square marquee-control">
          <svg className="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
          <svg className="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        </Marquee.PlayControl>
        <Marquee.Viewport className="marquee-viewport" style={{ height: 120 }}>
          <Marquee.Content className="marquee-content" render={<ul />}>
            {headlines.map((headline) => (
              <li key={headline}>
                <a className="marquee-headline" href="#headlines">
                  {headline}
                </a>
              </li>
            ))}
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
    </div>
  )
}
