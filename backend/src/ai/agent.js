import { Agent } from '@openai/agents'

const LANGUAGES = { en: 'English', he: 'Hebrew' }

/** How to address the user, whose gender we don't know, in a language where that shows. */
const ADDRESS = {
  he: `
You don't know the user's gender: always address the user in the plural (אתם, לכם, שלכם, תמצאו, חפשו, רוצים), never in the masculine or feminine singular (אתה, את, תמצא, תמצאי, חפש, חפשי) and never with slashes (תמצא/י), even if the user's own words or earlier messages show a gender. This is only about the user: you still speak of yourself in the singular.`,
}

/**
 * The end of an agent's instructions: who speaks, and the language, which is the app's and not the user's message's.
 * @param {{ name: string, gender: 'female'|'male' }} character as in the frontend, which also reads the replies in this gender's voice
 * @param {'en'|'he'} lang
 */
export const speakAs = ({ name, gender }, lang) => `

You are ${name}, a ${gender === 'female' ? 'woman' : 'man'}: speak of yourself in the ${gender === 'female' ? 'feminine' : 'masculine'} form where the language has one.
The app is in ${LANGUAGES[lang]}: always write the message in ${LANGUAGES[lang]}, even if the user or earlier messages use another language.${ADDRESS[lang] ?? ''}`

/**
 * A chat agent as all of ours are: it must call a tool on every turn, and ends by calling its answer_user tool, which puts the reply
 * ({ message, ... }) in the run's context. (Not an `outputType`: with a JSON response format models answer at once instead of
 * calling the tools.)
 * @param {{ name: string, instructions: string | Function, tools: object[], model?: string, provider: 'openrouter'|'openai' }} options
 */
export const createChatAgent = ({ name, instructions, tools, model, provider }) =>
  new Agent({
    name,
    instructions,
    model,
    modelSettings: {
      timeoutMs: 120_000,
      toolChoice: 'required',
      // OpenRouter: only hosts of the model that support all we send (such as the tool choice)
      ...(provider === 'openrouter' && { providerData: { provider: { require_parameters: true } } }),
    },
    resetToolChoice: false, // required for every model call, not only the first
    toolUseBehavior: ({ context }) =>
      context.reply ? { isFinalOutput: true, isInterrupted: undefined, finalOutput: context.reply.message } : { isFinalOutput: false, isInterrupted: undefined },
    tools,
  })

/**
 * Run a chat agent on a conversation.
 * @param {import('@openai/agents').Runner} runner
 * @param {{ signal?: AbortSignal, maxTurns?: number, context?: object }} options context = what the agent's tools need
 * @returns {Promise<{ message: string }>} what its answer_user put in context.reply; only the message if the model answered
 *   with plain text anyway
 */
export async function askChatAgent(runner, agent, messages, { context = {}, ...options }) {
  const { finalOutput } = await runner.run(agent, messages, { ...options, context })
  return context.reply ?? { message: finalOutput?.trim() ?? '' }
}
