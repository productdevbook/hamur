import { useAsyncData, useRoute } from "@hamur/adapter-react"
import { getForecast } from "#server"

export default function Forecast() {
  const { city } = useRoute().params
  const { data, error } = useAsyncData(getForecast, () => ({ city: String(city) }))
  if (error) return <p>{error.message}</p>
  if (!data) return <p>Loading</p>
  return (
    <p>
      {data.city}: {data.celsius} °C
    </p>
  )
}
