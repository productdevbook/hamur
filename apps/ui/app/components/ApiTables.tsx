/**
 * API reference: one part to open per row, in the data's order, its name in the framework, its one
 * line and the element it renders; a table Prop, Type, Default with each prop's name in the
 * framework (events in the framework's syntax: `onOpenChange`, `@open-change`, `(openChange)`); its
 * data attributes and CSS variables. `className`, `style` and `render` once, as the shared props.
 * Generated from `scripts/ui/reports/docs/<id>.json`; nothing here names a part or a prop.
 */
import {
  SHARED_PROPS,
  describe,
  elementOf,
  nf,
  partTitle,
  propName,
  type ApiFw,
  type PartData,
} from '../lib/data'
import { useEffect, useRef, type ReactNode } from 'react'
import { named } from '../lib/live'
import { inline, plain } from '../lib/md'
import { firstSentence, ownProps, type Ctx } from '../lib/sections'
import { ScrollBox } from './ScrollBox'

const article = (el: string) => (/^<[aeiou]/i.test(el) ? 'an' : 'a')

/** The part's line: the data's description, then the element it renders. */
function PartLine({ part }: { part: PartData }) {
  const el = elementOf(part)
  const own = describe(part)
  const none = /Doesn't render its own/.test(part.description)
  return (
    <p className="u-p">
      {plain(named(own))}
      {own && (el || none) ? ' ' : ''}
      {el ? (
        <>
          Renders {article(el)} <code>{el}</code>.
        </>
      ) : none ? (
        'Doesn’t render its own element.'
      ) : null}
    </p>
  )
}

/** Opens the part an address (`#api-Popup`) names: on load, and when the contents' link is used. */
function useOpenedByAddress() {
  const reference = useRef<HTMLElement>(null)
  useEffect(() => {
    const open = () => {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)))
      const part = target?.closest('details')
      if (part && reference.current?.contains(part)) part.open = true
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])
  return reference
}

export function ApiReference({
  ctx,
  note,
  web,
}: {
  ctx: Ctx
  note?: ReactNode
  /** Name the props as the web elements have them, not as the framework of `ctx` does. */
  web?: boolean
}) {
  const data = ctx.data
  const reference = useOpenedByAddress()
  const fw: ApiFw = web ? 'web' : ctx.fwId
  const syntax = web ? 'Web' : ctx.fw.label
  if (!data)
    return (
      <section aria-labelledby="api">
        <h2 id="api" className="u-h2">
          API reference
        </h2>
        <p className="u-p">The API reference for {ctx.comp.label} is not generated yet.</p>
      </section>
    )
  if (!data.parts.length)
    return (
      <section aria-labelledby="api" data-api-props={0} data-api-parts={0}>
        <h2 id="api" className="u-h2">
          API reference
        </h2>
        <p className="u-p">
          {ctx.comp.label} has no parts. It is {nf(data.otherExports.length)} functions you call.
        </p>
        <AttrTable caption="Functions" head="Function" rows={data.otherExports} />
      </section>
    )
  const count = data.parts.reduce((n, p) => n + ownProps(p, fw).length, 0)
  const shared = SHARED_PROPS.map((name) => {
    const owner = data.parts.find((p) => p.props.some((x) => x.name === name))
    const prop = owner?.props.find((x) => x.name === name)
    return prop && owner ? { prop, owner } : null
  }).filter((x): x is NonNullable<typeof x> => !!x)

  return (
    <section
      ref={reference}
      aria-labelledby="api"
      data-api-props={count}
      data-api-parts={data.parts.length}
    >
      <h2 id="api" className="u-h2">
        API reference
      </h2>
      <p className="u-p">
        {nf(count)} props across {nf(data.parts.length)} parts, in {syntax} syntax.
        {shared.length > 0 &&
          ` ${shared.map((s) => s.prop.name).join(', ')} are listed once, under Shared props.`}
      </p>
      {note}
      {data.parts.map((part) => {
        const props = ownProps(part, fw)
        return (
          <details key={part.name} className="u-details cp-part" data-api-part={part.name}>
            <summary>
              <h3 id={`api-${part.name}`}>
                {part.name} <code>{partTitle(data.component, part.name, fw, part.element)}</code>
              </h3>
              <span className="u-muted">
                {props.length === 1 ? '1 prop' : `${props.length} props`}
              </span>
            </summary>
            <PartLine part={part} />
            {props.length > 0 && (
              <ScrollBox label={`${part.name} props`}>
                <table className="u-tbl" data-api-table={part.name}>
                  <caption className="sr">{part.name} props</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="cp-w34">
                        Prop
                      </th>
                      <th scope="col">Type</th>
                      <th scope="col" className="cp-w18">
                        Default
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {props.map((prop) => (
                      <tr key={prop.name} data-prop={prop.name}>
                        <td>
                          <code>{propName(prop, fw)}</code>
                          {prop.required && <span className="cp-badge">required</span>}
                          {prop.description && (
                            <span
                              className="cp-desc"
                              dangerouslySetInnerHTML={{
                                __html: named(
                                  inline(firstSentence(prop.description.split('\n')[0])),
                                ),
                              }}
                            />
                          )}
                        </td>
                        <td>
                          <code className="cp-ty">{prop.type}</code>
                        </td>
                        <td>
                          <code className="cp-ty">{prop.default ?? '—'}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollBox>
            )}
            {part.dataAttributes.length > 0 && (
              <AttrTable
                caption={`${part.name} data attributes`}
                head="Data attribute"
                rows={part.dataAttributes}
              />
            )}
            {part.cssVariables.length > 0 && (
              <AttrTable
                caption={`${part.name} CSS variables`}
                head="CSS variable"
                rows={part.cssVariables}
              />
            )}
          </details>
        )
      })}
      {shared.length > 0 && (
        <details className="u-details cp-part" data-shared-props="">
          <summary>
            <h3 id="api-shared">Shared props</h3>
          </summary>
          <p className="u-p">Every part that renders an element takes these.</p>
          <ScrollBox label="Shared props">
            <table className="u-tbl">
              <caption className="sr">Shared props</caption>
              <thead>
                <tr>
                  <th scope="col" className="cp-w34">
                    Prop
                  </th>
                  <th scope="col">Type</th>
                </tr>
              </thead>
              <tbody>
                {shared.map(({ prop, owner }) => (
                  <tr key={prop.name}>
                    <td>
                      <code>{propName(prop, fw)}</code>
                      <span className="cp-desc">
                        {plain(named(prop.description.split('\n\n')[0]))}
                      </span>
                    </td>
                    <td>
                      <code className="cp-ty">
                        {prop.type
                          .replaceAll(`${owner.export}State`, 'State')
                          .replace(/\b\w+State\b/g, 'State')}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollBox>
        </details>
      )}
    </section>
  )
}

function AttrTable({
  caption,
  head,
  rows,
}: {
  caption: string
  head: string
  rows: { name: string; description: string }[]
}) {
  return (
    <ScrollBox label={caption}>
      <table className="u-tbl">
        <caption className="sr">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="cp-w34">
              {head}
            </th>
            <th scope="col">Description</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.name}>
              <td>
                <code>{a.name}</code>
              </td>
              <td
                className="u-muted"
                dangerouslySetInnerHTML={{ __html: named(inline(a.description)) }}
              />
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollBox>
  )
}
