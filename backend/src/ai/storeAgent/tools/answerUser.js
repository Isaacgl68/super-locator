import { tool } from '@openai/agents'
import { z } from 'zod'
import { resolveFilter, storeFilter } from '../filter.js'

/** Ends the run: puts the reply in its context, with the filter checked against the database. */
export const answerUser = (db) => tool({
  name: 'answer_user',
  description: 'Send the reply to the user. This ends your work.',
  parameters: z.object({
    message: z.string().describe('The answer to show to the user'),
    filter: storeFilter.nullable().describe('The store search the answer is about; null = none'),
  }),
  execute: ({ message, filter }, { context }) => {
    if (!message.trim()) return { error: 'The message is empty' }
    const { error, filter: resolved, count } = filter ? resolveFilter(db, filter) : {}
    if (error) return { error }
    if (filter && !count) return { error: 'No store matches this filter: set it to null and tell the user' }
    context.reply = { message: message.trim(), filter: filter && { ...resolved, count } }
    return 'sent'
  },
})
