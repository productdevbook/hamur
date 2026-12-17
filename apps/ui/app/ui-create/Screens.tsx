/** Whole screens in the theme: a shop front, a dashboard, and the colors of both modes. */
import { VisArea, VisAxis, VisLine } from '@unovis/react'
import { useState } from 'react'
import { Badge } from '@hamur/ui/react/badge'
import { Button } from '@hamur/ui/react/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@hamur/ui/react/card'
import { ChartContainer } from '@hamur/ui/react/chart'
import { Input } from '@hamur/ui/react/input'
import { Progress } from '@hamur/ui/react/progress'
import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '@hamur/ui/react/segment-group'
import { useCopyText } from '../components/LivePreview'
import { colorsOf, type Config, type CreateData, type Mode } from '../lib/ui-create'
import { Icon } from './icons'

const money = (value: number) => `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`

const BREADS = [
  ['Country loaf', 9, 'Wheat and rye, a dark crust.', 'bg-chart-2'],
  ['Seeded rye', 9.5, 'Dense, sour, good for a week.', 'bg-chart-3'],
  ['Simit', 2, 'Molasses and toasted sesame.', 'bg-chart-4'],
  ['Focaccia', 8, 'Olive oil, salt and rosemary.', 'bg-chart-5'],
] as const

function Shop() {
  const [basket, setBasket] = useState<Record<string, number>>({})
  const count = Object.values(basket).reduce((sum, n) => sum + n, 0)
  return (
    <section aria-label="Shop front" className="overflow-hidden rounded-xl border bg-background">
      <header className="flex items-center gap-4 border-b px-5 py-3 text-sm">
        <span className="text-base font-semibold">Mill Lane Bakery</span>
        <nav aria-label="Shop" className="ms-auto hidden gap-4 text-muted-foreground sm:flex">
          <span className="text-foreground">Bread</span>
          <span>Pastry</span>
          <span>Classes</span>
        </nav>
        <Badge variant={count ? 'default' : 'secondary'}>Basket {count}</Badge>
      </header>
      <div className="grid gap-4 px-5 py-10">
        <Badge variant="outline">Out of the oven at seven</Badge>
        <h2 className="max-w-xl text-4xl font-semibold tracking-tight text-balance">
          Bread that takes its time
        </h2>
        <p className="max-w-md text-muted-foreground">
          Four loaves, baked every morning but Monday. Order by six and pick it up warm.
        </p>
        <div className="flex gap-2">
          <Button size="lg">Order for tomorrow</Button>
          <Button size="lg" variant="outline">
            Visit us
          </Button>
        </div>
      </div>
      <div className="grid gap-4 px-5 pb-6 [grid-template-columns:repeat(auto-fit,minmax(13rem,1fr))]">
        {BREADS.map(([name, price, text, fill]) => (
          <Card key={name} className="pt-0">
            <div aria-hidden="true" className={`h-28 ${fill}`} />
            <CardHeader>
              <CardTitle>{name}</CardTitle>
              <CardDescription>{text}</CardDescription>
              <CardAction className="font-medium tabular-nums">${price.toFixed(2)}</CardAction>
            </CardHeader>
            <CardFooter className="mt-auto">
              <Button
                variant="secondary"
                className="w-full"
                aria-label={`Add ${name} to the basket`}
                onClick={() => setBasket((all) => ({ ...all, [name]: (all[name] ?? 0) + 1 }))}
              >
                {basket[name] ? `In the basket: ${basket[name]}` : 'Add to basket'}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </section>
  )
}

type Point = { name: string; value: number }
const points = (names: string[], values: number[]): Point[] =>
  names.map((name, at) => ({ name, value: values[at] }))
const PERIODS: Record<string, { orders: number; data: Point[] }> = {
  Today: {
    orders: 64,
    data: points(['07', '08', '09', '10', '11', '12', '13'], [120, 205, 312, 248, 176, 128, 95]),
  },
  Week: {
    orders: 410,
    data: points(['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], [1190, 1240, 1310, 1480, 1790, 1180]),
  },
  Month: {
    orders: 1728,
    data: points(['Week 1', 'Week 2', 'Week 3', 'Week 4'], [7900, 8240, 8190, 10230]),
  },
}
const revenue = { value: { label: 'Revenue', color: 'var(--chart-3)' } }
const SELLERS: [string, number][] = [
  ['Country loaf', 42],
  ['Seeded rye', 27],
  ['Simit', 19],
  ['Everything else', 12],
]

function Dashboard() {
  const [period, setPeriod] = useState('Week')
  const { orders, data } = PERIODS[period]
  const sum = data.reduce((total, point) => total + point.value, 0)
  const x = (_: Point, at: number) => at
  const y = (point: Point) => point.value
  return (
    <section
      aria-label="Dashboard"
      className="grid overflow-hidden rounded-xl border bg-background lg:grid-cols-[13rem_1fr]"
    >
      <aside className="hidden gap-1 border-e bg-sidebar p-3 text-sm text-sidebar-foreground lg:grid lg:content-start">
        <span className="px-2 py-3 font-semibold">Back office</span>
        {(
          [
            ['house', 'Overview'],
            ['credit-card', 'Orders'],
            ['user', 'Customers'],
            ['calendar', 'Shifts'],
            ['settings', 'Settings'],
          ] as const
        ).map(([icon, name], at) => (
          <span
            key={name}
            className={`flex items-center gap-2 rounded-md px-2 py-2 ${
              at ? '' : 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
            }`}
          >
            <Icon name={icon} className="size-4" />
            {name}
          </span>
        ))}
      </aside>
      <div className="grid min-w-0 content-start gap-4 p-5">
        <header className="flex flex-wrap items-center gap-3">
          <h2 className="me-auto text-2xl font-semibold tracking-tight">Overview</h2>
          <Input aria-label="Search orders" placeholder="Search orders" className="w-44" />
          <SegmentGroup
            aria-label="Period"
            value={period}
            onValueChange={(value) => setPeriod(String(value))}
          >
            <SegmentGroupIndicator />
            {Object.keys(PERIODS).map((name) => (
              <SegmentGroupItem key={name} value={name}>
                {name}
              </SegmentGroupItem>
            ))}
          </SegmentGroup>
        </header>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['Revenue', money(sum)],
            ['Orders', orders.toLocaleString('en-US')],
            ['Average order', money(sum / orders)],
          ].map(([name, value]) => (
            <Card key={name} size="sm">
              <CardHeader>
                <CardDescription>{name}</CardDescription>
                <CardTitle className="text-2xl tabular-nums group-data-[size=sm]/card:text-2xl">
                  {value}
                </CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Revenue</CardTitle>
              <CardDescription>
                Peak {money(Math.max(...data.map((point) => point.value)))}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={revenue} data={data} index="name" className="h-52 w-full">
                <VisArea x={x} y={y} color="var(--color-value)" opacity={0.2} />
                <VisLine x={x} y={y} color="var(--color-value)" />
                <VisAxis
                  type="x"
                  tickValues={data.map((_, at) => at)}
                  tickFormat={(at: number | Date) => data[Number(at)]?.name ?? ''}
                />
              </ChartContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Best sellers</CardTitle>
              <CardDescription>Share of the loaves sold</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm">
              {SELLERS.map(([name, share]) => (
                <div key={name} className="grid gap-2">
                  <div className="flex justify-between">
                    <span>{name}</span>
                    <span className="text-muted-foreground tabular-nums">{share}%</span>
                  </div>
                  <Progress value={share} aria-label={name} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}

function ModePanel({ config, data, mode }: { config: Config; data: CreateData; mode: Mode }) {
  const copy = useCopyText()
  const colors = colorsOf(config, mode, data.bases)
  return (
    <section
      aria-label={`${mode} mode colors`}
      className="uc-mode"
      style={{
        background: colors.background,
        color: colors.foreground,
        borderColor: colors.border,
      }}
    >
      <h2>{mode === 'light' ? 'Light' : 'Dark'}</h2>
      <p style={{ color: colors['muted-foreground'] }}>Click a color to copy its value.</p>
      <ul>
        {Object.entries(colors).map(([name, value]) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => void copy(value, `--${name} copied`)}
              title={value}
            >
              <span aria-hidden="true" style={{ background: value, borderColor: colors.border }} />
              {name}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Screens({ config, data }: { config: Config; data: CreateData }) {
  return (
    <div className="grid gap-6">
      <Shop />
      <Dashboard />
      <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr))]">
        <ModePanel config={config} data={data} mode="light" />
        <ModePanel config={config} data={data} mode="dark" />
      </div>
    </div>
  )
}
