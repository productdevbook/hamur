declare module "@hamur/db" {
  interface HamurDatabases {
    default: {
      dialect: "sqlite"
      tables: {
        users: { id: string; role: string }
        documents: { id: string; owner_id: string; title: string; note: string; is_public: number; locked: number }
        shares: { document_id: string; user_id: string }
      }
      inserts: {
        users: { id: string; role: string }
        documents: {
          id: string
          owner_id: string
          title: string
          note?: string
          is_public?: number
          locked?: number
        }
        shares: { document_id: string; user_id: string }
      }
    }
  }
}

declare module "@hamur/auth" {
  interface User {
    id: string
  }
}

export {}
