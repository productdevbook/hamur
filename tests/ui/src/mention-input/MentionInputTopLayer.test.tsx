import { MentionInput } from '@base-ui/react/mention-input'
import { act } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { type } from './fixtures'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: MentionInput,
  name: 'MentionInput',
  positioned: true,
  root: (props, children, parts) => (
    <parts.Root items={['ada']} {...props}>
      {children}
    </parts.Root>
  ),
  trigger: (testId, parts) => <parts.Input data-testid={testId} aria-label="Message" />,
  open: async (_, input) => {
    await act(async () => input.focus())
    // Each opening is a new mention after a space.
    await type(' @', input as HTMLTextAreaElement)
  },
  openReason: 'input-change',
  popupChildren: (
    <MentionInput.List aria-label="People">
      {(item: string) => (
        <MentionInput.Item key={item} value={item}>
          {item}
        </MentionInput.Item>
      )}
    </MentionInput.List>
  ),
  close: null,
  nested: false,
  focus: false,
})
