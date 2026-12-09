import * as React from 'react'
import { Breadcrumb } from '@base-ui/react/breadcrumb'
import { Menu } from '@base-ui/react/menu'
import { screen } from '@mui/internal-test-utils'
import { renderedAttributeNames } from '../neutral/hydration'

/**
 * Shared by the Breadcrumb suites. Upstream has no Breadcrumb: `docs/design/log/breadcrumb.md`
 * (the decisions, which win) and section 5 of `breadcrumb-research.md` are the spec.
 *
 * Breadcrumb has no layout logic, so every suite runs in jsdom. `Trail` writes the parts by hand
 * (the hero: `count` levels, four by default, the last a `Page`, or a `Link` with `active` when
 * `current` is `link`), with test ids `root`, `list`, `item-<index>`, `link-<index>`, `page` and
 * `separator-<index>`; the `*Props` go to the Root, the List, the Page and the first Item, Link and
 * Separator, and `around` adds buttons "before" and "after" outside the Root.
 *
 * `CollectionTrail` renders the levels through `Breadcrumb.Collection`: a Separator before every
 * entry but the first, a `Page` for the `last` item, a `Link` for the others, and an Ellipsis (in
 * a Menu of the hidden levels with `menu`, the hero composition). Each entry's Item writes its
 * fields as data attributes (`data-entry` its key, `data-index`, `data-first`, `data-last`;
 * `data-label`, `data-start`, `data-end`, and `data-hidden` the hidden labels), so the entries are
 * read from the DOM, the server's included. `markup` serializes a tree without comments, so a
 * server render, its hydration and a client render compare across hydration markers and the
 * hydration keys Solid writes as attributes.
 */
export interface Level {
  label: string
  href: string
}

export const LEVELS: Level[] = [
  { label: 'Home', href: '/' },
  { label: 'Docs', href: '/docs' },
  { label: 'Components', href: '/docs/components' },
  { label: 'Navigation', href: '/docs/components/navigation' },
  { label: 'Breadcrumb', href: '/docs/components/navigation/breadcrumb' },
  { label: 'API', href: '/docs/components/navigation/breadcrumb/api' },
  { label: 'Props', href: '/docs/components/navigation/breadcrumb/api/props' },
]

export const levels = (count: number) => LEVELS.slice(0, count)

export interface TrailProps {
  count?: number
  current?: 'page' | 'link'
  rootProps?: Record<string, any>
  listProps?: Record<string, any>
  itemProps?: Record<string, any>
  linkProps?: Record<string, any>
  pageProps?: Record<string, any>
  separatorProps?: Record<string, any>
  around?: boolean
}

export function Trail(props: TrailProps) {
  const {
    count = 4,
    current = 'page',
    rootProps = {},
    listProps = {},
    itemProps = {},
    linkProps = {},
    pageProps = {},
    separatorProps = {},
    around = false,
  } = props
  const shown = levels(count)
  const children: any[] = []
  shown.forEach((level, index) => {
    const last = index === shown.length - 1
    if (index > 0) {
      children.push(
        <Breadcrumb.Separator
          key={`separator-${index}`}
          data-testid={`separator-${index - 1}`}
          {...(index === 1 ? separatorProps : {})}
        />,
      )
    }
    children.push(
      <Breadcrumb.Item
        key={`item-${index}`}
        data-testid={`item-${index}`}
        {...(index === 0 ? itemProps : {})}
      >
        {last && current === 'page' ? (
          <Breadcrumb.Page data-testid="page" {...pageProps}>
            {level.label}
          </Breadcrumb.Page>
        ) : (
          <Breadcrumb.Link
            data-testid={`link-${index}`}
            href={level.href}
            active={last ? true : undefined}
            {...(index === 0 ? linkProps : {})}
          >
            {level.label}
          </Breadcrumb.Link>
        )}
      </Breadcrumb.Item>,
    )
  })
  return (
    <div>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <Breadcrumb.Root data-testid="root" {...rootProps}>
        <Breadcrumb.List data-testid="list" {...listProps}>
          {children}
        </Breadcrumb.List>
      </Breadcrumb.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export interface CollectionTrailProps {
  count?: number
  rootProps?: Record<string, any>
  collectionProps?: Record<string, any>
  menu?: boolean
}

function HiddenLevels(props: { entry: any }) {
  const { entry } = props
  return (
    <Menu.Root>
      <Menu.Trigger aria-label={entry.label} data-testid="ellipsis-trigger">
        <Breadcrumb.Ellipsis data-testid="ellipsis" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="hidden-levels">
            {entry.items.map((level: Level) => (
              <Menu.LinkItem key={level.href} href={level.href}>
                {level.label}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

export function CollectionTrail(props: CollectionTrailProps) {
  const { count = 7, rootProps = {}, collectionProps = {}, menu = false } = props
  return (
    <Breadcrumb.Root data-testid="root" {...rootProps}>
      <Breadcrumb.List data-testid="list">
        <Breadcrumb.Collection items={levels(count)} {...collectionProps}>
          {(entry: any) => {
            const leading = entry.type === 'ellipsis' ? entry.start === 0 : entry.first
            return (
              <React.Fragment key={entry.key}>
                {leading ? null : <Breadcrumb.Separator />}
                {entry.type === 'item' ? (
                  <Breadcrumb.Item
                    data-entry={entry.key}
                    data-index={String(entry.index)}
                    data-first={entry.first ? '' : undefined}
                    data-last={entry.last ? '' : undefined}
                  >
                    {entry.last ? (
                      <Breadcrumb.Page>{entry.item.label}</Breadcrumb.Page>
                    ) : (
                      <Breadcrumb.Link href={entry.item.href}>{entry.item.label}</Breadcrumb.Link>
                    )}
                  </Breadcrumb.Item>
                ) : (
                  <Breadcrumb.Item
                    data-entry={entry.key}
                    data-label={entry.label}
                    data-start={String(entry.start)}
                    data-end={String(entry.end)}
                    data-hidden={entry.items.map((level: Level) => level.label).join(',')}
                  >
                    {menu ? <HiddenLevels entry={entry} /> : <Breadcrumb.Ellipsis />}
                  </Breadcrumb.Item>
                )}
              </React.Fragment>
            )
          }}
        </Breadcrumb.Collection>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  )
}

export function ExpandableTrail() {
  const [expanded, setExpanded] = React.useState(false)
  return (
    <div>
      <CollectionTrail collectionProps={{ maxItems: expanded ? undefined : 3 }} />
      <button type="button" onClick={() => setExpanded(true)}>
        Show all levels
      </button>
    </div>
  )
}

export const root = () => screen.getByTestId('root')
export const list = () => screen.getByTestId('list')

const entryElements = (container: ParentNode = document) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-entry]'))

export const sequence = (container: ParentNode = document) =>
  entryElements(container).map((entry) => entry.textContent)

export const keys = (container: ParentNode = document) =>
  entryElements(container).map((entry) => entry.getAttribute('data-entry'))

export const ellipsisEntry = (container: ParentNode = document) =>
  container.querySelector<HTMLElement>('[data-entry="ellipsis"]')

export const hidden = (container: ParentNode = document) =>
  ellipsisEntry(container)?.getAttribute('data-hidden')?.split(',') ?? []

export const keysWith = (attribute: string) =>
  entryElements()
    .filter((entry) => entry.hasAttribute(attribute))
    .map((entry) => entry.getAttribute('data-entry'))

export function markup(node: Node): string {
  if (node.nodeType === 3) {
    return node.textContent ?? ''
  }
  if (node.nodeType !== 1) {
    return ''
  }
  const element = node as Element
  const tag = element.tagName.toLowerCase()
  const attributes = renderedAttributeNames(element)
    .toSorted()
    .map((name) => ` ${name}="${element.getAttribute(name)}"`)
    .join('')
  const children = Array.from(element.childNodes).map(markup).join('')
  return `<${tag}${attributes}>${children}</${tag}>`
}

export async function wait(milliseconds: number) {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}
