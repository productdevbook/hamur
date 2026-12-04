import { Link } from "@hamur/adapter-html"

export default function K77Nav(): string {
  return `<main><h1>K77 nav</h1><p>${Link({ to: "/k77", children: "K77 go" })}</p><p>${Link({ to: "/k77/child", children: "K77 child go" })}</p><p>${Link({ to: "/k77-missing", children: "K77 missing go" })}</p><p>${Link({ to: "/k77-away", children: "K77 away go" })}</p><p>${Link({ to: "/k77-signal?wait=1", children: "K77 signal go" })}</p><p>${Link({ to: "/about", children: "About" })}</p></main>`
}
