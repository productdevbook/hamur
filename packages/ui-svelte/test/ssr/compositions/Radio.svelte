<script lang="ts">
  import { RadioGroup } from '../../../src/radio-group'
  import { Radio } from '../../../src/radio'
</script>

<RadioGroup defaultValue="fuji" name="apple">
  <label>
    <Radio.Root value="fuji">
      <Radio.Indicator />
    </Radio.Root>
    Fuji
  </label>
  <label>
    <Radio.Root value="gala">
      <Radio.Indicator />
    </Radio.Root>
    Gala
  </label>
</RadioGroup>
