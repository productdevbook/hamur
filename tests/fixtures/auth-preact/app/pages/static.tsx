import { AuthState } from "@hamur/auth/preact"

export default function StaticPage() {
  return (
    <main>
      <h1>Static</h1>
      <AuthState placeholder={<p>Loading session</p>}>
        {({ loggedIn, user }) => <p>{loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p>}
      </AuthState>
    </main>
  )
}
