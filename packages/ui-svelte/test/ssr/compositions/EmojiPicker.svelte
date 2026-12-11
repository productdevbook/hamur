<script lang="ts">
  import { EmojiPicker } from '../../../src/emoji-picker'
  import { emojiFixture } from '../../../../ui-core/test/emoji-picker-fixture'
</script>

<EmojiPicker.Root data={emojiFixture} emojiVersion={15} columns={5} virtualized={false}>
  <EmojiPicker.Search />
  <EmojiPicker.Viewport>
    <EmojiPicker.Empty>No results</EmojiPicker.Empty>
    <EmojiPicker.List />
  </EmojiPicker.Viewport>
  <EmojiPicker.SkinTone>
    <EmojiPicker.SkinToneItem value="none" />
    <EmojiPicker.SkinToneItem value="dark" />
  </EmojiPicker.SkinTone>
</EmojiPicker.Root>
