import type { ReactNode } from "react"
import { Link } from "@hamur/adapter-react"
import { AuthState } from "@hamur/auth/react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>
        <nav>
          <Link to="/">{"{{name}}"}</Link> <Link to="/dashboard">Dashboard</Link>{" "}
          <AuthState placeholder={<span>Loading session</span>}>
            {({ loggedIn, user, clear }) =>
              loggedIn ? (
                <button type="button" onClick={() => void clear()}>
                  Log out {user?.name}
                </button>
              ) : (
                <Link to="/login">Log in</Link>
              )
            }
          </AuthState>
        </nav>
      </header>
      {children}
    </div>
  )
}
