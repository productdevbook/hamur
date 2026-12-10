import { Marquee } from '@hamur/ui-solid/marquee'
import { play } from '../play'

const partners = ['Orbit', 'Lumen', 'Cobalt', 'Nimbus', 'Quartz', 'Vertex']
const list = (props: Record<string, unknown>) => <ul {...props} />

export default function MarqueeExample() {
  return (
    <div>
      <h3 id="marquee-partners" class="marquee-heading">
        Partners
      </h3>
      <Marquee.Root
        class="marquee"
        aria-labelledby="marquee-partners"
        style={{ width: '340px', 'max-width': '100%' }}
        {...play('Root')}
      >
        <Marquee.PlayControl class="button button-square marquee-control" {...play('PlayControl')}>
          <svg class="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
          <svg class="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        </Marquee.PlayControl>
        <Marquee.Viewport class="marquee-viewport" {...play('Viewport')}>
          <Marquee.Content class="marquee-content" render={list} {...play('Content')}>
            {partners.map((name) => (
              <li>
                <a class="marquee-logo" href={`#${name.toLowerCase()}`}>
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
