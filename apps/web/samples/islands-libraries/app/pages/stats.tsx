import { Island } from "@hamur/adapter-react"
import Ticker from "#app/islands/solid/Ticker"
import Chart from "#app/islands/vue/Chart"

export default function Stats() {
  return (
    <>
      <Island component={Chart} props={{ points: [12, 18, 9, 30] }} on="visible" />
      <Island component={Ticker} props={{ cents: 1250 }} />
    </>
  )
}
