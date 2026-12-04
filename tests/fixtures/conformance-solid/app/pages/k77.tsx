import { Link, Outlet, useData } from "@hamur/adapter-solid"

export default function K77() {
  const data = useData()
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
