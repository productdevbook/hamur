import { read, useData } from "@hamur/adapter-react"
import { useState } from "react"
import { forecast, pinned, plainRead, postRead } from "#server"

async function readHome() {
  await Promise.all([postRead(1), postRead(2)])
  return { weather: await forecast("paris"), double: await pinned(21), plain: await plainRead("a") }
}

export const reads = { home: read(readHome) }

export default function Home() {
  const { weather, double } = useData(reads).home
  const [result, setResult] = useState("idle")
  const call = async (city: string) => {
    try {
      const answer = await forecast(city)
      setResult(`Result: ${answer.city} ${answer.degrees}`)
    } catch (error) {
      const failure = error as { name?: string; status?: number }
      setResult(`Error: ${failure.name} ${failure.status}`)
    }
  }
  return (
    <main>
      <h1 data-city={weather.city}>
        {weather.degrees} degrees in {weather.city}
      </h1>
      <p>{double}</p>
      <button type="button" onClick={() => call("oslo")}>
        Call oslo
      </button>
      <button type="button" onClick={() => call("tokyo")}>
        Call tokyo
      </button>
      <output>{result}</output>
    </main>
  )
}
