/** The benchmarks of `bench/`: the newest run as keys as long as their number, every run as lines, and how it was measured. */
import { useHead } from '@hamur/adapter-react'
import { useEffect, useRef, useState } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import type { BenchmarksData } from '../../server/home'
import { useFrameworkParam } from '../components/links'
import { CodeBlock, Wall } from '../components/parts'
import { ScrollBox } from '../components/ScrollBox'
import { Shell } from '../components/Shell'
import { alternates } from './lang'
import { APPS, CHARTS, LONGER, METRICS, P99, type App, type Chart } from './metrics'
import type { AppRuns, Line } from './runs'
import '../lib/benchmarks.css'

const COMMANDS = `git clone ${GITHUB_URL}
cd hamur
bun install
bun install --cwd bench
bun bench/run.ts frameworks # with Docker`

const NAMES: Record<App, string> = { react: 'React', vue: 'Vue' }

export default function Benchmarks({
  t,
  apps,
  sources,
  measured,
  wrong,
  how,
  share,
}: BenchmarksData) {
  const words = t.benchmarks
  useHead({
    title: share.title,
    meta: [{ name: 'description', content: words.text }],
    link: alternates('/benchmarks'),
  })
  const framework = useFrameworkParam()
  const [chosen, setApp] = useState<App | null>(null)
  const app = chosen ?? (framework[0].id === 'vue' ? 'vue' : 'react')
  const runs = apps[app]
  const charts = CHARTS.filter((id) => runs.trends[id])
  const [chart, setChart] = useState<Chart>(charts[0])
  const [title, note] = words.metrics[chart]
  const notes = [
    note.replace('{size}', sources[app]),
    chart.startsWith('nav') && words.phone,
    chart.startsWith('nav') && app === 'react' && words.reload,
    chart === 'js' && app === 'react' && words.islands,
    LONGER.includes(chart) ? words.longer : words.shorter,
    (chart === 'home' || chart === 'posts') && words.metrics[P99[chart]][1],
  ]
  return (
    <Shell area="benchmarks" t={t} path="/benchmarks" framework={framework}>
      <Wall
        title={words.title}
        lead={words.text}
        actions={
          <div className="bm-seg" role="group" aria-label={words.app} data-k="app">
            {APPS.map((id) => (
              <button key={id} type="button" aria-pressed={id === app} onClick={() => setApp(id)}>
                {NAMES[id]}
              </button>
            ))}
          </div>
        }
      >
        <div className="bm-now">
          <div className="bm-pick" role="group" aria-label={words.figure} data-k="metric">
            {charts.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === chart}
                onClick={() => setChart(id)}
              >
                {words.metrics[id][0]}
              </button>
            ))}
          </div>
          <section className="u-case bm-case" aria-labelledby="bm-chart">
            <h2 id="bm-chart">{title}</h2>
            <p>{notes.filter(Boolean).join(' ')}</p>
            <Bars bars={runs.bars[chart]} />
          </section>
        </div>
      </Wall>
      <section className="u-split bm-part">
        <div>
          <h2>{words.time[0]}</h2>
          <p className="u-lead">
            <strong>{title}.</strong> {words.time[1]}
          </p>
        </div>
        <Trend {...runs.trends[chart]!} dates={runs.dates} label={`${title}, ${NAMES[app]}`} />
      </section>
      <section className="bm-part bm-full">
        <h2>{words.table}</h2>
        <p className="u-lead" dangerouslySetInnerHTML={{ __html: measured }} />
        {APPS.map((id) => {
          const name = words.apps.replace('{name}', NAMES[id])
          return (
            <section key={id}>
              <h3>{name}</h3>
              <ScrollBox label={name}>
                <table className="u-tbl bm-table">
                  <thead>
                    <tr>
                      <th scope="col">{words.framework}</th>
                      <Heads words={words} />
                    </tr>
                  </thead>
                  <tbody>
                    {apps[id].table.map((row) => (
                      <tr key={row.name}>
                        <th scope="row">
                          {row.name} {row.version && <small>{row.version}</small>}
                        </th>
                        <Cells cells={row.cells} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollBox>
            </section>
          )
        })}
      </section>
      <section className="u-split bm-part">
        <div>
          <h2>{words.how.title}</h2>
          <p>
            <a className="u-btn" href={`${GITHUB_URL}/tree/main/bench`} rel="noreferrer">
              {words.report}
            </a>
          </p>
        </div>
        <div className="u-prose">
          {how.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p dangerouslySetInnerHTML={{ __html: wrong }} />
          <h3>{words.bake[0]}</h3>
          <p>{words.bake[1]}</p>
          <CodeBlock code={COMMANDS} lang="bash" />
        </div>
      </section>
      <section className="bm-part bm-full">
        <h2>{words.past[0]}</h2>
        <p className="u-lead">
          <strong>{words.apps.replace('{name}', NAMES[app])}.</strong> {words.past[1]}
        </p>
        <ScrollBox label={words.past[0]}>
          <table className="u-tbl bm-table" data-k="past">
            <thead>
              <tr>
                <th scope="col">{words.run}</th>
                <th scope="col">{words.commit}</th>
                <Heads words={words} />
                <th scope="col">{words.ran}</th>
              </tr>
            </thead>
            <tbody>
              {runs.past.map((run) => (
                <tr key={run.key}>
                  <th scope="row">
                    <time dateTime={run.date}>{run.shown}</time>
                  </th>
                  <td>
                    <a href={`${GITHUB_URL}/commit/${run.commit}`} rel="noreferrer">
                      {run.commit.slice(0, 7)}
                    </a>
                  </td>
                  <Cells cells={run.cells} />
                  <td>{run.ran}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      </section>
    </Shell>
  )
}

const Heads = ({ words }: { words: BenchmarksData['t']['benchmarks'] }) =>
  METRICS.map((metric) => (
    <th key={metric} scope="col" data-num="">
      {words.metrics[metric][0]}
    </th>
  ))

const Cells = ({ cells }: { cells: string[] }) =>
  cells.map((cell, i) => (
    <td key={METRICS[i]} data-num="">
      {cell}
    </td>
  ))

/** The shortest key that still looks like one, in percent. */
const SHORTEST = 4

function Bars({ bars }: { bars: AppRuns['bars'][Chart] }) {
  return (
    <ol className="bm-bars">
      {bars.map(({ name, hamur, shown, part, p99 }) => (
        <li key={name} data-hamur={hamur ? '' : undefined}>
          <span>
            {name} {p99 && <small>p99 {p99}</small>}
          </span>
          <span>
            <i
              className="u-cap"
              aria-hidden="true"
              style={{ width: `${Math.max(SHORTEST, part * 100).toFixed(2)}%` }}
            />
          </span>
          <b>{shown}</b>
        </li>
      ))}
    </ol>
  )
}

const WIDTH = 760
const HEIGHT = 300
const LEFT = 58
const RIGHT = WIDTH - 140
const TOP = 20
const BOTTOM = HEIGHT - 34
const GAP = 17

/** The middle of each line's label: at the line's end, moved where two would touch. */
function labelled(lines: Line[], y: (value: number) => number) {
  const labels = lines
    .map((line) => ({ line, at: y(line.values.at(-1)!) }))
    .toSorted((a, b) => a.at - b.at)
  labels.forEach((label, i) => {
    if (i > 0) label.at = Math.max(label.at, labels[i - 1].at + GAP)
  })
  labels.toReversed().forEach((label, i) => {
    label.at = Math.min(label.at, BOTTOM - i * GAP)
  })
  return labels
}

function Trend({
  lines,
  max,
  ticks,
  dates,
  label,
}: NonNullable<AppRuns['trends'][Chart]> & { dates: string[]; label: string }) {
  const frame = useRef<HTMLDivElement>(null)
  // On a narrow window the box scrolls, and the newest run is at its end.
  useEffect(() => {
    const box = frame.current!.firstElementChild!
    box.scrollLeft = box.scrollWidth
  }, [label])
  const x = (i: number) =>
    dates.length === 1 ? RIGHT : LEFT + (i * (RIGHT - LEFT)) / (dates.length - 1)
  const y = (value: number) => BOTTOM - (value / max) * (BOTTOM - TOP)
  const look = ({ framework, runtime }: Line) => (framework === 'Hamur' ? runtime : undefined)
  return (
    <div ref={frame}>
      <ScrollBox label={label}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label} className="bm-trend">
          {ticks.map((tick, i) => (
            <g key={i}>
              <path d={`M${LEFT} ${y((max * i) / 2)}H${RIGHT}`} />
              <text x={LEFT - 8} y={y((max * i) / 2) + 5} textAnchor="end">
                {tick}
              </text>
            </g>
          ))}
          {lines.map((line) => {
            const points = line.values.flatMap((value, i) =>
              value === null ? [] : [`${x(i).toFixed(1)} ${y(value).toFixed(1)}`],
            )
            return (
              <path key={line.name} data-line={look(line) ?? 'other'} d={`M${points.join('L')}`} />
            )
          })}
          {labelled(lines, y).map(({ line, at }) => (
            <text key={line.name} x={RIGHT + 8} y={at + 5} data-name={look(line) && ''}>
              {line.name}
            </text>
          ))}
          <text x={LEFT} y={HEIGHT - 6}>
            {dates[0]}
          </text>
          <text x={RIGHT} y={HEIGHT - 6} textAnchor="end">
            {dates.at(-1)}
          </text>
        </svg>
      </ScrollBox>
    </div>
  )
}
