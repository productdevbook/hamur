import { GroupedBar } from '@unovis/ts'
import { ChartContainer, type ChartConfig } from '@hamur/ui/solid/chart'

type Datum = { month: string; desktop: number }

const data: Datum[] = [{ month: 'January', desktop: 186 }]
const config = { desktop: { label: 'Desktop', color: '#2563eb' } } satisfies ChartConfig

export default function Chart() {
  return (
    <>
      <p>marker-only-solid</p>
      <ChartContainer
        config={config}
        data={data}
        index="month"
        components={[new GroupedBar<Datum>({ x: (_, i) => i, y: (d) => d.desktop })]}
      />
    </>
  )
}
