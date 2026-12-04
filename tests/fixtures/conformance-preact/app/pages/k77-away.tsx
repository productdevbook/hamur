import { useData } from "@hamur/adapter-preact"

export default function K77Away() {
  const data = useData()
  return (
    <main>
      <h1>K77 away</h1>
      <p>{`Data: ${JSON.stringify(data)}`}</p>
    </main>
  )
}
