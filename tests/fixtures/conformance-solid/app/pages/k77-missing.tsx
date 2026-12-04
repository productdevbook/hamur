import { useData } from "@hamur/adapter-solid"

export default function K77Missing() {
  const data = useData()
  return (
    <main>
      <h1>K77 missing</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}
