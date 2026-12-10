<script lang="ts">
  import { Field } from '../../../src/field'
  import { Rating } from '../../../src/rating'
</script>

<Field.Root name="score">
  <Field.Label>Your rating</Field.Label>
  <Rating.Root defaultValue={2.5} step={0.5}>
    {#each [1, 2, 3, 4, 5] as star (star)}
      <Rating.Item value={star} disabled={star === 5}>★</Rating.Item>
    {/each}
    <Rating.Value />
  </Rating.Root>
  <Field.Description>One to five</Field.Description>
</Field.Root>
<Rating.Root aria-label="Unrated" allowClear>
  <Rating.Item value={1} />
  <Rating.Item value={2} />
  <Rating.Clear>Reset</Rating.Clear>
</Rating.Root>
<p>after</p>
