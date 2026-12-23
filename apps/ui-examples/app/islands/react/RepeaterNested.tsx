import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Fieldset } from '@hamur/ui-react/fieldset'
import { Repeater } from '@hamur/ui-react/repeater'

const teams = [{ id: 'core' }]
let added = 0
const createTeam = () => ({ id: `team-${(added += 1)}` })
const createMember = () => ({ id: `member-${(added += 1)}` })

export default function RepeaterNestedExample() {
  return (
    <Repeater.Root className="repeater" name="teams" defaultValue={teams} createItem={createTeam}>
      <Repeater.List className="repeater-list" aria-label="Teams">
        {(team: { id: string }, row) => (
          <Repeater.Item key={row.key} className="repeater-item" value={team}>
            <Fieldset.Root className="repeater-fields">
              <Fieldset.Legend className="repeater-legend">Team {row.index + 1}</Fieldset.Legend>
              <Field.Root name={row.name('name')} className="field">
                <Field.Label>Team name</Field.Label>
                <Field.Control className="input" />
              </Field.Root>
              <Repeater.Root
                className="repeater-inner"
                name={row.name('members')}
                defaultValue={[{ id: `${team.id}-lead` }]}
                createItem={createMember}
                itemToStringLabel={(_, index) => `member ${index + 1}`}
              >
                <Repeater.List className="repeater-list" aria-label="Members">
                  {(member: { id: string }, inner) => (
                    <Repeater.Item key={inner.key} className="repeater-item" value={member}>
                      <Field.Root name={inner.name('name')} className="field repeater-fields">
                        <Field.Label>Member {inner.index + 1}</Field.Label>
                        <Field.Control className="input" />
                      </Field.Root>
                      <Repeater.Remove className="button repeater-remove">Remove</Repeater.Remove>
                    </Repeater.Item>
                  )}
                </Repeater.List>
                <div className="row">
                  <Repeater.Add className="button">Add member</Repeater.Add>
                  <Repeater.Undo className="button">Undo member</Repeater.Undo>
                </div>
              </Repeater.Root>
            </Fieldset.Root>
            <Repeater.Remove className="button repeater-remove">Remove team</Repeater.Remove>
          </Repeater.Item>
        )}
      </Repeater.List>
      <div className="row">
        <Repeater.Add className="button">Add team</Repeater.Add>
        <Repeater.Undo className="button">Undo team</Repeater.Undo>
      </div>
    </Repeater.Root>
  )
}
