import { createSignal, For } from 'solid-js'
import { LinkCard } from '@hamur/ui-solid/link-card'
import { play } from './_play'

const POSTS = [
  {
    path: '/posts/tides',
    title: 'Reading a tide table',
    text: 'Heights are measured from chart datum.',
  },
  {
    path: '/posts/knots',
    title: 'Three knots worth knowing',
    text: 'A bowline, a clove hitch and a figure of eight.',
  },
]

const article = (props: Record<string, unknown>) => <article {...props} />

export default function LinkCardRouterExample() {
  const [path, setPath] = createSignal('/posts')
  const navigate = (event: MouseEvent, to: string) => {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setPath(to)
  }
  const routerLink = (to: string) => (props: Record<string, any>) => (
    <a {...props} href={to} onClick={(event) => navigate(event, to)} />
  )
  return (
    <div class="stack">
      <p class="muted">Route {path()}</p>
      <For each={POSTS}>
        {(post) => (
          <LinkCard.Root class="link-card" render={article} {...play('Root')}>
            <h3 class="link-card-title">
              <LinkCard.Link
                class="link-card-link"
                render={routerLink(post.path)}
                {...play('Link')}
              >
                {post.title}
              </LinkCard.Link>
            </h3>
            <p class="link-card-text">{post.text}</p>
          </LinkCard.Root>
        )}
      </For>
    </div>
  )
}
