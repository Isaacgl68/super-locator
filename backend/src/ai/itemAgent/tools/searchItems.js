import { tool } from '@openai/agents'
import { z } from 'zod'
import { describe } from '../results.js'

const MAX_TEXT = 100 // as in GET /categories/search?q
const MAX_TEXTS = 6
const MAX_RESULTS = 15 // per text
const MAX_SHELVES = 3 // per text without results, of the search by meaning

export const searchItems = tool({
  name: 'search_items',
  description: `Search this store's categories, products and items by name, with where they are. Up to ${MAX_TEXTS} texts at once, each searched by itself.`,
  parameters: z.object({ texts: z.array(z.string()).describe('Each a part of a name, any case, such as "milk"') }),
  execute: async ({ texts }, { context: { plan, searchShelves } }) => {
    const wanted = [...new Set(texts.map((t) => t.trim()).filter(Boolean))]
    if (!wanted.length) return { error: 'Give at least one text' }
    if (wanted.length > MAX_TEXTS) return { error: `More than ${MAX_TEXTS} texts, search for fewer at once` }
    if (wanted.some((t) => t.length > MAX_TEXT)) return { error: `A text is longer than ${MAX_TEXT} characters, use fewer words` }
    const byName = wanted.map((text) => ({ text, ...plan.search(text) }))
    const unknown = byName.filter((r) => !r.found.length).map((r) => r.text)
    const shelves = (unknown.length && await searchShelves?.(unknown, MAX_SHELVES)) || []
    return byName.map(({ text, found, notHere }) => {
      const closest = shelves[unknown.indexOf(text)]
      return {
        text,
        total: found.length,
        results: found.slice(0, MAX_RESULTS).map((f) => describe(plan, f)),
        ...(notHere.length && { notInStore: notHere.slice(0, 5) }),
        ...(closest && { shelvesByMeaning: closest }),
      }
    })
  },
})
