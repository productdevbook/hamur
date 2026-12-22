import { useState } from 'react'
import type { ComponentPropsWithRef } from 'react'
import { LinkCard } from '@hamur/ui-react/link-card'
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

interface AppLinkProps extends ComponentPropsWithRef<'a'> {
  to: string
  onNavigate: (to: string) => void
}

function AppLink({ to, onNavigate, onClick, ...props }: AppLinkProps) {
  return (
    <a
      {...props}
      href={to}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.button !== 0) return
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate(to)
      }}
    />
  )
}

export default function LinkCardRouterExample() {
  const [path, setPath] = useState('/posts')
  return (
    <div className="stack">
      <p className="muted">Route {path}</p>
      {POSTS.map((post) => (
        <LinkCard.Root key={post.path} className="link-card" render={<article />} {...play('Root')}>
          <h3 className="link-card-title">
            <LinkCard.Link
              className="link-card-link"
              render={<AppLink to={post.path} onNavigate={setPath} />}
              {...play('Link')}
            >
              {post.title}
            </LinkCard.Link>
          </h3>
          <p className="link-card-text">{post.text}</p>
        </LinkCard.Root>
      ))}
    </div>
  )
}
