import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  modelSupportsCustomTemperature,
  modelSupportsReasoningEffort,
  clampOpenAiTemperature,
  buildOpenAiChatTemperature,
  resolveOpenAiReasoningEffort,
  resolveOpenAiChatParams,
} from '../../src/utils/openaiChatParams.js'

describe('modelSupportsCustomTemperature', () => {
  it('returns false for all gpt-5 family variants', () => {
    for (const model of [
      'gpt-5',
      'gpt-5-2025-08-07',
      'gpt-5-mini',
      'gpt-5-nano-2025-08-07',
      'gpt-5.4-mini',
      'gpt-5.6-luna',
      'gpt-5-chat-latest',
    ]) {
      assert.equal(modelSupportsCustomTemperature(model), false, model)
    }
  })

  it('returns false for gpt-6 family variants', () => {
    for (const model of ['gpt-6', 'gpt-6.2-astra', 'gpt-6.1-sol']) {
      assert.equal(modelSupportsCustomTemperature(model), false, model)
    }
  })

  it('returns false for o-series reasoning model variants', () => {
    for (const model of ['o1', 'o1-mini', 'o3-2025-04-16', 'o4-mini']) {
      assert.equal(modelSupportsCustomTemperature(model), false, model)
    }
  })

  it('returns true for non-reasoning models', () => {
    for (const model of [
      'gpt-4o-mini',
      'gpt-4.1-mini',
      'gpt-5x-compatible',
    ]) {
      assert.equal(modelSupportsCustomTemperature(model), true, model)
    }
  })
})

describe('modelSupportsReasoningEffort', () => {
  it('returns true for gpt-5 / gpt-6 / o-series', () => {
    assert.equal(modelSupportsReasoningEffort('gpt-5.6-luna'), true)
    assert.equal(modelSupportsReasoningEffort('gpt-6.2-astra'), true)
    assert.equal(modelSupportsReasoningEffort('o4-mini'), true)
  })

  it('returns false for gpt-4o-mini', () => {
    assert.equal(modelSupportsReasoningEffort('gpt-4o-mini'), false)
  })
})

describe('buildOpenAiChatTemperature', () => {
  it('omits temperature for gpt-5-nano', () => {
    assert.deepEqual(buildOpenAiChatTemperature('gpt-5-nano', 0.1), {})
  })

  it('includes clamped temperature for gpt-4o-mini', () => {
    assert.deepEqual(buildOpenAiChatTemperature('gpt-4o-mini', 0.2), { temperature: 0.2 })
  })

  it('omits temperature for gpt-5-mini', () => {
    assert.deepEqual(buildOpenAiChatTemperature('gpt-5-mini', 0.2), {})
  })

  it('omits temperature for GPT-5.6 variants', () => {
    for (const model of ['gpt-5.6-luna', 'gpt-5.6-terra', 'gpt-5.6-sol', 'gpt-5.6']) {
      assert.deepEqual(buildOpenAiChatTemperature(model, 0), {})
    }
  })

  it('includes zero temperature for supported models', () => {
    assert.deepEqual(buildOpenAiChatTemperature('gpt-4o-mini', 0), { temperature: 0 })
  })

  it('clamps temperature to max 0.3 by default', () => {
    assert.equal(clampOpenAiTemperature(0.9), 0.3)
    assert.equal(buildOpenAiChatTemperature('gpt-4.1-mini', 0.9).temperature, 0.3)
  })
})

describe('resolveOpenAiReasoningEffort', () => {
  it('accepts known effort values', () => {
    assert.equal(resolveOpenAiReasoningEffort('NONE'), 'none')
    assert.equal(resolveOpenAiReasoningEffort('minimal'), 'minimal')
    assert.equal(resolveOpenAiReasoningEffort('low'), 'low')
    assert.equal(resolveOpenAiReasoningEffort('medium'), 'medium')
    assert.equal(resolveOpenAiReasoningEffort('high'), 'high')
    assert.equal(resolveOpenAiReasoningEffort('xhigh'), 'xhigh')
  })

  it('falls back for unknown values', () => {
    assert.equal(resolveOpenAiReasoningEffort('bogus'), 'medium')
    assert.equal(resolveOpenAiReasoningEffort('', 'low'), 'low')
  })
})

describe('resolveOpenAiChatParams', () => {
  it('sends reasoning_effort and omits temperature for gpt-5.6-luna', () => {
    assert.deepEqual(resolveOpenAiChatParams('gpt-5.6-luna', { reasoningEffort: 'medium' }), {
      params: { reasoning_effort: 'medium' },
      requestConfig: { reasoningEffort: 'medium' },
    })
  })

  it('sends temperature and omits reasoning_effort for gpt-4o-mini', () => {
    assert.deepEqual(resolveOpenAiChatParams('gpt-4o-mini', { reasoningEffort: 'none' }), {
      params: { temperature: 0.2 },
      requestConfig: { temperature: 0.2 },
    })
  })

  it('defaults reasoning effort to medium (OpenAI implicit default)', () => {
    assert.equal(resolveOpenAiChatParams('gpt-5.6-luna').params.reasoning_effort, 'medium')
  })
})
