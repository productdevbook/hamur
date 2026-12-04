import { queryCollection } from "@hamur/content/query"

export const recent = () =>
  queryCollection("blog")
    .where("date", ">=", "2026-01-01")
    .andWhere((group) => group.where("tags", "IN", ["news"]).orWhere("title", "LIKE", "Hamur%"))
    .select("title", "path", "date")
    .order("date", "DESC")
    .limit(10)
    .all()

export const page = (path: string) => queryCollection("blog").path(path).first()

export const total = () => queryCollection("blog").where("draft", "=", false).count()
