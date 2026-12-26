import { tool } from '@openai/agents'
import { z } from 'zod'
import { MAX_SHOWN, toFinding } from '../results.js'

/** Ends the run: puts the reply in its context, with where the findings are. */
export const answerUser = tool({
  name: 'answer_user',
  description: 'Send the reply to the user. This ends your work.',
  parameters: z.object({
    message: z.string().describe('The answer to show to the user'),
    show: z.array(z.object({
      type: z.enum(['category', 'product', 'item']),
      id: z.string().describe('Its id in the results of the tools'),
    })).describe('What the answer found, to highlight on the floor plan; empty = nothing'),
  }),
  execute: ({ message, show }, { context }) => {
    if (!message.trim()) return { error: 'The message is empty' }
    if (show.length > MAX_SHOWN) return { error: `More than ${MAX_SHOWN} in show, give the most important ones` }
    const findings = new Map()
    for (const target of show) {
      const located = context.plan.locate(target)
      if (!located) return { error: `There is no ${target.type} ${target.id} in this store: use a type and id from the tools' results, or leave it out` }
      findings.set(`${target.type} ${target.id}`, toFinding(located))
    }
    context.reply = { message: message.trim(), findings: [...findings.values()] }
    return 'sent'
  },
})
