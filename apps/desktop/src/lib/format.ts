export const unknown = '未確認'

export function duration(ms: number | null): string {
  if (ms === null) return '—'
  const seconds = Math.floor(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

/** Minutes and seconds to the millisecond, rounded down so that the end of a file stays inside it. */
export function timecode(samples: number, sampleRate: number): string {
  const ms = Math.floor(samples * 1000 / sampleRate)
  return duration(ms) + '.' + String(ms % 1000).padStart(3, '0')
}

export function span(start: number, end: number, sampleRate: number): string {
  return timecode(start, sampleRate) + ' – ' + timecode(end, sampleRate)
}

export function audioFormat({ codec, bitDepth, sampleRate }: {
  codec: string | null
  bitDepth: number | null
  sampleRate: number | null
}): string {
  if (!codec) return '—'
  const name = codec.toUpperCase().replace(/^PCM_.*/, 'PCM')
  if (sampleRate === null) return name
  return name + ' ' + (bitDepth === null ? '' : bitDepth + '/') +
    sampleRate / 1000 + (bitDepth === null ? ' kHz' : '')
}
