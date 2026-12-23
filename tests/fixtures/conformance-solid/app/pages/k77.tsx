import { Link, Outlet, read, useData } from "@hamur/adapter-solid"
import { k77Read } from "#server"

export const reads = { value: read(k77Read, { from: "k77" }) }

export default function K77() {
  const data = useData(reads)
  return (
    <main>
      <h1>K77</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
      <p>
        <Link to="/k77/child">K77 child</Link>
      </p>
      <p>
        <Link to="/k77/other">K77 other</Link>
      </p>
      <Outlet />
    </main>
  )
}
