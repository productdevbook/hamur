import { useUserSession } from "@hamur/auth/html"
import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  const { loggedIn, user } = useUserSession()
  return `<main><h1>Home</h1><p>${loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p><button type="button" data-logout>Log out</button>${Link({ to: "/admin", children: "Admin" })}</main>`
}
