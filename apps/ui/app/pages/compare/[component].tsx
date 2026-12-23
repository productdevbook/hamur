/**
 * `/compare/:component`: one component live in the five frameworks at once, with the event each
 * gets; then the example in each, what is measured, the names of its options and the rendered
 * popup. Prerendered for each component with a popup.
 */
import { param, read, useData, useHead, useRouter } from '@hamur/adapter-react'
import { getCompare, listCompareParams } from '#server'
import { Combobox } from '@hamur/ui-react/combobox'
import { Tabs } from '@hamur/ui-react/tabs'
import type { PageMeta } from 'hamur/app'
import { useMemo, useState } from 'react'
import { track } from '../../../../ui-showcase/src/api'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { ComparePopups, CompareTiles, useCompare } from '../../components/CompareTiles'
import { Icon } from '../../components/icons'
import { useFrameworkParam } from '../../components/links'
import { CodeBlock, Section, Wall } from '../../components/parts'
import { ScrollBox } from '../../components/ScrollBox'
import { Shell } from '../../components/Shell'
import { compareHref, type CompareData, type Pick } from '../../lib/compare'
import { NOT_MEASURED } from '../../lib/metrics'
import { hrefOf } from '../../lib/sections'
import { webFramework } from '../../lib/web-info'
import '../../lib/compare-page.css'

const AND = new Intl.ListFormat('en-GB')

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listCompareParams
export const reads = { page: read(getCompare, { component: param('component') }) }

export default function ComparePage() {
  const info = useData(reads).page
  useHead({
    title: `Compare ${info.label}`,
    meta: [
      {
        name: 'description',
        content: `${info.label} live in React, Vue, Svelte, Angular and Solid, side by side.`,
      },
    ],
    link: info.styles ? [{ rel: 'stylesheet', href: info.styles }] : [],
  })
  const [fw, setFramework] = useFrameworkParam()
  const compare = useCompare(info)
  const together = info.fws.filter((f) => f.controlled).map((f) => f.label)
  const every =
    together.length === info.fws.length
      ? 'Every frame opens, and each reports'
      : `${AND.format(together)} open together, and each reports`
  return (
    <Shell area="components" framework={[fw, setFramework]}>
      <div className="cx-head">
        <Wall
          compact
          crumb={
            <>
              <a href={`/compare?framework=${fw.id}`}>Compare</a>
              <a href={hrefOf(fw.id, info.id)} data-action="docs">
                {info.label} docs
              </a>
            </>
          }
          title={`${info.label}, five times`}
          lead={`${info.enter ? 'Press Enter once.' : 'Open one frame.'} ${every} the event it got and why.`}
          actions={
            <div className="u-acts">
              <label className="u-act cx-together">
                <input
                  type="checkbox"
                  checked={compare.together}
                  onChange={(e) => {
                    compare.moveTogether(e.currentTarget.checked)
                    track('compare_sync', { on: String(e.currentTarget.checked) })
                  }}
                  data-cmp-sync=""
                />
                Move together
              </label>
              <button type="button" className="u-act" onClick={compare.closeAll} data-cmp-reset="">
                Close all
              </button>
              <ComparePicker info={info} fw={fw.id} />
            </div>
          }
        >
          <CompareTiles info={info} compare={compare} />
        </Wall>
      </div>
      <div className="ds-wide cx-body">
        <div className="u-prose">
          <Section id="code" title="Code">
            <CompareCode info={info} fw={fw.id} setFramework={setFramework} />
          </Section>
          <Section id="metrics" title="Measured">
            <Measured info={info} />
          </Section>
          <Section id="naming" title="Names">
            <Names info={info} />
          </Section>
          <Section id="popup" title="The popup">
            <ComparePopups info={info} compare={compare} />
            <p>
              <a
                href={`${GITHUB_URL}/issues/new?title=${encodeURIComponent(`Compare: ${info.label} differs between frameworks`)}`}
              >
                Report a difference
              </a>
            </p>
          </Section>
          <Pager info={info} fw={fw.id} />
        </div>
      </div>
    </Shell>
  )
}

/* The picker: the components with a Compare page, by group. */

interface Group {
  value: string
  items: Pick[]
}
const matches = (p: Pick, query: string) => {
  const q = query.trim().toLowerCase()
  return !q || p.label.toLowerCase().includes(q) || p.group.toLowerCase().includes(q)
}

function ComparePicker({ info, fw }: { info: CompareData; fw: string }) {
  const { navigate } = useRouter()
  const [query, setQuery] = useState('')
  const items = useMemo<Group[]>(() => {
    const out: Group[] = []
    for (const p of info.picks) {
      const g =
        out.find((x) => x.value === p.group) ?? out[out.push({ value: p.group, items: [] }) - 1]
      g.items.push(p)
    }
    return out
  }, [info.picks])
  const current = info.picks.find((p) => p.id === info.id) ?? null
  return (
    <Combobox.Root<Pick>
      items={items}
      value={current}
      onValueChange={(p) => {
        if (!p || p.id === info.id) return
        track('compare_component', { component: p.id })
        void navigate(compareHref(p.id, fw))
      }}
      onOpenChange={(next) => {
        if (!next) setQuery('')
      }}
      inputValue={query}
      onInputValueChange={(v, details) => {
        if (details.reason === 'input-change' || details.reason === 'input-clear') setQuery(v)
      }}
      filter={matches}
      itemToStringLabel={(p) => p.label}
      itemToStringValue={(p) => p.id}
      isItemEqualToValue={(a, b) => a.id === b.id}
      autoHighlight
    >
      <Combobox.Trigger className="u-act" aria-label="Another component" data-cmp-picker="">
        Another component
        <Icon name="chevron" size={12} />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner className="ds-layer" align="end" sideOffset={6}>
          <Combobox.Popup className="ds-pick cx-pop" aria-label="Components with a Compare page">
            <label className="ds-pick-search">
              <Icon name="search" size={14} />
              <Combobox.Input placeholder="Search components" aria-label="Search components" />
            </label>
            <div className="ds-pick-list">
              <Combobox.Empty className="ds-pick-empty">
                No component named “{query.trim()}”.
              </Combobox.Empty>
              <Combobox.List>
                {(group: Group) => (
                  <Combobox.Group key={group.value} items={group.items}>
                    <Combobox.GroupLabel className="ds-pick-label">
                      {group.value}
                    </Combobox.GroupLabel>
                    <Combobox.Collection>
                      {(p: Pick) => (
                        <Combobox.Item
                          key={p.id}
                          value={p}
                          className="ds-pick-item"
                          data-component={p.id}
                        >
                          <span className="ds-grow">{p.label}</span>
                          <Combobox.ItemIndicator>
                            <Icon name="check" size={14} />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </div>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

/** The example's file in each framework, under the framework tabs. */
function CompareCode({
  info,
  fw,
  setFramework,
}: {
  info: CompareData
  fw: string
  setFramework: (id: string) => void
}) {
  const shown = info.codes.find((code) => code.id === fw) ?? info.codes[0]
  return (
    <>
      <Tabs.Root value={shown.id} onValueChange={(v) => v !== shown.id && setFramework(String(v))}>
        <Tabs.Panel
          value={shown.id}
          className="cx-code"
          aria-label={`${shown.label} code, ${shown.file}`}
          data-cmp-source={shown.id}
        >
          <CodeBlock
            code={shown.code}
            lang={shown.lang}
            name={shown.file}
            tabs={
              <Tabs.List className="u-tabs" aria-label="Framework">
                {info.codes.map((code) => (
                  <Tabs.Tab
                    key={code.id}
                    value={code.id}
                    className="u-tab"
                    data-framework={code.id}
                  >
                    {code.id === webFramework.id ? 'Web Components' : code.label}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            }
          />
        </Tabs.Panel>
      </Tabs.Root>
      <p className="u-note">
        Each frame above runs its file.{' '}
        <a href={`${GITHUB_URL}/tree/main/apps/ui-examples/app/islands`}>The examples on GitHub</a>
      </p>
    </>
  )
}

function Measured({ info }: { info: CompareData }) {
  const { loads, chromium, name, date } = info.machine
  return (
    <>
      <ScrollBox label={`${info.label}, measured`}>
        <table className="u-tbl cx-tbl">
          <thead>
            <tr>
              <th scope="col">{info.label}</th>
              {info.fws.map((f) => (
                <th key={f.id} scope="col" data-num="">
                  {f.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {info.measured.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {info.fws.map((f) => (
                  <td key={f.id} data-num="">
                    {row.values[f.id] ?? <None label={NOT_MEASURED} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
      <p className="u-note">
        Times and memory: median of {loads} page loads in Chromium {chromium}
        {name && ` on ${name}`}, measured {date}.{' '}
        <a href={`${GITHUB_URL}/blob/main/reports/perf.md`}>How we measure</a>
      </p>
    </>
  )
}

const None = ({ label }: { label: string }) => (
  <span className="u-muted">
    <span aria-hidden="true">·</span>
    <span className="sr">{label}</span>
  </span>
)

function Names({ info }: { info: CompareData }) {
  const columns = [...info.fws, { id: webFramework.id, label: 'Web Components' }]
  return (
    <>
      <p>The same options and events, written the way each framework writes them.</p>
      <ScrollBox label="Names in each framework">
        <table className="u-tbl cx-tbl">
          <thead>
            <tr>
              <th scope="col">Part</th>
              {columns.map((f) => (
                <th key={f.id} scope="col">
                  {f.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {info.names.map((row) => (
              <tr key={`${row.part}.${row.names.react}`} data-name={row.names.react}>
                <th scope="row">{row.part}</th>
                {columns.map((f) => (
                  <td key={f.id}>
                    {row.names[f.id] == null ? (
                      <None label={`Not in ${f.label}`} />
                    ) : (
                      <code>{row.names[f.id]}</code>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
    </>
  )
}

/** The Compare pages before and after this one, A to Z. */
function Pager({ info, fw }: { info: CompareData; fw: string }) {
  const sorted = info.picks.toSorted((a, b) => a.label.localeCompare(b.label, 'en'))
  const i = sorted.findIndex((p) => p.id === info.id)
  const prev = sorted[i - 1]
  const next = sorted[i + 1]
  return (
    <nav aria-label="Pagination" className="u-pager">
      {prev && (
        <a href={compareHref(prev.id, fw)} rel="prev">
          <span>Previous</span>
          {prev.label}
        </a>
      )}
      <a href={next ? compareHref(next.id, fw) : `/compare?framework=${fw}`} rel="next">
        <span>Next</span>
        {next ? next.label : `All ${sorted.length} components`}
      </a>
    </nav>
  )
}
