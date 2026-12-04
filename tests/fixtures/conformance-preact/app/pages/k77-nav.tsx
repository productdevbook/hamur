import { Link } from "@hamur/adapter-preact"

export default function K77Nav() {
  return (
    <main>
      <h1>K77 nav</h1>
      <p>
        <Link to="/k77">K77 go</Link>
      </p>
      <p>
        <Link to="/k77/child">K77 child go</Link>
      </p>
      <p>
        <Link to="/k77-missing">K77 missing go</Link>
      </p>
      <p>
        <Link to="/k77-away">K77 away go</Link>
      </p>
      <p>
        <Link to="/k77-signal?wait=1">K77 signal go</Link>
      </p>
      <p>
        <Link to="/about">About</Link>
      </p>
    </main>
  )
}
