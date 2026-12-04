import { AuthState, useUserSession } from "@hamur/auth/preact"

export function UserMenu() {
  const { loggedIn, user, clear } = useUserSession()
  return loggedIn ? (
    <button type="button" onClick={() => void clear()}>
      Log out {user?.name}
    </button>
  ) : (
    <a href="/login">Log in</a>
  )
}

export function Welcome() {
  return (
    <AuthState placeholder={<p>Loading session</p>}>
      {({ loggedIn, user }) => <p>{loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p>}
    </AuthState>
  )
}
