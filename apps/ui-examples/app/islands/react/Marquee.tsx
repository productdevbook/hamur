import { Marquee } from '@hamur/ui-react/marquee'
import { play } from './_play'

const partners = ['Orbit', 'Lumen', 'Cobalt', 'Nimbus', 'Quartz', 'Vertex']

export default function MarqueeExample() {
  return (
    <div>
      <h3 id="marquee-partners" className="marquee-heading">
        Partners
      </h3>
      <Marquee.Root
        className="marquee"
        aria-labelledby="marquee-partners"
        style={{ width: 340, maxWidth: '100%' }}
        {...play('Root')}
      >
        <Marquee.PlayControl
          className="button button-square marquee-control"
          {...play('PlayControl')}
        >
          <svg className="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
          <svg className="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        </Marquee.PlayControl>
        <Marquee.Viewport className="marquee-viewport" {...play('Viewport')}>
          <Marquee.Content className="marquee-content" render={<ul />} {...play('Content')}>
            {partners.map((name) => (
              <li key={name}>
                <a className="marquee-logo" href={`#${name.toLowerCase()}`}>
                  {name}
                </a>
              </li>
            ))}
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
    </div>
  )
}
