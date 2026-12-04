import type { Database } from "@hamur/db"
import { createError } from "hamur/server"

export interface Note {
  id: number
  body: string
  created_at: string
}

export const addNote = (db: Database, body: string) =>
  db.first<Note>`insert into notes (body) values (${body}) returning *`

export const listNotes = (db: Database) => db.sql<Note>`select * from notes order by id desc`

export async function removeNote(db: Database, id: number): Promise<void> {
  const { changes } = await db.run`delete from notes where id = ${id}`
  if (changes === 0) throw createError({ status: 404, message: "Note not found" })
}
