<script module lang="ts">
  export const propsSchema = {
    "~standard": {
      version: 1,
      vendor: "fixture",
      validate: (value: unknown) =>
        typeof (value as { who?: unknown }).who === "string"
          ? { value }
          : { issues: [{ message: "who must be a string", path: ["who"] }] },
    },
  }
</script>

<script lang="ts">
  let { who }: { who: string } = $props()
</script>

<p id="greeting">Hello {who}</p>
