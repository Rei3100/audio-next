import type { VirtualizerOptions } from '@tanstack/react-virtual'

export const PAGE_SIZE = 64
export const ROW_HEIGHT = 36
export const HEADER_HEIGHT = ROW_HEIGHT

export const trackWindowOptions = {
  estimateSize: () => ROW_HEIGHT,
  overscan: 6,
  scrollMargin: HEADER_HEIGHT,
  scrollPaddingStart: HEADER_HEIGHT,
} satisfies Partial<VirtualizerOptions<HTMLDivElement, HTMLDivElement>>

export function pageOffset(index: number): number {
  return Math.floor(index / PAGE_SIZE) * PAGE_SIZE
}

export function windowOffsets(items: ReadonlyArray<{ index: number }>): number[] {
  return [...new Set(items.map(({ index }) => pageOffset(index)))]
}
