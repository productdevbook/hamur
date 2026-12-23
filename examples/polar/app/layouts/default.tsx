import type { ReactNode } from "react"
import { Form, Link, useHead } from "@hamur/adapter-react"
import { AuthState } from "@hamur/auth/react"
import { logOut } from "#server"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  useHead({ htmlAttrs: { lang: "en" } })
  return (
    <div>
      <header>
        <nav>
          <Link to="/">Home</Link> <Link to="/pricing">Pricing</Link> <Link to="/account">Account</Link>
        </nav>
        <AuthState>
          {({ loggedIn, user }) =>
            loggedIn ? (
              <Form action={logOut} reloadDocument>
                <button>Log out {user?.email}</button>
              </Form>
            ) : (
              <Link to="/login">Log in</Link>
            )
          }
        </AuthState>
      </header>
      {children}
    </div>
  )
}
