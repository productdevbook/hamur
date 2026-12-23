import { Field } from '@hamur/ui-solid/field'
import { Fieldset } from '@hamur/ui-solid/fieldset'
import { Repeater } from '@hamur/ui-solid/repeater'

const teams = [{ id: 'core' }]
let added = 0
const createTeam = () => ({ id: `team-${(added += 1)}` })
const createMember = () => ({ id: `member-${(added += 1)}` })

export default function RepeaterNestedExample() {
  return (
    <Repeater.Root class="repeater" name="teams" defaultValue={teams} createItem={createTeam}>
      <Repeater.List class="repeater-list" aria-label="Teams">
        {(team: { id: string }, row) => (
          <Repeater.Item class="repeater-item" value={team}>
            <Fieldset.Root class="repeater-fields">
              <Fieldset.Legend class="repeater-legend">Team {row.index + 1}</Fieldset.Legend>
              <Field.Root name={row.name('name')} class="field">
                <Field.Label>Team name</Field.Label>
                <Field.Control class="input" />
              </Field.Root>
              <Repeater.Root
                class="repeater-inner"
                name={row.name('members')}
                defaultValue={[{ id: `${team.id}-lead` }]}
                createItem={createMember}
                itemToStringLabel={(_, index) => `member ${index + 1}`}
              >
                <Repeater.List class="repeater-list" aria-label="Members">
                  {(member: { id: string }, inner) => (
                    <Repeater.Item class="repeater-item" value={member}>
                      <Field.Root name={inner.name('name')} class="field repeater-fields">
                        <Field.Label>Member {inner.index + 1}</Field.Label>
                        <Field.Control class="input" />
                      </Field.Root>
                      <Repeater.Remove class="button repeater-remove">Remove</Repeater.Remove>
                    </Repeater.Item>
                  )}
                </Repeater.List>
                <div class="row">
                  <Repeater.Add class="button">Add member</Repeater.Add>
                  <Repeater.Undo class="button">Undo member</Repeater.Undo>
                </div>
              </Repeater.Root>
            </Fieldset.Root>
            <Repeater.Remove class="button repeater-remove">Remove team</Repeater.Remove>
          </Repeater.Item>
        )}
      </Repeater.List>
      <div class="row">
        <Repeater.Add class="button">Add team</Repeater.Add>
        <Repeater.Undo class="button">Undo team</Repeater.Undo>
      </div>
    </Repeater.Root>
  )
}
