import { cube3x3x3 } from 'cubing/puzzles'
import { beforeEach, expect, it, vi } from 'vitest'
import { generateBulkScrambles, generateStepScramble, type ScrambleStep } from './timer-tool-scrambles'

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }))
vi.mock('cubing/scramble', () => ({ randomScrambleForEvent: generate }))
beforeEach(() => generate.mockReset())

it.each(['Cross', 'F2L', 'OLL', 'PLL'] as ScrambleStep[])('generates usable %s practice states', async (step) => {
  const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
  const seen = new Set<string>()
  for (let i = 0; i < 80; i++) {
    const scramble = await generateStepScramble('333', step, () => (i + 0.5) / 80)
    seen.add(scramble)
    const state = solved.applyAlg(scramble).patternData
    const clean = (type: 'EDGES' | 'CORNERS', from: number, to: number) => state[type].pieces.slice(from, to).every((piece, idx) => piece === idx + from && state[type].orientation[idx + from] === 0)
    expect(state.CENTERS.pieces).toEqual(solved.patternData.CENTERS.pieces)
    expect(clean('EDGES', 4, 8)).toBe(step !== 'Cross')
    if (step === 'F2L') {
      expect(clean('EDGES', 9, 12) && clean('CORNERS', 5, 8)).toBe(true)
      expect(clean('EDGES', 8, 9) && clean('CORNERS', 4, 5)).toBe(false)
    }
    if (step === 'OLL' || step === 'PLL') {
      expect(clean('EDGES', 8, 12) && clean('CORNERS', 4, 8)).toBe(true)
      expect([...state.EDGES.orientation.slice(0, 4), ...state.CORNERS.orientation.slice(0, 4)].every((ori) => ori === 0)).toBe(step === 'PLL')
      if (step === 'PLL') for (const alg of ['', 'U', "U'", 'U2']) {
        expect(solved.applyAlg(scramble).applyAlg(alg).experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true })).toBe(false)
      }
    }
  }
  expect(seen.size).toBeGreaterThan(3)
})

it('accepts one-handed 3x3 but not other 3x3 variants or sizes for practice', async () => {
  await expect(generateStepScramble('333oh', 'F2L')).resolves.toBeTruthy()
  await expect(generateStepScramble('333bf', 'Cross')).rejects.toThrow()
  await expect(generateStepScramble('222', 'PLL')).rejects.toThrow()
})

it('generates exactly the requested batch in order using the event mapping without prefetch', async () => {
  generate.mockResolvedValueOnce('first').mockResolvedValueOnce('second').mockResolvedValueOnce('third')
  await expect(generateBulkScrambles('222oh', 3, new AbortController().signal)).resolves.toBe('first\nsecond\nthird')
  expect(generate.mock.calls).toEqual([['222'], ['222'], ['222']])
})

it('validates quantity and event, and stops requesting scrambles after cancellation', async () => {
  const controller = new AbortController()
  for (const invalid of [0, 1.5, 51, Infinity, NaN]) await expect(generateBulkScrambles('333', invalid, controller.signal)).rejects.toThrow()
  await expect(generateBulkScrambles('other', 1, controller.signal)).rejects.toThrow()
  expect(generate).not.toHaveBeenCalled()
  generate.mockImplementationOnce(async () => { controller.abort(); return 'first' })
  await expect(generateBulkScrambles('333', 3, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(generate).toHaveBeenCalledOnce()
})
