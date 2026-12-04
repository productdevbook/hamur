import { useUserSession } from "@hamur/auth/html"

export default function CachedPage(): string {
  const { ready, loggedIn, user } = useUserSession()
  return `<main><h1>Cached</h1><p>${!ready ? "Loading session" : loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p></main>`
}
