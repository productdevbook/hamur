declare module "@hamur/db" {
  interface HamurDatabases {
    default: {
      dialect: "sqlite"
      tables: { documents: { id: string; owner_id: string; title: string } }
      inserts: { documents: { id: string; owner_id: string; title: string } }
    }
  }
}

declare module "@hamur/auth" {
  interface User {
    id: string
  }
}

export {}
