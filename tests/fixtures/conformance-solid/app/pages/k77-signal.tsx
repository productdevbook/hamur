import { useData } from "@hamur/adapter-solid"

export default function K77Signal() {
  const data = useData()
  return (
    <main>
      <h1>K77 signal</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}
