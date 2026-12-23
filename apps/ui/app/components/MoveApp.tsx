/**
 * The part of a page that moves the reader's app to Hamur Server: they press what it runs on and
 * copy the prompt for their coding agent. The table and the prompt are migrate.hamur.dev's.
 */
import { useState } from 'react'
import { FrameworkCaps } from '../../../migrate/app/components/FrameworkCaps'
import { PromptPane } from '../../../migrate/app/components/PromptPane'
import '../../../migrate/app/picker.css'
import { pickerPath, readAppChoice } from '../../../migrate/data/choices'
import { APPS, SITE_URL } from '../../../migrate/data/frameworks'
import { appPrompt } from '../../../migrate/data/prompt'
import '../lib/move-app.css'
import { Case } from './parts'

/** They are one press further, behind "More choices": three even rows fit here. */
const FURTHER = ['express', 'gatsby']
const LIST = APPS.filter(({ id }) => !FURTHER.includes(id))

export function MoveApp() {
  const [choice, setChoice] = useState(() => readAppChoice({}, LIST[0].id))
  return (
    <div className="ma">
      <p className="ma-ask">
        <b>Moving an app to it?</b> It runs on
      </p>
      <Case>
        <FrameworkCaps
          list={LIST}
          value={choice.from}
          onPick={(from) => setChoice(readAppChoice({}, from))}
        />
        <PromptPane subject={choice.from} text={appPrompt(choice)}>
          <a href={`${SITE_URL}${pickerPath(choice)}`}>More choices</a>
        </PromptPane>
      </Case>
    </div>
  )
}
