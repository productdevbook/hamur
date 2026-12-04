import { useData } from "@hamur/adapter-solid"

export default function K77Child() {
  const data = useData()
  return (
    <main>
      <h1>K77 child</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}
