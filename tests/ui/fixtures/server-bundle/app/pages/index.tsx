import { Island } from '@hamur/adapter-react'
import { ChartContainer, type ChartConfig } from '@hamur/ui/react/chart'
import AngularChart from '#app/islands/angular/Chart'
import SolidChart from '#app/islands/solid/Chart'
import SvelteChart from '#app/islands/svelte/Chart'
import VueChart from '#app/islands/vue/Chart'

const data = [
  { month: 'January', desktop: 186 },
  { month: 'February', desktop: 305 },
]

const config = { desktop: { label: 'Desktop', color: '#2563eb' } } satisfies ChartConfig

export default function Page() {
  return (
    <main>
      <ChartContainer config={config} data={data} index="month" />
      <Island component={VueChart} on="only" />
      <Island component={SvelteChart} on="only" />
      <Island component={SolidChart} on="only" />
      <Island component={AngularChart} on="only" />
    </main>
  )
}
