/** What people call a collection: the `title` of its schema, else its name. */
export const collectionLabel = ({
  name,
  schema,
}: {
  name: string
  schema: Readonly<Record<string, unknown>>
}): string => (typeof schema.title === "string" && schema.title.trim()) || name
