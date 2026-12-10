import { createMemo, createSignal, For } from 'solid-js'
import { Breadcrumb } from '@hamur/ui-solid/breadcrumb'
import { play } from './_play'

const routes = [
  { label: 'Home', path: '/' },
  { label: 'Projects', path: '/projects' },
  { label: 'Base UI', path: '/projects/base-ui' },
  { label: 'Settings', path: '/projects/base-ui/settings' },
]

export default function BreadcrumbRouterExample() {
  const [path, setPath] = createSignal(routes[routes.length - 1].path)
  const trail = createMemo(() =>
    routes.slice(0, routes.findIndex((route) => route.path === path()) + 1),
  )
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
      <Breadcrumb.Root {...play('Root')}>
        <Breadcrumb.List class="breadcrumb-list" {...play('List')}>
          <For each={trail()}>
            {(route, index) => (
              <>
                {index() > 0 ? (
                  <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')} />
                ) : null}
                <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
                  <Breadcrumb.Link
                    class="breadcrumb-link"
                    active={index() === trail().length - 1}
                    render={routerLink(route.path)}
                    {...play('Link')}
                  >
                    {route.label}
                  </Breadcrumb.Link>
                </Breadcrumb.Item>
              </>
            )}
          </For>
        </Breadcrumb.List>
      </Breadcrumb.Root>
      <p class="muted">Route {path()}</p>
      <div>
        <button
          type="button"
          class="button"
          onClick={() => setPath(routes[routes.length - 1].path)}
        >
          Open Settings
        </button>
      </div>
    </div>
  )
}
