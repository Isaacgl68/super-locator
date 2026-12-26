import { tool } from '@openai/agents'
import { z } from 'zod'
import { describe } from '../results.js'

const MAX_CONTENTS = 60

export const listCategory = tool({
  name: 'list_category',
  description: 'Where a category is in this store, and the products and items marked in it.',
  parameters: z.object({ categoryId: z.string().describe('Category id from list_departments or search_items') }),
  execute: ({ categoryId }, { context: { plan } }) => {
    const contents = plan.contents(categoryId)
    if (!contents) return { error: 'No such category in this store, get the id from list_departments' }
    const inside = [...contents.products, ...contents.items]
    return {
      category: describe(plan, contents.category),
      total: inside.length,
      results: inside.slice(0, MAX_CONTENTS).map((f) => describe(plan, f)),
    }
  },
})
