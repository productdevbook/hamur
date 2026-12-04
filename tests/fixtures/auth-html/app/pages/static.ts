import { useUserSession } from "@hamur/auth/html"

export default function StaticPage(): string {
  const { ready, loggedIn, user } = useUserSession()
  return `<main><h1>Static</h1><p>${!ready ? "Loading session" : loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p></main>`
}
