import { ListMusic, Pause, Play, SkipBack, SkipForward, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { desktop, type PlaybackState, type TrackRow } from '@/lib/api'
import { duration } from '@/lib/format'
import { Cover } from '@/pages/library/listening'

interface TransportProps {
  state: PlaybackState | null
  revision: number
  busy: boolean
  hasSelection: boolean
  openNow: () => void
  toggle: () => void
  previous: () => void
  next: () => void
  seek: (position: number) => void
  volume: (volume: number) => void
  remove: (id: number) => void
}

const filled = (value: number, max: number) => ({ '--filled': (max > 0 ? value / max * 100 : 0) + '%' }) as CSSProperties

export function Transport({ state, revision, busy, hasSelection, openNow, toggle, previous, next, seek, volume, remove }: TransportProps) {
  const track = state?.track
  const playing = state?.playing ?? false
  const length = track?.durationMs ?? null
  const upcoming = state?.upcoming ?? 0
  const loudness = state?.volume ?? 1
  const [dragPosition, setDragPosition] = useState<number | null>(null)
  const dragTrack = useRef<number | undefined>(undefined)
  const dragging = track && dragTrack.current === track.id
  const position = dragging ? dragPosition ?? state?.positionMs ?? 0 : state?.positionMs ?? 0

  return <footer aria-label="再生" className="grid h-[76px] shrink-0 grid-cols-[minmax(160px,1fr)_minmax(280px,1.6fr)_minmax(160px,1fr)] items-center gap-4 border-t bg-panel px-4">
    <button data-slot="now" aria-label="再生中の画面を開く" onClick={openNow}
      className="flex min-w-0 items-center gap-3 rounded-lg p-1 text-left transition-colors hover:bg-muted/60">
      <div className="size-12 shrink-0 overflow-hidden rounded-md border"><Cover trackId={track?.id ?? null} revision={revision} /></div>
      <div className="min-w-0">
        <div className="truncate text-[13px] font-bold" title={track?.title}>{track?.title ?? '再生する曲を選んでください'}</div>
        <div className="truncate text-xs text-muted-foreground">{track?.artist ?? '—'}</div>
      </div>
    </button>
    <div className="flex min-w-0 flex-col items-center gap-1">
      <div className="flex items-center gap-1.5">
        <Hint label="前の曲" keys="P"><Button variant="ghost" size="icon" aria-label="前の曲" disabled={busy || !state?.hasPrevious} onClick={previous}><SkipBack className="fill-current" /></Button></Hint>
        <Hint label={playing ? '一時停止' : '再生'} keys="Space"><Button size="icon-lg" className="rounded-full" aria-label={playing ? '一時停止' : '再生'}
          disabled={busy || (!track && !hasSelection)} onClick={toggle}>
          {playing ? <Pause className="fill-current" /> : <Play className="translate-x-px fill-current" />}
        </Button></Hint>
        <Hint label="次の曲" keys="N"><Button variant="ghost" size="icon" aria-label="次の曲" data-testid="transport-next" disabled={busy || !upcoming} onClick={next}><SkipForward className="fill-current" /></Button></Hint>
      </div>
      <div className="seek tabular flex w-full max-w-xl items-center gap-2.5 text-[11px] text-muted-foreground">
        <span className="w-10 text-right">{duration(position)}</span>
        <input
          className="range flex-1" style={filled(position, length ?? 0)}
          aria-label="再生位置" aria-valuetext={duration(position)} type="range"
          min={0} max={length ? length - 1 : 0} step={1} value={position}
          disabled={busy || !length}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId)
            dragTrack.current = track?.id
            setDragPosition(position)
          }}
          onPointerUp={event => {
            if (dragging) seek(event.currentTarget.valueAsNumber)
            dragTrack.current = undefined
            setDragPosition(null)
          }}
          onPointerCancel={() => {
            dragTrack.current = undefined
            setDragPosition(null)
          }}
          onChange={event => {
            const value = event.currentTarget.valueAsNumber
            if (dragTrack.current !== undefined) setDragPosition(value)
            else seek(value)
          }}
        />
        <span className="w-10">{duration(length)}</span>
      </div>
    </div>
    <div className="flex min-w-0 items-center justify-end gap-3">
      <span className="output-status tabular hidden truncate text-[11px] text-muted-foreground xl:block">
        {state?.outputRate ? (state.outputRate / 1000) + ' kHz 出力' : '出力は未接続'}
        {' · 音切れ ' + (state?.underruns ?? 0) + ' 回'}
      </span>
      <label className="volume flex items-center gap-2 text-muted-foreground">
        <Volume2 className="size-4 shrink-0" aria-hidden />
        <input className="range w-20" style={filled(loudness, 1)} aria-label="音量" type="range" min={0} max={1} step={0.01}
          value={loudness} onChange={event => volume(event.currentTarget.valueAsNumber)} />
      </label>
      <Queue state={state} revision={revision} busy={busy} remove={remove} />
    </div>
  </footer>
}

function Hint({ label, keys, children }: { label: string; keys: string; children: ReactNode }) {
  return <Tooltip>
    <TooltipTrigger asChild>{children}</TooltipTrigger>
    <TooltipContent>{label} <Kbd>{keys}</Kbd></TooltipContent>
  </Tooltip>
}

function Queue({ state, revision, busy, remove }: Pick<TransportProps, 'state' | 'revision' | 'busy' | 'remove'>) {
  const upcoming = state?.upcoming ?? 0
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState<TrackRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let active = true
    void desktop.queuePreview().then(rows => {
      if (active) {
        setPreview(rows)
        setError(null)
      }
    }).catch(reason => {
      if (active) setError(String(reason))
    })
    return () => { active = false }
  }, [open, upcoming, state?.track?.id, state?.queueRevision, revision])

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="sm" className="tabular" aria-label={'次に再生する曲 ' + upcoming + ' 曲'}><ListMusic />{upcoming}</Button>
    </PopoverTrigger>
    <PopoverContent align="end" side="top" className="max-h-80 w-80 gap-0 overflow-y-auto p-2 scrollbar-thin">
      <div className="px-2 pt-1 pb-2 text-xs font-bold text-muted-foreground">次に再生</div>
      {error ? <span role="alert" className="px-2">{error}</span> : <>
        {upcoming === 0 && <span className="px-2 pb-2 text-muted-foreground">次に再生する曲はありません</span>}
        {upcoming > 0 && preview.map(row => <div className="group flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted" key={row.id}>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px]" title={row.title}>{row.title}</div>
            <div className="truncate text-xs text-muted-foreground">{row.artist ?? '—'}</div>
          </div>
          <Button variant="ghost" size="icon-xs" disabled={busy} aria-label={row.title + ' をキューから除く'} onClick={() => remove(row.id)}><X /></Button>
        </div>)}
        {upcoming > preview.length && preview.length > 0 &&
          <span className="px-2 py-1 text-xs text-muted-foreground">ほか {upcoming - preview.length} 曲</span>}
      </>}
    </PopoverContent>
  </Popover>
}
