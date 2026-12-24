import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMatcher, HIT_WINDOW } from './meeting'
import { difficultyOf } from './room'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('junta duas batidas próximas na mesma sala, no nível de quem bateu antes', () => {
  const collect = createMatcher()
  const [a, b] = [vi.fn(), vi.fn()]
  collect('a', 'hard', a)
  vi.advanceTimersByTime(HIT_WINDOW - 100)
  collect('b', 'easy', b)
  vi.advanceTimersByTime(100)
  const { code } = a.mock.calls[0][0].match
  expect(a).toHaveBeenCalledWith({ match: { code, role: 'host' } })
  expect(b).toHaveBeenCalledWith({ match: { code, role: 'guest' } })
  expect(difficultyOf(code)).toBe('hard')
})

it('não junta batidas distantes nem repetidas do mesmo aparelho', () => {
  const collect = createMatcher()
  const [a, b] = [vi.fn(), vi.fn()]
  collect('a', 'easy', a)
  collect('a', 'easy', a)
  vi.advanceTimersByTime(HIT_WINDOW)
  collect('b', 'easy', b)
  vi.advanceTimersByTime(HIT_WINDOW)
  expect(a.mock.calls).toEqual([[{ miss: 'alone' }]])
  expect(b.mock.calls).toEqual([[{ miss: 'alone' }]])
})

it('com três batidas juntas, ninguém entra na sala errada', () => {
  const collect = createMatcher()
  const answers = ['a', 'b', 'c'].map((who) => {
    const answer = vi.fn()
    collect(who, 'easy', answer)
    return answer
  })
  vi.advanceTimersByTime(HIT_WINDOW)
  for (const answer of answers) expect(answer.mock.calls).toEqual([[{ miss: 'crowd' }]])
})
