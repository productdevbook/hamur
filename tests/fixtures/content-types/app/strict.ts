import {
  queryCollection,
  queryCollectionItemSurroundings,
  queryCollectionNavigation,
  queryCollectionSearchSections,
} from "@hamur/content/query"

export async function strict() {
  const post = await queryCollection("blog").first()
  const date: string | undefined = post?.date
  const tags: string[] | undefined = post?.tags
  const path: string | undefined = post?.path
  // @ts-expect-error date is a string
  const wrong: number | undefined = post?.date

  const picked = await queryCollection("blog").select("date", "title").all()
  const pickedDate: string = picked[0]!.date
  // @ts-expect-error tags was not selected
  const pickedTags = picked[0]!.tags

  const author = await queryCollection("authors").where("name", "=", "Ada").first()
  const born: string | undefined = author?.born

  const note = await queryCollection("notes").first()
  const anything: unknown = note?.anything

  await queryCollection("blog")
    .where("date", ">", "2026-01-01")
    .andWhere((q) => q.where("tags", "IN", ["a"]).orWhere("title", "IS NULL"))
    .order("date", "DESC")
    .select("tags.length")
    .all()

  // @ts-expect-error nope is no field of blog
  queryCollection("blog").where("nope", "=", 1)
  // @ts-expect-error nope is no field of blog
  queryCollection("blog").andWhere((q) => q.where("nope", "=", 1))
  // @ts-expect-error nope is no field of blog
  queryCollection("blog").order("nope", "ASC")
  // @ts-expect-error nope is no field of blog
  queryCollection("blog").select("nope")
  // @ts-expect-error a name is no field of authors' pages
  queryCollection("authors").where("path", "=", "/")
  // @ts-expect-error nope is no collection
  queryCollection("nope")
  // @ts-expect-error nope is no collection
  queryCollectionNavigation("nope")
  // @ts-expect-error nope is no collection
  queryCollectionItemSurroundings("nope", "/")
  // @ts-expect-error nope is no collection
  queryCollectionSearchSections("nope")

  const [before] = await queryCollectionItemSurroundings("blog", "/blog/hello", { fields: ["date"] })
  const surroundingDate: string | undefined = before?.date
  return {
    date,
    tags,
    path,
    wrong,
    pickedDate,
    pickedTags,
    born,
    anything,
    surroundingDate,
    tree: await queryCollectionNavigation("blog"),
  }
}
