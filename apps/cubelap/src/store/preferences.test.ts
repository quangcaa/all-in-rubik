import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, exportPreferences, parsePreferences, sanitizePreferences, useSettings } from './settings'

describe('portable preferences', () => {
  it('round trips settings without session IDs or store methods', () => {
    useSettings.setState({ ...DEFAULT_SETTINGS, currentSessionId: 'private-session', theme: 'system', timerInput: 'stackmat', accentColor: '#2563eb', inspectionDuration: 20, audioVolume: 35 })
    const file = JSON.parse(JSON.stringify(exportPreferences()))
    expect(file.version).toBe(1)
    expect(file.preferences).not.toHaveProperty('currentSessionId')
    expect(file.preferences).not.toHaveProperty('set')
    expect(file.preferences).not.toHaveProperty('reset')
    expect(parsePreferences(file)).toMatchObject({ theme: 'system', timerInput: 'stackmat', accentColor: '#2563eb', inspectionDuration: 20, audioVolume: 35 })
  })

  it('allowlists keys and defaults invalid values without coercion', () => {
    const result = sanitizePreferences({ currentSessionId: 'other', set: 'malicious', reset: 'malicious', extra: true, theme: 'unknown', inspection: 'false', inspectionDuration: 0, audioVolume: Infinity, holdTime: -1, accentColor: 'url(javascript:alert(1))', backgroundColor: '#fff', averages: [2], timerModules: ['none', 'stats', 'scramble'] })
    expect(result.timerLayout.bottom.map((card) => card.type)).toEqual(['stats', 'scramble'])
    expect(result).toMatchObject({ theme: 'dark', inspection: true, inspectionDuration: 15, audioVolume: 100, holdTime: 300, accentColor: '', backgroundColor: '', averages: DEFAULT_SETTINGS.averages })
    for (const key of ['currentSessionId', 'set', 'reset', 'extra']) expect(result).not.toHaveProperty(key)
  })

  it.each([null, [], {}, { app: 'other', version: 1, preferences: {} }, { app: 'all-in-rubik-preferences', version: 2, preferences: {} }, { app: 'all-in-rubik-preferences', version: 1, preferences: [] }])('rejects unsupported envelopes: %j', (file) => {
    expect(() => parsePreferences(file)).toThrow()
  })

  it('fills missing preferences with independent default arrays', () => {
    const result = parsePreferences({ app: 'all-in-rubik-preferences', version: 1, preferences: {} })
    expect(result.averages).toEqual(DEFAULT_SETTINGS.averages)
    expect(result.averages).not.toBe(DEFAULT_SETTINGS.averages)
    expect(result.statsBlocks).not.toBe(DEFAULT_SETTINGS.statsBlocks)
    expect(result.timerLayout).not.toBe(DEFAULT_SETTINGS.timerLayout)
  })

  it('accepts valid boundaries and rejects fractional integer controls', () => {
    expect(sanitizePreferences({ inspectionDuration: 60, audioVolume: 0, timerSize: 140, animationSpeed: 0.25, accentColor: '#ABCDEF', stopKey: 'space', escapeAction: 'ignore' })).toMatchObject({ inspectionDuration: 60, audioVolume: 0, timerSize: 140, animationSpeed: 0.25, accentColor: '#ABCDEF', stopKey: 'space', escapeAction: 'ignore' })
    expect(sanitizePreferences({ inspectionDuration: 12.5, audioVolume: 1.5 }).inspectionDuration).toBe(15)
  })
})
