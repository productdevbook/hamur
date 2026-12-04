<script module lang="ts">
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
</script>

<script lang="ts">
  const NAMES: Record<number, string> = { 1: "Ada" }

  let { id }: { id: number } = $props()
</script>

<p id="k70-user">{`K70 user: ${NAMES[id]}`}</p>
