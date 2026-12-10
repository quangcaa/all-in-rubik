import type { AlgCase } from '@rubik/shared/data/algs/types'
import type { TrainerResult } from '@rubik/shared/lib/types'

export interface CaseStat {
  /** Tổng số lần luyện (cả hai chế độ) */
  attempts: number
  /** Số lần luyện bấm giờ */
  timed: number
  /** Số lần luyện nhận diện */
  recognition: number
  /** Số lần nhận diện đúng */
  correct: number
  /** Thời gian tốt nhất (ms), Infinity nếu chưa có */
  best: number
  /** Thời gian trung bình (ms), 0 nếu chưa có */
  mean: number
}

export function statsByCase(results: TrainerResult[]): Map<string, CaseStat> {
  const acc = new Map<string, { attempts: number; timed: number; recognition: number; correct: number; best: number; sum: number }>()
  for (const r of results) {
    if (r.mode !== 'recognition' && (!Number.isFinite(r.time) || r.time <= 0)) continue
    const a = acc.get(r.caseId) ?? { attempts: 0, timed: 0, recognition: 0, correct: 0, best: Infinity, sum: 0 }
    a.attempts++
    if (r.mode === 'recognition') {
      a.recognition++
      if (r.correct) a.correct++
    } else if (r.time > 0) {
      a.timed++
      a.sum += r.time
      if (r.time < a.best) a.best = r.time
    }
    acc.set(r.caseId, a)
  }
  const out = new Map<string, CaseStat>()
  for (const [id, a] of acc) {
    out.set(id, {
      attempts: a.attempts,
      timed: a.timed,
      recognition: a.recognition,
      correct: a.correct,
      best: a.best,
      mean: a.timed ? a.sum / a.timed : 0,
    })
  }
  return out
}

/** Trung bình thời gian của các case trong phạm vi đang luyện */
export function globalTimedMean(stats: Map<string, CaseStat>, ids: string[]): number {
  let sum = 0
  let n = 0
  for (const id of ids) {
    const s = stats.get(id)
    if (s && s.timed > 0) {
      sum += s.mean * s.timed
      n += s.timed
    }
  }
  return n ? sum / n : 0
}

/**
 * Trọng số chọn case: case chưa luyện, nhận diện sai nhiều hoặc giải chậm hơn
 * mức trung bình sẽ được chọn thường xuyên hơn.
 */
export function caseWeight(stat: CaseStat | undefined, globalMean: number): number {
  if (!stat || stat.attempts === 0) return 2.5
  let w = 1
  if (stat.recognition > 0) w += (1 - stat.correct / stat.recognition) * 3
  if (stat.mean > 0 && globalMean > 0) w += Math.min(2, Math.max(0, (stat.mean / globalMean - 1) * 2))
  return w
}

/** Chọn ngẫu nhiên có trọng số, tránh lặp lại case vừa luyện nếu có nhiều lựa chọn */
export function pickWeighted(
  cases: AlgCase[],
  stats: Map<string, CaseStat>,
  excludeId?: string,
  random: () => number = Math.random,
): AlgCase | undefined {
  const pool = excludeId && cases.length > 1 ? cases.filter((c) => c.id !== excludeId) : cases
  if (pool.length === 0) return undefined
  const gm = globalTimedMean(stats, pool.map((c) => c.id))
  const weights = pool.map((c) => caseWeight(stats.get(c.id), gm))
  const total = weights.reduce((a, b) => a + b, 0)
  let roll = random() * total
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return pool[i]
  }
  return pool[pool.length - 1]
}

/** Tạo 4 đáp án cho chế độ nhận diện: 1 đáp án đúng + các case khác */
export function buildChoices(
  correct: AlgCase,
  pool: AlgCase[],
  sameSet: AlgCase[],
  size = 4,
  random: () => number = Math.random,
): AlgCase[] {
  const seen = new Set<string>([correct.id])
  const candidates: AlgCase[] = []
  for (const c of [...pool, ...sameSet]) {
    if (seen.has(c.id)) continue
    seen.add(c.id)
    candidates.push(c)
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[candidates[i], candidates[j]] = [candidates[j], candidates[i]]
  }
  const out = [correct, ...candidates.slice(0, Math.max(0, size - 1))]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
