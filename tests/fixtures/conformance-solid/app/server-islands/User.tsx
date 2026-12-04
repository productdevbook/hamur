export const propsSchema = {
  "~standard": {
    version: 1,
    vendor: "fixture",
    validate: (value: unknown) =>
      typeof (value as { id?: unknown }).id === "number"
        ? { value }
        : { issues: [{ message: "id must be a number", path: ["id"] }] },
  },
}

const NAMES: Record<number, string> = { 1: "Ada" }

export default function User(props: { id: number }) {
  return <p id="k70-user">{`K70 user: ${NAMES[props.id]}`}</p>
}
