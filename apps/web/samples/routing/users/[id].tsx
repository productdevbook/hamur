import type { PageMeta } from "hamur/app"

export const meta = {
  props: true,
  params: {
    id: {
      "~standard": {
        version: 1,
        vendor: "app",
        validate: (value: unknown) =>
          /^\d+$/.test(String(value)) ? { value: Number(value) } : { issues: [{ message: "id must be a number" }] },
      },
    },
  },
  validate: (route) => route.params.id !== "0",
} satisfies PageMeta

export default function User({ id }: { id: number }) {
  return <h1>{`User ${id}`}</h1>
}
