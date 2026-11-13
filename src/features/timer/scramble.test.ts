import { beforeEach, describe, expect, it, vi } from 'vitest'

const { randomScramble } = vi.hoisted(() => ({ randomScramble: vi.fn() }))
vi.mock('cubing/scramble', () => ({ randomScrambleForEvent: randomScramble }))

beforeEach(() => {
  vi.resetModules()
  randomScramble.mockReset()
})

describe('scramble queue', () => {
  it('returns a scramble and prefetches the next for the correct event', async () => {
    randomScramble.mockResolvedValue({ toString: () => 'R U' })
    const { nextScramble } = await import('./scramble')
    expect(await nextScramble('333oh')).toBe('R U')
    expect(randomScramble).toHaveBeenCalledTimes(2)
    expect(randomScramble).toHaveBeenCalledWith('333oh')
  })

  it('keeps puzzle queues separate', async () => {
    randomScramble.mockImplementation(async (event: string) => ({ toString: () => event }))
    const { nextScramble } = await import('./scramble')
    expect(await nextScramble('222')).toBe('222')
    expect(await nextScramble('333')).toBe('333')
    expect(await nextScramble('222')).toBe('222')
  })

  it('surfaces generation failures and can retry without an unhandled prefetch rejection', async () => {
    randomScramble
      .mockRejectedValueOnce(new Error('Worker failed'))
      .mockRejectedValueOnce(new Error('Prefetch failed'))
      .mockResolvedValue({ toString: () => 'F R' })
    const { nextScramble } = await import('./scramble')
    await expect(nextScramble('333')).rejects.toThrow('Worker failed')
    await expect(nextScramble('333')).rejects.toThrow('Prefetch failed')
    expect(await nextScramble('333')).toBe('F R')
  })
})
