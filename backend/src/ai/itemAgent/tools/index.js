import { answerUser } from './answerUser.js'
import { listCategory } from './listCategory.js'
import { listDepartments } from './listDepartments.js'
import { searchItems } from './searchItems.js'

/** The item agent's tools; they read the store plan in the run's context. */
export const tools = [searchItems, listDepartments, listCategory, answerUser]
