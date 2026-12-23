import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  messageThreadBranchCount,
  messageThreadBranchesPrimitive,
  messageThreadBranchesTags,
  messageThreadDate,
  messageThreadJumpLabel,
  messageThreadMessagePrimitive,
  messageThreadMessageTags,
  messageThreadPrimitive,
  messageThreadTags,
  messageThreadTime,
  messageThreadUnreadLabel,
} from '@hamur/ui-dom/message-thread'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/message-thread/index'

const ROOT = messageThreadPrimitive as unknown as Primitive
const MESSAGE = messageThreadMessagePrimitive as unknown as Primitive
const BRANCHES = messageThreadBranchesPrimitive as unknown as Primitive
const DAY = Date.UTC(2026, 0, 5, 9, 30)

// A Message's and a Branches' parts are named as their elements are defined.
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
const messageNames = (slot: string) => rootNames(slot === 'root' ? 'message' : slot)
const branchNames = (slot: string) =>
  slot === 'root' ? rootNames('branches') : rootNames(`branch-${slot}`)

const MESSAGE_SLOTS: Record<string, string> = {
  message: 'root',
  author: 'author',
  time: 'time',
  body: 'body',
}
const BRANCH_SLOTS: Record<string, string> = {
  branches: 'root',
  branchPrevious: 'previous',
  branchNext: 'next',
  branchCount: 'count',
}

const tagsOf = (slots: Record<string, string>, tags: Record<string, string>) =>
  Object.fromEntries(Object.entries(slots).map(([key, slot]) => [key, tags[slot]]))

const tags: Record<string, string> = {
  ...messageThreadTags,
  ...tagsOf(MESSAGE_SLOTS, messageThreadMessageTags),
  ...tagsOf(BRANCH_SLOTS, messageThreadBranchesTags),
}

const names = (slot: string) => {
  if (slot in MESSAGE_SLOTS) return messageNames(MESSAGE_SLOTS[slot])
  if (slot in BRANCH_SLOTS) return branchNames(BRANCH_SLOTS[slot])
  return rootNames(slot)
}

/** The tree of `messageThreadTree`. */
function messageThread(): WebBuilder {
  return {
    tags,
    nameOf: names,
    authored: [
      ...optionNames(ROOT),
      ...optionNames(MESSAGE),
      ...optionNames(BRANCHES),
      ...slotPropNames(ROOT),
    ],
    properties: (props) => ({
      [names('root')]: authoredOf(ROOT, props).properties,
      [names('dateSeparator')]: { date: DAY },
      [names('time')]: { date: DAY },
    }),
    markup({ renderBeforeHydration: _, ...props }) {
      const given = { locale: 'en-US', timeZone: 'UTC', ...props }
      const instance = serverInstance(ROOT, given)
      const at = partOf(instance, rootNames, messageThreadTags)
      const made: AnyInstance[] = [instance]

      const branches = (message: AnyInstance) => {
        const own = serverInstance(BRANCHES, { message, defaultBranch: 1, branchCount: 3 })
        made.push(own)
        const inBranches = partOf(own, branchNames, messageThreadBranchesTags)
        return inBranches(
          'root',
          {},
          inBranches('previous', {}, '&lt;') +
            inBranches('count', {}, messageThreadBranchCount(own.state, own.options)) +
            inBranches('next', {}, '&gt;'),
        )
      }
      const message = (
        options: Record<string, unknown>,
        author: string,
        text: string,
        branched = false,
      ) => {
        const own = serverInstance(MESSAGE, { ...options, root: instance })
        made.push(own)
        const inMessage = partOf(own, messageNames, messageThreadMessageTags)
        return element(
          names('message'),
          tags.message,
          attributesOf(own, 'root'),
          inMessage('author', {}, author) +
            inMessage(
              'time',
              { date: DAY },
              messageThreadTime(instance.state, instance.options, { date: DAY }).text,
            ) +
            inMessage('body', {}, text) +
            (branched ? branches(own) : ''),
          authoredOf(MESSAGE, options).attributes,
        )
      }

      const day = messageThreadDate(instance.state, instance.options, { date: DAY })
      const rows =
        at(
          'dateSeparator',
          { date: DAY, key: '1' },
          `<time datetime="${day.dateTime}">${day.text}</time>`,
        ) +
        message({ messageId: 'a', own: true, groupEnd: false }, 'Ada', 'Is the report ready?') +
        message({ messageId: 'b', own: true, groupStart: false }, 'Ada', 'The one of Monday.') +
        at('unreadMarker', {}, messageThreadUnreadLabel(instance.state, instance.options)) +
        message({ messageId: 'c' }, 'Grace', 'It is.', true) +
        message({ messageId: 'd', pending: true }, 'Grace', 'Sending')
      const jump = instance.part('jumpToEnd' as never).evaluate({} as never).present
        ? at('jumpToEnd', {}, messageThreadJumpLabel(instance.state, instance.options))
        : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        element(
          names('viewport'),
          tags.viewport,
          attributesOf(instance, 'viewport'),
          at('content', {}, rows),
          'aria-label="Conversation" style="height:200px;overflow:auto"',
        ) +
          jump +
          at('status', {}),
        authoredOf(ROOT, given).attributes,
      )
      for (const each of made.reverse()) each.destroy()
      return html
    },
  }
}

export const messageThreadBuilders = (): Record<string, WebBuilder> => ({
  'message-thread': messageThread(),
})
