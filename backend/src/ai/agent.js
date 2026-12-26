import { Agent } from '@openai/agents'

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
