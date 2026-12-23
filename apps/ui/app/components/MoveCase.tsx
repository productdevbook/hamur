import { useState } from 'react'
import { FrameworkCaps } from '../../../migrate/app/components/FrameworkCaps'
import { PromptPane } from '../../../migrate/app/components/PromptPane'
import '../../../migrate/app/picker.css'
import { pickerPath, readAppChoice } from '../../../migrate/data/choices'
import { APPS, SITE_URL } from '../../../migrate/data/frameworks'
import { appPrompt } from '../../../migrate/data/prompt'
import type { Copy } from '../home/copy'
import { Case } from './parts'

/** They are one press further, behind "More choices": three even rows fit here. */
const FURTHER = ['express', 'gatsby']
const LIST = APPS.filter(({ id }) => !FURTHER.includes(id))

/** The keys and the prompt of `MoveApp`; the table and the prompt are migrate.hamur.dev's. */
export default function MoveCase({
  t,
  askId,
}: {
  t: Pick<Copy, 'move' | 'copied'>
  /** The element that asks what the keys answer. */
  askId: string
}) {
  const [choice, setChoice] = useState(() => readAppChoice({}, LIST[0].id))
  return (
    <Case>
      <FrameworkCaps
        list={LIST}
        value={choice.from}
        askId={askId}
        other={t.move.other}
        onPick={(from) => setChoice(readAppChoice({}, from))}
      />
      <PromptPane
        subject={choice.from}
        text={appPrompt(choice)}
        words={{
          label: t.move.prompt,
          copy: t.move.copy,
          done: t.copied,
          said: t.copied,
        }}
      >
        <a href={`${SITE_URL}${pickerPath(choice)}`}>{t.move.more}</a>
      </PromptPane>
    </Case>
  )
}
