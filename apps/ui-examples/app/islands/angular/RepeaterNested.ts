import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Fieldset } from '@hamur/ui-angular/fieldset'
import { Repeater } from '@hamur/ui-angular/repeater'

@Component({
  selector: 'repeater-nested-example',
  imports: [Field, Fieldset, Repeater],
  template: `
    <div
      hamurRepeaterRoot
      class="repeater"
      name="teams"
      [defaultValue]="teams"
      [createItem]="createTeam"
    >
      <ul hamurRepeaterList #list="hamurRepeaterList" class="repeater-list" aria-label="Teams">
        @for (row of list.rows(); track row.key) {
          <li hamurRepeaterItem class="repeater-item" [value]="row.item">
            <fieldset hamurFieldsetRoot class="repeater-fields">
              <legend hamurFieldsetLegend class="repeater-legend">Team {{ row.index + 1 }}</legend>
              <div hamurFieldRoot [name]="row.name('name')" class="field">
                <label hamurFieldLabel>Team name</label>
                <input hamurFieldControl class="input" />
              </div>
              <div
                hamurRepeaterRoot
                class="repeater-inner"
                [name]="row.name('members')"
                [defaultValue]="leads(row.item.id)"
                [createItem]="createMember"
                [itemToStringLabel]="memberLabel"
              >
                <ul
                  hamurRepeaterList
                  #members="hamurRepeaterList"
                  class="repeater-list"
                  aria-label="Members"
                >
                  @for (inner of members.rows(); track inner.key) {
                    <li hamurRepeaterItem class="repeater-item" [value]="inner.item">
                      <div hamurFieldRoot [name]="inner.name('name')" class="field repeater-fields">
                        <label hamurFieldLabel>Member {{ inner.index + 1 }}</label>
                        <input hamurFieldControl class="input" />
                      </div>
                      <button hamurRepeaterRemove class="button repeater-remove">Remove</button>
                    </li>
                  }
                </ul>
                <div class="row">
                  <button hamurRepeaterAdd class="button">Add member</button>
                  <button hamurRepeaterUndo class="button">Undo member</button>
                </div>
              </div>
            </fieldset>
            <button hamurRepeaterRemove class="button repeater-remove">Remove team</button>
          </li>
        }
      </ul>
      <div class="row">
        <button hamurRepeaterAdd class="button">Add team</button>
        <button hamurRepeaterUndo class="button">Undo team</button>
      </div>
    </div>
  `,
})
export default class Example {
  teams = [{ id: 'core' }]
  added = 0
  createTeam = () => ({ id: `team-${(this.added += 1)}` })
  createMember = () => ({ id: `member-${(this.added += 1)}` })
  memberLabel = (_: unknown, index: number) => `member ${index + 1}`

  private readonly firstMembers = new Map<string, { id: string }[]>()

  leads(team: string) {
    let value = this.firstMembers.get(team)
    if (!value) this.firstMembers.set(team, (value = [{ id: `${team}-lead` }]))
    return value
  }
}
