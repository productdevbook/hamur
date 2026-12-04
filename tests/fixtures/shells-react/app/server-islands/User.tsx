import { useCookie } from "@hamur/adapter-react"

export default function User() {
  const [user] = useCookie<string>("user")
  return <p id="user">{`Signed in as ${user ?? "nobody"}`}</p>
}
