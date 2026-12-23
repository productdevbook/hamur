<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { Fieldset } from '@hamur/ui-vue/fieldset'
import { Repeater } from '@hamur/ui-vue/repeater'

const teams = [{ id: 'core' }]
let added = 0
const createTeam = () => ({ id: `team-${(added += 1)}` })
const createMember = () => ({ id: `member-${(added += 1)}` })
const memberLabel = (_: unknown, index: number) => `member ${index + 1}`
</script>

<template>
  <Repeater.Root class="repeater" name="teams" :default-value="teams" :create-item="createTeam">
    <Repeater.List class="repeater-list" aria-label="Teams">
      <template #item="{ item: team, row }">
        <Repeater.Item class="repeater-item" :value="team">
          <Fieldset.Root class="repeater-fields">
            <Fieldset.Legend class="repeater-legend">Team {{ row.index + 1 }}</Fieldset.Legend>
            <Field.Root :name="row.name('name')" class="field">
              <Field.Label>Team name</Field.Label>
              <Field.Control class="input" />
            </Field.Root>
            <Repeater.Root
              class="repeater-inner"
              :name="row.name('members')"
              :default-value="[{ id: `${team.id}-lead` }]"
              :create-item="createMember"
              :item-to-string-label="memberLabel"
            >
              <Repeater.List class="repeater-list" aria-label="Members">
                <template #item="{ item: member, row: inner }">
                  <Repeater.Item class="repeater-item" :value="member">
                    <Field.Root :name="inner.name('name')" class="field repeater-fields">
                      <Field.Label>Member {{ inner.index + 1 }}</Field.Label>
                      <Field.Control class="input" />
                    </Field.Root>
                    <Repeater.Remove class="button repeater-remove">Remove</Repeater.Remove>
                  </Repeater.Item>
                </template>
              </Repeater.List>
              <div class="row">
                <Repeater.Add class="button">Add member</Repeater.Add>
                <Repeater.Undo class="button">Undo member</Repeater.Undo>
              </div>
            </Repeater.Root>
          </Fieldset.Root>
          <Repeater.Remove class="button repeater-remove">Remove team</Repeater.Remove>
        </Repeater.Item>
      </template>
    </Repeater.List>
    <div class="row">
      <Repeater.Add class="button">Add team</Repeater.Add>
      <Repeater.Undo class="button">Undo team</Repeater.Undo>
    </div>
  </Repeater.Root>
</template>
