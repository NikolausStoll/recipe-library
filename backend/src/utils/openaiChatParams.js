/**
 * OpenAI chat.completions.create sampling helpers.
 * Reasoning models reject custom temperature (only the default of 1 is allowed)
 * and take `reasoning_effort` instead. Keep family checks prefix-based so dated
 * snapshots and new variants do not require a code change.
 */

export const OPENAI_REASONING_EFFORTS = Object.freeze([
  'none',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
])

const DEFAULT_CHAT_TEMPERATURE = 0.2
const DEFAULT_MAX_TEMPERATURE = 0.3
/** OpenAI uses medium when `reasoning_effort` is omitted. */
export const DEFAULT_REASONING_EFFORT = 'medium'

/**
 * GPT-5+, GPT-6+, and o-series: no custom temperature; reasoning_effort applies.
 * @param {string|null|undefined} model
 * @returns {boolean}
 */
export function isReasoningModelFamily(model) {
  if (!model || typeof model !== 'string') return false
  const m = model.toLowerCase().trim()
  return /^(?:gpt-(?:5|6)(?:[.-]|$)|o[1-9](?:[.-]|$))/.test(m)
}

/**
 * @param {string|null|undefined} model
 * @returns {boolean}
 */
export function modelSupportsCustomTemperature(model) {
  return !isReasoningModelFamily(model)
}

/**
 * @param {string|null|undefined} model
 * @returns {boolean}
 */
export function modelSupportsReasoningEffort(model) {
  return isReasoningModelFamily(model)
}

/**
 * @param {number|string|null|undefined} temperature
 * @param {number} [max=0.3]
 * @returns {number}
 */
export function clampOpenAiTemperature(temperature, max = DEFAULT_MAX_TEMPERATURE) {
  return Math.min(max, Math.max(0, Number(temperature) || 0))
}

/**
 * @param {unknown} value
 * @param {string} [fallback=DEFAULT_REASONING_EFFORT]
 * @returns {string}
 */
export function resolveOpenAiReasoningEffort(value, fallback = DEFAULT_REASONING_EFFORT) {
  const v = String(value ?? '').toLowerCase().trim()
  if (OPENAI_REASONING_EFFORTS.includes(v)) return v
  return fallback
}

/**
 * @param {string} envName
 * @param {string} [fallback=DEFAULT_REASONING_EFFORT]
 * @returns {string}
 */
export function reasoningEffortFromEnv(envName, fallback = DEFAULT_REASONING_EFFORT) {
  return resolveOpenAiReasoningEffort(process.env[envName], fallback)
}

/**
 * Spread into chat.completions.create. Omits temperature when the model only accepts the default.
 * @param {string} model
 * @param {number|string|null|undefined} temperature
 * @param {{ max?: number }} [options]
 * @returns {{ temperature?: number }}
 */
export function buildOpenAiChatTemperature(model, temperature, options = {}) {
  if (!modelSupportsCustomTemperature(model)) return {}
  return { temperature: clampOpenAiTemperature(temperature, options.max ?? DEFAULT_MAX_TEMPERATURE) }
}

/**
 * Sampling params for chat.completions.create, plus the subset to send as Observatory `requestConfig`.
 * @param {string} model
 * @param {{
 *   reasoningEffort?: unknown,
 *   temperature?: number|string|null,
 *   max?: number,
 *   effortFallback?: string,
 * }} [options]
 * @returns {{
 *   params: { temperature?: number, reasoning_effort?: string },
 *   requestConfig: { temperature?: number, reasoningEffort?: string },
 * }}
 */
export function resolveOpenAiChatParams(model, options = {}) {
  const temperature = options.temperature ?? DEFAULT_CHAT_TEMPERATURE
  const reasoningEffort = resolveOpenAiReasoningEffort(
    options.reasoningEffort,
    options.effortFallback ?? DEFAULT_REASONING_EFFORT,
  )

  /** @type {{ temperature?: number, reasoning_effort?: string }} */
  const params = {}
  /** @type {{ temperature?: number, reasoningEffort?: string }} */
  const requestConfig = {}

  if (modelSupportsCustomTemperature(model)) {
    params.temperature = clampOpenAiTemperature(temperature, options.max ?? DEFAULT_MAX_TEMPERATURE)
    requestConfig.temperature = params.temperature
  }

  if (modelSupportsReasoningEffort(model)) {
    params.reasoning_effort = reasoningEffort
    requestConfig.reasoningEffort = reasoningEffort
  }

  return { params, requestConfig }
}
