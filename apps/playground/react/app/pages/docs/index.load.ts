import { queryCollection } from "@hamur/content/query"

export const load = async () => ({ pages: await queryCollection("docs").select("title", "path").all() })
