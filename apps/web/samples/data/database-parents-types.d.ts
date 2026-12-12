declare module "@hamur/db" {
  interface HamurDatabases {
    blog: {
      dialect: "postgres"
      tables: {
        posts: { id: number; author_id: number; title: string }
        users: { id: number; name: string }
      }
      inserts: {
        posts: { id?: number; author_id: number; title: string }
        users: { id?: number; name: string }
      }
    }
  }
}

export {}
