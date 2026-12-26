import { OpenAIProvider, Runner } from '@openai/agents'

/**
 * What runs an agent: the AI service with its key, and the tracing.
 * @param {{ provider?: 'openrouter'|'openai', apiKey?: string, baseURL: string, tracing?: boolean, tracingApiKey?: string }} ai see resolveAi() in config.js
 * @param {string} workflowName its name in the traces
 */
export const createRunner = ({ provider, apiKey, baseURL, tracing, tracingApiKey }, workflowName) => new Runner({
  // OpenAI through its Responses API (the SDK's default), OpenRouter through Chat Completions
  modelProvider: new OpenAIProvider({ apiKey, baseURL, useResponses: provider === 'openai' }),
  // Traces go to OpenAI, with the whole conversation and the tool calls in them.
  tracingDisabled: !(tracing && tracingApiKey),
  tracing: { apiKey: tracingApiKey },
  workflowName,
})
