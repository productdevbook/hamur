import { AuthState } from "@hamur/auth/react"

export default function Home() {
  return (
    <main>
      <h1>auth</h1>
      <AuthState placeholder={<p>Loading session</p>}>
        {({ loggedIn, user }) => <p>{loggedIn ? `Welcome ${user?.name}` : "Logged out"}</p>}
      </AuthState>
    </main>
  )
}
