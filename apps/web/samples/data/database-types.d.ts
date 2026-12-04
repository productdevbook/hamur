declare module "@hamur/db" {
  interface HamurDatabases {
    default: {
      dialect: "sqlite"
      tables: {
        audit: { todo_id: number; action: string }
        todos: { id: number; title: string; done: number; created_at: string }
      }
      inserts: {
        audit: { todo_id: number; action: string }
        todos: { id?: number; title: string; done?: number; created_at?: string }
      }
    }
  }
}

export {}
