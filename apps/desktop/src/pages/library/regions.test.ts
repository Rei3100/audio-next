import { expect, test } from 'vitest'
import { regionBounds } from '@/pages/library/regions'

test('times become the samples of a span inside the track', () => {
  expect(regionBounds('0:01', '1:02.5', 96_000, 10_000_000)).toEqual({ startSample: 96_000, endSample: 6_000_000 })
  expect(regionBounds('0.5', '1', 44_100, 44_100)).toEqual({ startSample: 22_050, endSample: 44_100 })
})

test('a span that is empty, reversed, outside the track or not a time is refused', () => {
  for (const [start, end] of [['1', '1'], ['2', '1'], ['0', '3'], ['', '1'], ['-1', '1'], ['0', '1:60'], ['a', '1'], ['0', '']]) {
    expect(regionBounds(start, end, 48_000, 96_000)).toBeNull()
  }
})
