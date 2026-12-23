/** The benchmarks of `bench/`: the newest run as loaves, every run as lines, and how it was measured. */
import { useHead } from '@hamur/adapter-react'
import { useState } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import type { AppRuns, Line } from './runs'
import { alternates } from './lang'
import type { BenchmarksData } from '../../server/home'
import {
  APPS,
  CHARTS,
  LONGER,
  METRICS,
  NAVS,
  P99,
  TRENDS,
  type App,
  type Chart as ChartId,
  type Nav,
  type Trend,
} from './metrics'
import { Lines, Page, WRAP } from './parts'

const COMMANDS = `git clone ${GITHUB_URL}
cd hamur
bun install
bun install --cwd bench
bun bench/run.ts frameworks # with Docker`

const PICK =
  'rounded-full border-2 border-navy font-bold focus-visible:rounded-full aria-pressed:bg-navy aria-pressed:text-white'
const CARD = 'mt-9 rounded-3xl bg-white px-[clamp(20px,2.6vw,36px)]'
const TABLE =
  'w-full min-w-275 border-collapse text-[15px] tabular-nums [&_:is(th,td)]:border-t [&_:is(th,td)]:border-rule [&_:is(th,td)]:px-2 [&_:is(th,td)]:py-3 [&_:is(th,td)]:text-right [&_:is(th,td):first-child]:pl-0 [&_:is(th,td):first-child]:text-left [&_thead_th]:border-t-0 [&_thead_th]:align-bottom [&_thead_th]:leading-[1.3]'

export default function Benchmarks({
  t,
  apps,
  sources,
  navigation,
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
  const [app, setApp] = useState<App>('react')
  const [nav, setNav] = useState<Nav>('navFirst')
  const [trend, setTrend] = useState<Trend>(navigation ? 'navFirst' : 'home')
  const runs = apps[app]
  const line = runs.trends[trend] ?? runs.trends.home!
  const heads = METRICS.map((metric) => (
    <th key={metric} scope="col">
      {words.metrics[metric][0]}
    </th>
  ))
  return (
    <Page t={t} page="benchmarks" path="/benchmarks">
      <div className={`${WRAP} pb-22`}>
        <div className="grid items-end gap-x-16 gap-y-8 pt-[clamp(28px,4vw,56px)] md:grid-cols-[minmax(0,1fr)_minmax(220px,400px)]">
          <div>
            <h1 className="text-[clamp(46px,8vw,116px)]/[0.95] tracking-[-0.025em] wrap-anywhere">
              <Lines text={words.title} />
            </h1>
            <p className="mt-6.5 max-w-190 text-xl/normal">{words.text}</p>
            <p className="mt-6.5 flex items-baseline gap-3 text-lg/normal">
              <span className="size-3 flex-none rounded-full bg-[#1f7a4d]" aria-hidden="true" />
              <span dangerouslySetInnerHTML={{ __html: measured }} />
            </p>
            <div
              className="mt-7.5 flex flex-wrap gap-2"
              data-k="app"
              role="group"
              aria-label={words.app}
            >
              {APPS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`${PICK} min-h-12 px-6.5 text-lg`}
                  aria-pressed={id === app}
                  onClick={() => setApp(id)}
                >
                  {id === 'react' ? 'React' : 'Vue'}
                </button>
              ))}
            </div>
          </div>
          <Oven />
        </div>
        <div className="mt-11 grid gap-x-7 gap-y-9 md:grid-cols-2">
          {navigation && (
            <section className="bk-torn bg-white px-[clamp(20px,2.6vw,36px)] pt-8 pb-10 md:col-span-2">
              <h2 className="text-[28px]/[1.1] wrap-anywhere sm:text-[32px]/[1.1]">
                {words.phone[0]}
              </h2>
              <p className="mt-2.5 text-[17px]/normal">{words.phone[1]}</p>
              <div
                className="mt-5 flex flex-wrap gap-2"
                data-k="nav"
                role="group"
                aria-label={words.phone[0]}
              >
                {NAVS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`${PICK} min-h-11 px-4.5 text-base`}
                    aria-pressed={id === nav}
                    onClick={() => setNav(id)}
                  >
                    {words.metrics[id][0]}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[17px]/normal">
                {words.metrics[nav][1]} {app === 'react' && `${words.reload} `}
                <b>{words.shorter}</b>
              </p>
              <Bars bars={runs.bars[nav]} />
            </section>
          )}
          {CHARTS.map((metric) => (
            <Chart
              key={metric}
              t={words}
              metric={metric}
              app={app}
              bars={runs.bars[metric]}
              source={sources[app]}
            />
          ))}
        </div>
        <section className={`${CARD} py-9`}>
          <h2 className="text-[clamp(34px,3.4vw,46px)]/none">{words.time[0]}</h2>
          <p className="mt-2.5 text-[17px]/normal">{words.time[1]}</p>
          <div
            className="mt-5.5 flex flex-wrap gap-2"
            data-k="trend"
            role="group"
            aria-label={words.time[0]}
          >
            {TRENDS.filter((id) => runs.trends[id]).map((id) => (
              <button
                key={id}
                type="button"
                className={`${PICK} min-h-11 px-4.5 text-base`}
                aria-pressed={id === trend}
                onClick={() => setTrend(id)}
              >
                {words.metrics[id][0]}
              </button>
            ))}
          </div>
          <div
            className="mt-5 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label={words.metrics[trend][0]}
          >
            <TrendLines {...line} dates={runs.dates} label={words.metrics[trend][0]} />
          </div>
        </section>
        <section className={`${CARD} py-9`}>
          <h2 className="text-[clamp(34px,3.4vw,46px)]/none">{words.past[0]}</h2>
          <p className="mt-2.5 text-[17px]/normal">{words.past[1]}</p>
          <div
            className="mt-4 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label={words.past[0]}
          >
            <table className={TABLE} data-k="past">
              <thead>
                <tr>
                  <th scope="col">{words.run}</th>
                  <th scope="col">{words.commit}</th>
                  {heads}
                  <th scope="col">{words.ran}</th>
                </tr>
              </thead>
              <tbody>
                {runs.past.map((run) => (
                  <tr key={run.key}>
                    <th scope="row" className="whitespace-nowrap">
                      <time dateTime={run.date}>{run.shown}</time>
                    </th>
                    <td className="font-code">
                      <a href={`${GITHUB_URL}/commit/${run.commit}`}>{run.commit.slice(0, 7)}</a>
                    </td>
                    <Cells cells={run.cells} />
                    <td className="whitespace-nowrap">{run.ran}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <details className={`${CARD} group`}>
          <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3.5 text-[19px] font-bold before:grid before:size-7 before:flex-none before:place-items-center before:rounded-full before:bg-butter before:text-[21px]/none before:content-['+'] group-open:before:content-['−'] [&::-webkit-details-marker]:hidden">
            {words.table}
          </summary>
          <div className="overflow-x-auto pb-7" tabIndex={0} role="region" aria-label={words.table}>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col">{words.framework}</th>
                  {heads}
                </tr>
              </thead>
              <tbody>
                {runs.table.map(({ name, cells }) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <Cells cells={cells} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
      <section className="bg-navy pt-18 pb-19 text-white">
        <div className={`${WRAP} grid gap-x-[clamp(32px,6vw,96px)] gap-y-9 md:grid-cols-2`}>
          <div className="min-w-0">
            <h2 className="text-[clamp(38px,4.4vw,60px)]/none">{words.how.title}</h2>
            <ul className="mt-6.5 text-lg/normal">
              {how.map((line) => (
                <li key={line} className="border-t border-[#40507a] py-3.5 first:border-t-0">
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 text-lg/normal [&_a]:font-semibold [&_a]:text-butter">
            <h2 className="text-[clamp(38px,4.4vw,60px)]/none">{words.bake[0]}</h2>
            <p className="mt-6">{words.bake[1]}</p>
            <pre
              className="mt-5.5 overflow-x-auto rounded-[18px] bg-[#070d1d] px-6 py-5 font-code text-[17px]/[1.7]"
              tabIndex={0}
            >
              {COMMANDS}
            </pre>
            <p className="mt-6">
              <a href={`${GITHUB_URL}/tree/main/bench`}>{words.report}</a>
            </p>
            <p className="mt-6" dangerouslySetInnerHTML={{ __html: wrong }} />
          </div>
        </div>
      </section>
    </Page>
  )
}

function Cells({ cells }: { cells: string[] }) {
  return cells.map((cell, i) => (
    <td key={METRICS[i]} className="whitespace-nowrap">
      {cell}
    </td>
  ))
}

function Chart({
  t,
  metric,
  app,
  bars,
  source,
}: {
  t: BenchmarksData['t']['benchmarks']
  metric: ChartId
  app: App
  bars: AppRuns['bars'][ChartId]
  source: string
}) {
  const [title, note] = t.metrics[metric]
  return (
    <section className="bk-torn bg-white px-[clamp(20px,2.6vw,36px)] pt-8 pb-10">
      <h2 className="text-[28px]/[1.1] wrap-anywhere sm:text-[32px]/[1.1]">{title}</h2>
      <p className="mt-2.5 text-[17px]/normal md:min-h-[2lh]">
        {note.replace('{size}', source)} {metric === 'js' && app === 'react' && `${t.islands} `}
        <b>{LONGER.includes(metric) ? t.longer : t.shorter}</b>
        {(metric === 'home' || metric === 'posts') && ` ${t.metrics[P99[metric]][1]}`}
      </p>
      <Bars bars={bars} />
    </section>
  )
}

function Bars({ bars }: { bars: AppRuns['bars'][ChartId] }) {
  return (
    <ol className="mt-4.5 grid gap-2.5">
      {bars.map(({ name, hamur, shown, part, p99 }) => (
        <li
          key={name}
          className={`grid items-center gap-x-3 gap-y-1 sm:min-h-8.5 sm:grid-cols-[148px_minmax(0,1fr)] ${hamur ? 'text-[#a32a14]' : ''}`}
        >
          <span className="flex flex-wrap items-baseline gap-x-2.5 sm:flex-col sm:items-start sm:gap-x-0">
            <span className="text-[17px]/tight font-semibold">{name}</span>
            {p99 && (
              <small className="text-sm font-normal text-[#4c5d7c] tabular-nums">p99 {p99}</small>
            )}
          </span>
          <span className="flex items-center gap-3">
            <i
              className={`h-8 flex-none rounded-full ${hamur ? 'bg-[repeating-linear-gradient(115deg,transparent_0_18px,#f7d79b_18px_22px,transparent_22px_34px)] bg-[#c9772a]' : 'bg-[repeating-linear-gradient(115deg,transparent_0_18px,#cdbd96_18px_22px,transparent_22px_34px)] bg-[#eadfc4]'}`}
              style={{ width: `calc((100% - 104px) * ${part.toFixed(4)})` }}
            />
            <b className="flex-none text-[19px] tabular-nums">{shown}</b>
          </span>
        </li>
      ))}
    </ol>
  )
}

const LINE: Record<string, { color: string; dash?: string }> = {
  'Hamur bun': { color: '#b8321a' },
  'Hamur node': { color: '#a8500f', dash: '10 7' },
  'Next.js node': { color: '#14213d' },
  'vinext node': { color: '#6b4fa0', dash: '3 7' },
  'TanStack Start node': { color: '#1f7a6d' },
  'Astro node': { color: '#3564a6', dash: '14 6' },
  'Nuxt node': { color: '#1f7a6d' },
}
const LEFT = 96
const RIGHT = 850
const TOP = 24
const BOTTOM = 370
const GAP = 25

/** The middle of each line's label: at the line's end, moved where two would touch. */
function labelled(lines: Line[], y: (value: number) => number) {
  const labels = lines
    .map((line) => ({ line, at: y(line.values.at(-1)!) }))
    .toSorted((a, b) => a.at - b.at)
  labels.forEach((label, i) => {
    if (i > 0) label.at = Math.max(label.at, labels[i - 1].at + GAP)
  })
  labels.toReversed().forEach((label, i) => {
    label.at = Math.min(label.at, BOTTOM + 6 - i * GAP)
  })
  return labels
}

function TrendLines({
  lines,
  max,
  ticks,
  dates,
  label,
}: AppRuns['trends'][Trend] & { dates: string[]; label: string }) {
  const x = (i: number) =>
    dates.length === 1 ? RIGHT : LEFT + (i * (RIGHT - LEFT)) / (dates.length - 1)
  const y = (value: number) => BOTTOM - (value / max) * (BOTTOM - TOP)
  const step = Math.ceil(dates.length / 6)
  const look = ({ framework, runtime }: Line) =>
    LINE[`${framework} ${runtime}`] ?? { color: '#14213d' }
  return (
    <svg
      viewBox="0 0 1200 420"
      role="img"
      aria-label={label}
      className="block h-auto w-full min-w-205"
    >
      {ticks.map((tick, i) => (
        <g key={tick}>
          <path d={`M${LEFT} ${y((max * i) / 2)}H${RIGHT}`} stroke="#d5deea" strokeWidth="2" />
          <text
            x={LEFT - 14}
            y={y((max * i) / 2) + 6}
            textAnchor="end"
            fontSize="17"
            fill="#4c5d7c"
          >
            {tick}
          </text>
        </g>
      ))}
      {dates.map(
        (date, i) =>
          (dates.length - 1 - i) % step === 0 && (
            <text key={i} x={x(i)} y="408" textAnchor="middle" fontSize="17" fill="#4c5d7c">
              {date}
            </text>
          ),
      )}
      {lines.map((line) => {
        const { color, dash } = look(line)
        const hamur = line.framework === 'Hamur'
        const points = line.values.flatMap((value, i) => (value === null ? [] : [[x(i), y(value)]]))
        if (points.length === 0) return null
        return (
          <g key={line.name}>
            <path
              d={`M${points.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join('L')}`}
              fill="none"
              stroke={color}
              strokeWidth={hamur ? 6 : 3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={dash}
            />
            {points.map(([px, py], i) =>
              dates.length <= 10 || i === points.length - 1 ? (
                <circle
                  key={i}
                  cx={px.toFixed(1)}
                  cy={py.toFixed(1)}
                  r={hamur ? 8 : 5.5}
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
              ) : null,
            )}
          </g>
        )
      })}
      {labelled(lines, y).map(({ line, at }) => (
        <text
          key={line.name}
          x={RIGHT + 24}
          y={at + 6}
          fontSize="18"
          fontWeight="700"
          fill={look(line).color}
        >
          {line.name} {line.shown}
        </text>
      ))}
    </svg>
  )
}

function Oven() {
  return (
    <svg
      viewBox="0 0 420 300"
      aria-hidden="true"
      className="block h-auto w-full max-w-65 md:max-w-none"
    >
      <path d="M20 282V190Q20 20 210 20Q400 20 400 190V282Z" fill="#b8321a" />
      <path d="M72 282V196Q74 70 210 68Q346 70 348 196V282Z" fill="#2a0a04" />
      <path d="M94 282V204Q98 92 210 90Q322 92 326 204V282Z" fill="#ff9a2e" />
      <path d="M132 282V220Q138 134 210 132Q282 134 288 220V282Z" fill="#ffd166" />
      <path d="M146 283C136 250 168 226 210 226C252 226 284 250 274 283Z" fill="#c9772a" />
      <path
        d="M178 246q14 6 14 20M204 240q14 6 14 20M232 246q14 6 14 20"
        fill="none"
        stroke="#f7d79b"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <rect y="278" width="420" height="20" rx="8" fill="#14213d" />
    </svg>
  )
}
