import { listNotes } from "#server"

export const load = async () => ({ notes: await listNotes() })
