import { tool } from '@openai/agents'
import { z } from 'zod'
import { describe } from '../results.js'

const MAX_TEXT = 100 // as in GET /categories/search?q
const MAX_TEXTS = 6
const MAX_RESULTS = 15 // per text

export const searchItems = tool({
  name: 'search_items',
  description: `Search this store's categories, products and items by name, with where they are. Up to ${MAX_TEXTS} texts at once, each searched by itself.`,
  parameters: z.object({ texts: z.array(z.string()).describe('Each a part of a name, any case, such as "milk"') }),
  execute: ({ texts }, { context: { plan } }) => {
    const wanted = [...new Set(texts.map((t) => t.trim()).filter(Boolean))]
    if (!wanted.length) return { error: 'Give at least one text' }
    if (wanted.length > MAX_TEXTS) return { error: `More than ${MAX_TEXTS} texts, search for fewer at once` }
    if (wanted.some((t) => t.length > MAX_TEXT)) return { error: `A text is longer than ${MAX_TEXT} characters, use fewer words` }
    return wanted.map((text) => {
      const { found, notHere } = plan.search(text)
      return {
        text,
        total: found.length,
        results: found.slice(0, MAX_RESULTS).map((f) => describe(plan, f)),
        ...(notHere.length && { notInStore: notHere.slice(0, 5) }),
      }
    })
  },
})
