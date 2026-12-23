<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Fieldset } from '@hamur/ui-svelte/fieldset'
  import { Repeater } from '@hamur/ui-svelte/repeater'
  import type { RepeaterRow } from '@hamur/ui-core'

  const teams = [{ id: 'core' }]
  let added = 0
  const createTeam = () => ({ id: `team-${(added += 1)}` })
  const createMember = () => ({ id: `member-${(added += 1)}` })
  const memberLabel = (_: unknown, index: number) => `member ${index + 1}`
</script>

{#snippet member(item: { id: string }, row: RepeaterRow)}
  <Repeater.Item class="repeater-item" value={item}>
    <Field.Root name={row.name('name')} class="field repeater-fields">
      <Field.Label>Member {row.index + 1}</Field.Label>
      <Field.Control class="input" />
    </Field.Root>
    <Repeater.Remove class="button repeater-remove">Remove</Repeater.Remove>
  </Repeater.Item>
{/snippet}

{#snippet team(item: { id: string }, row: RepeaterRow)}
  <Repeater.Item class="repeater-item" value={item}>
    <Fieldset.Root class="repeater-fields">
      <Fieldset.Legend class="repeater-legend">Team {row.index + 1}</Fieldset.Legend>
      <Field.Root name={row.name('name')} class="field">
        <Field.Label>Team name</Field.Label>
        <Field.Control class="input" />
      </Field.Root>
      <Repeater.Root
        class="repeater-inner"
        name={row.name('members')}
        defaultValue={[{ id: `${item.id}-lead` }]}
        createItem={createMember}
        itemToStringLabel={memberLabel}
      >
        <Repeater.List class="repeater-list" aria-label="Members" children={member} />
        <div class="row">
          <Repeater.Add class="button">Add member</Repeater.Add>
          <Repeater.Undo class="button">Undo member</Repeater.Undo>
        </div>
      </Repeater.Root>
    </Fieldset.Root>
    <Repeater.Remove class="button repeater-remove">Remove team</Repeater.Remove>
  </Repeater.Item>
{/snippet}

<Repeater.Root class="repeater" name="teams" defaultValue={teams} createItem={createTeam}>
  <Repeater.List class="repeater-list" aria-label="Teams" children={team} />
  <div class="row">
    <Repeater.Add class="button">Add team</Repeater.Add>
    <Repeater.Undo class="button">Undo team</Repeater.Undo>
  </div>
</Repeater.Root>
