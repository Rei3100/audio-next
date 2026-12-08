import { AudioLines, Play } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { desktop, type SavedRegion } from '@/lib/api'
import { span, timecode } from '@/lib/format'

function sampleAt(time: string, sampleRate: number) {
  const match = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(time.trim())
  if (!match) return null
  const seconds = Number(match[2])
  return match[1] !== undefined && seconds >= 60 ? null : Math.round((Number(match[1] ?? 0) * 60 + seconds) * sampleRate)
}

/** The span between two times such as 1:23.5, or null when it is not a span inside the track. */
export function regionBounds(start: string, end: string, sampleRate: number, durationSamples: number) {
  const startSample = sampleAt(start, sampleRate)
  const endSample = sampleAt(end, sampleRate)
  if (startSample === null || endSample === null || startSample >= endSample || endSample > durationSamples) return null
  return { startSample, endSample }
}

export function Regions({ trackId, sampleRate, durationSamples, extract }: {
  trackId: number
  sampleRate: number | null
  durationSamples: number | null
  extract: (region: SavedRegion) => void
}) {
  const [regions, setRegions] = useState<SavedRegion[] | null>(null)
  const [start, setStart] = useState('0:00')
  const [end, setEnd] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const bounds = sampleRate === null || durationSamples === null ? null : regionBounds(start, end, sampleRate, durationSamples)

  useEffect(() => {
    let current = true
    void desktop.listRegions(trackId).then(result => {
      if (current) setRegions(result)
    }).catch(reason => {
      if (current) setError('保存した範囲を読み込めませんでした。 ' + String(reason))
    })
    return () => { current = false }
  }, [trackId])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!bounds || !regions || busy) return
    setBusy(true)
    setError(null)
    try {
      const saved = await desktop.saveRegion(trackId, bounds.startSample, bounds.endSample)
      setRegions(current => [...(current ?? []), saved])
    } catch (reason) {
      setError('範囲を保存できませんでした。 ' + String(reason))
    } finally {
      setBusy(false)
    }
  }

  /** Takes the position of this track's playback, so that a span can be marked by ear. */
  function mark(set: (time: string) => void, rate: number) {
    void desktop.playbackState().then(state => {
      if (state.track?.id === trackId) {
        setError(null)
        set(timecode(state.positionMs * rate / 1000, rate))
      } else setError('この曲を再生すると、今の位置を入れられます。')
    }).catch(reason => setError(String(reason)))
  }

  function play(regionId: number) {
    setError(null)
    void desktop.playRegion(trackId, regionId).catch(reason => {
      setError('範囲を再生できませんでした。 ' + String(reason))
    })
  }

  if (sampleRate === null || durationSamples === null) return null
  return <section aria-label="保存した範囲" className="mt-2 flex flex-col gap-2">
    <strong>保存した範囲</strong>
    <form onSubmit={save} className="flex items-end gap-2">
      <label className="min-w-0 flex-1 text-xs text-muted-foreground">開始
        <Input className="tabular" value={start} onChange={event => setStart(event.target.value)} />
      </label>
      <label className="min-w-0 flex-1 text-xs text-muted-foreground">終了
        <Input className="tabular" value={end} placeholder={timecode(durationSamples, sampleRate)} onChange={event => setEnd(event.target.value)} />
      </label>
      <Button type="submit" variant="outline" disabled={!bounds || !regions || busy}>範囲を保存</Button>
    </form>
    <div className="flex gap-2">
      <Button type="button" variant="ghost" size="sm" onClick={() => mark(setStart, sampleRate)}>今の位置を開始に</Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => mark(setEnd, sampleRate)}>今の位置を終了に</Button>
    </div>
    {regions?.map(region => <div key={region.id} className="flex items-center justify-between gap-2">
      <span className="tabular whitespace-nowrap">{span(region.startSample, region.endSample, region.sampleRate)}</span>
      <div className="flex">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="範囲を再生" title="範囲を再生" onClick={() => play(region.id)}><Play /></Button>
        <Button type="button" variant="ghost" size="sm" data-testid={'region-extract-' + region.id}
          onClick={() => extract(region)}><AudioLines />取り出す</Button>
      </div>
    </div>)}
    {error && <div role="alert" className="text-destructive">{error}</div>}
  </section>
}
