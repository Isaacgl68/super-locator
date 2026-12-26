import { tool } from '@openai/agents'
import { z } from 'zod'

export const listDepartments = tool({
  name: 'list_departments',
  description: 'List all the categories in this store with their sub-categories: ids and names.',
  parameters: z.object({}),
  execute: (_, { context: { plan } }) => plan.departments(),
})
