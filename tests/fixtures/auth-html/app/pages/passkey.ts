import { useUserSession } from "@hamur/auth/html"

export default function Passkey(): string {
  const { loggedIn, user } = useUserSession()
  return `<main><h1>Passkey</h1><p data-supported>Checking</p><p>${loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p><p data-status>Idle</p><button type="button" data-register>Register passkey</button><button type="button" data-authenticate>Sign in with passkey</button><button type="button" data-logout>Log out</button></main>`
}
