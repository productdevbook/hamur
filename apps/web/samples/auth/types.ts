declare module "@hamur/auth" {
  interface User {
    id: string
    name: string
    role: "admin" | "member"
  }
  interface UserSession {
    loggedInAt: number
  }
  interface SecureSessionData {
    accessToken: string
  }
}

export {}
