import * as React from 'react'
import { Breadcrumb } from '@hamur/ui-react/breadcrumb'
import { play } from '../play'

const routes = [
  { label: 'Home', path: '/' },
  { label: 'Projects', path: '/projects' },
  { label: 'Base UI', path: '/projects/base-ui' },
  { label: 'Settings', path: '/projects/base-ui/settings' },
]

interface AppLinkProps extends React.ComponentPropsWithRef<'a'> {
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

export default function BreadcrumbRouterExample() {
  const [path, setPath] = React.useState(routes[routes.length - 1].path)
  const depth = routes.findIndex((route) => route.path === path)
  const trail = routes.slice(0, depth + 1)
  return (
    <div className="stack">
      <Breadcrumb.Root {...play('Root')}>
        <Breadcrumb.List className="breadcrumb-list" {...play('List')}>
          {trail.map((route, index) => (
            <React.Fragment key={route.path}>
              {index > 0 ? (
                <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')} />
              ) : null}
              <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
                <Breadcrumb.Link
                  className="breadcrumb-link"
                  active={index === trail.length - 1}
                  render={<AppLink to={route.path} onNavigate={setPath} />}
                  {...play('Link')}
                >
                  {route.label}
                </Breadcrumb.Link>
              </Breadcrumb.Item>
            </React.Fragment>
          ))}
        </Breadcrumb.List>
      </Breadcrumb.Root>
      <p className="muted">Route {path}</p>
      <div>
        <button
          type="button"
          className="button"
          onClick={() => setPath(routes[routes.length - 1].path)}
        >
          Open Settings
        </button>
      </div>
    </div>
  )
}
