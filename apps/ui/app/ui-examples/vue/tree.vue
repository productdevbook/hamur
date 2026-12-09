<script setup lang="ts">
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemText,
  TreeItemToggle,
} from '@/components/ui/tree'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const files: Node[] = [
  {
    value: 'src',
    label: 'src',
    children: [
      {
        value: 'components',
        label: 'components',
        children: [
          { value: 'button', label: 'button.tsx' },
          { value: 'dialog', label: 'dialog.tsx' },
        ],
      },
      { value: 'index', label: 'index.ts' },
    ],
  },
  { value: 'public', label: 'public', children: [{ value: 'favicon', label: 'favicon.svg' }] },
  { value: 'package', label: 'package.json' },
  { value: 'readme', label: 'README.md' },
]
</script>

<!-- shadcn has no Tree; the content follows the headless Tree's demo. -->
<template>
  <Tree
    aria-label="Files"
    :default-expanded="['src', 'components']"
    default-value="index"
    class="w-64"
  >
    <TreeItem v-for="node in files" :key="node.value" :value="node.value">
      <TreeItemContent>
        <TreeItemToggle keep-mounted />
        <TreeItemText>{{ node.label }}</TreeItemText>
      </TreeItemContent>
      <TreeGroup v-if="node.children">
        <TreeItem v-for="child in node.children" :key="child.value" :value="child.value">
          <TreeItemContent>
            <TreeItemToggle keep-mounted />
            <TreeItemText>{{ child.label }}</TreeItemText>
          </TreeItemContent>
          <TreeGroup v-if="child.children">
            <TreeItem v-for="leaf in child.children" :key="leaf.value" :value="leaf.value">
              <TreeItemContent>
                <TreeItemToggle keep-mounted />
                <TreeItemText>{{ leaf.label }}</TreeItemText>
              </TreeItemContent>
            </TreeItem>
          </TreeGroup>
        </TreeItem>
      </TreeGroup>
    </TreeItem>
  </Tree>
</template>
