import { param, read, useData } from "@hamur/adapter-react"
import { getForecast } from "#server"

export const reads = { forecast: read(getForecast, { city: param("city") }) }

export default function Forecast() {
  const { forecast } = useData(reads)
  return (
    <p>
      {forecast.city}: {forecast.celsius} °C
    </p>
  )
}
