/**
 * `/ui/components` (10 · Docs): every component of the styled layer by group. An item of
 * `packages/ui/registry.ts` links its page and shows the frameworks it is ready in; a planned one
 * (`lib/ui-plan.ts`) is listed as coming soon, and a pointer page (Sonner) links its page with "see
 * Toast". A new registry item appears with no change here.
 */
import { useLoaderData } from 'react-router'
import { frameworks } from '../../../../ui-showcase/src/site'
import { UiLayout } from '../../components/UiLayout'
import { byBoardOrder } from '../../lib/live'
import { DOCS_ONLY, POINTERS, UI_GROUPS, soonOf, titleOf } from '../../lib/ui-plan'
import { uiItems } from '../../lib/ui-registry.server'
import '../../lib/info-pages.css'

export async function loader() {
  return { items: uiItems() }
}

export const meta = () => [
  { title: 'Components · UI · hamur' },
  { name: 'robots', content: 'noindex' },
]

const groupId = (name: string) => `g-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export default function UiComponents() {
  const { items } = useLoaderData<typeof loader>()
  const byName = new Map(items.map((item) => [item.name, item]))
  const planned = new Set(UI_GROUPS.flatMap((g) => g.items))
  const more = items.filter((item) => !planned.has(item.name)).map((item) => item.name)
  const groups = [...UI_GROUPS, ...(more.length ? [{ name: 'More', items: more }] : [])]
  const soon = soonOf(new Set(byName.keys())).length
  return (
    <UiLayout
      section="Components"
      title="Components"
      lead={`${items.length} built, ${soon} coming soon. Each page has its preview, its files and how to add them.`}
      toc={groups.map((g) => ({ id: groupId(g.name), label: g.name }))}
    >
      {(fw) => (
        <>
          {groups.map((g) => (
            <section key={g.name} aria-labelledby={groupId(g.name)} className="u-mt ip-group">
              <h2 id={groupId(g.name)}>{g.name}</h2>
              <ul className="u-list ip-cards">
                {g.items.map((name) => {
                  const item = byName.get(name)
                  const target = POINTERS[name]
                  if (!item && target) {
                    return (
                      <li key={name}>
                        <a
                          href={`/ui/components/${name}`}
                          className="ip-card"
                          data-ui-pointer={name}
                        >
                          <span className="u-stage ip-thumb" aria-hidden="true">
                            <span>{titleOf(name)}</span>
                          </span>
                          <span className="u-row">
                            <span className="ip-card-name">{titleOf(name)}</span>
                            <span className="u-meta">
                              see {byName.get(target)?.title ?? titleOf(target)}
                            </span>
                          </span>
                        </a>
                      </li>
                    )
                  }
                  if (!item && DOCS_ONLY.has(name)) {
                    return (
                      <li key={name}>
                        <a
                          href={`/ui/components/${name}`}
                          className="ip-card"
                          data-ui-docs-only={name}
                        >
                          <span className="u-stage ip-thumb" aria-hidden="true">
                            <span>{titleOf(name)}</span>
                          </span>
                          <span className="u-row">
                            <span className="ip-card-name">{titleOf(name)}</span>
                            <span className="u-meta">docs page</span>
                          </span>
                        </a>
                      </li>
                    )
                  }
                  if (!item) {
                    return (
                      <li key={name}>
                        <div className="ip-card ui-soon" data-ui-soon={name}>
                          <span className="u-stage ip-thumb" aria-hidden="true">
                            <span>{titleOf(name)}</span>
                          </span>
                          <span className="u-row">
                            <span className="ip-card-name">{titleOf(name)}</span>
                            <span className="u-meta">
                              coming soon
                            </span>
                          </span>
                        </div>
                      </li>
                    )
                  }
                  return (
                    <li key={name}>
                      <a
                        href={`/ui/components/${name}`}
                        className="ip-card"
                        data-ui-item={name}
                        data-ready={item.ready.includes(fw.id) || undefined}
                      >
                        <span className="u-stage ip-thumb" aria-hidden="true">
                          <span>{item.title}</span>
                        </span>
                        <span className="u-row">
                          <span className="ip-card-name">{item.title}</span>
                          <span
                            className="u-row ui-fws"
                            aria-label={`Ready in ${item.ready.join(', ')}`}
                          >
                            {byBoardOrder(frameworks)
                              .filter((f) => item.ready.includes(f.id))
                              .map((f) => (
                                <span
                                  key={f.id}
                                  className="ds-dot"
                                  style={{ background: f.color }}
                                  title={f.label}
                                />
                              ))}
                          </span>
                        </span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </UiLayout>
  )
}
