import rows from '../../../../scripts/ui/reports/agents.json'

const styled: Record<string, string> = {
  command: 'autocomplete',
  'input-group': 'input',
  'dropdown-menu': 'menu',
  'hover-card': 'preview-card',
  resizable: 'splitter',
  sheet: 'dialog',
  'input-otp': 'otp-field',
  attachment: 'file-upload',
}
export function AgentLine({ id }: { id: string }) {
  const row = rows[(styled[id] ?? id) as keyof typeof rows]
  return (
    <p style={{ overflowWrap: 'anywhere' }}>
      <a href="/ui/agents#actions">Agent actions</a> ·{' '}
      {row ?? 'No component state. Use the controls inside.'}
    </p>
  )
}
