import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { desktop, type PlaybackState, type TrackRow } from '@/lib/api'
import { Cover, useListening } from '@/pages/library/listening'
import { listeningTime, queueMovement } from '@/lib/listening-display'
import { PAGE_SIZE } from '@/lib/track-window'

export function NowPlaying({ state, track, revision, busy, remove, move }: {
  state: PlaybackState | null
  track: TrackRow | null
  revision: number
  busy: boolean
  remove: (id: number) => void
  move: (id: number, earlier: boolean) => void
}) {
  const total = state?.upcoming ?? 0
  const queueRevision = state?.queueRevision
  const [page, setPage] = useState(0)
  const offset = Math.min(page * PAGE_SIZE, Math.max(0, Math.ceil(total / PAGE_SIZE) - 1) * PAGE_SIZE)
  const [queue, setQueue] = useState<{ offset: number; revision: number | undefined; trackId: number | undefined; total: number; rows?: TrackRow[]; error?: string } | null>(null)
  const trackId = track?.id
  const history = useListening(trackId ?? null, state?.historyRevision ?? 0)
  useEffect(() => {
    if (!total) return
    let current = true
    const context = { offset, revision: queueRevision, trackId, total }
    void desktop.upcomingPage(offset, PAGE_SIZE).then(rows => {
      if (current) setQueue({ ...context, rows })
    }).catch(error => {
      if (current) setQueue({ ...context, error: String(error) })
    })
    return () => { current = false }
  }, [offset, queueRevision, total, trackId, revision])

  const current = queue?.offset === offset && queue.revision === queueRevision &&
    queue.trackId === trackId && queue.total === total ? queue : null
  return <main className="min-w-0 flex-1 overflow-y-auto scrollbar-thin" data-testid="now-playing">
    <div className="mx-auto w-full max-w-5xl px-6 pt-8 pb-16">
      {track ? <section className="mb-9 grid grid-cols-[minmax(160px,300px)_minmax(0,1fr)] items-end gap-7">
        <div className="overflow-hidden rounded-2xl border shadow-xs"><Cover trackId={track.id} revision={revision} /></div>
        <div className="min-w-0">
          <h1 data-testid="now-title" className="text-2xl font-extrabold tracking-tight wrap-anywhere">{track.title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{track.artist ?? 'アーティスト不明'} · {track.album ?? 'アルバム不明'}</p>
          <dl className="tabular mt-5 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-[13px] [&_dt]:text-muted-foreground">
            <dt>出力形式</dt><dd data-testid="now-output">{state?.outputRate
              ? [state.outputRate.toLocaleString() + ' Hz', (state.outputChannels ?? '不明') + ' ch', state.outputEncoding]
                .filter(Boolean).join(' · ') : '出力なし'}</dd>
            <dt>聴取回数</dt><dd data-testid="now-play-count">{history?.summary?.count.toLocaleString() ?? '—'}</dd>
            <dt>最後の聴取</dt><dd data-testid="now-last-played">{history?.summary ? listeningTime(history.summary.lastAtMs) : '—'}</dd>
          </dl>
          {history?.error && <p role="alert">聴取の記録を取得できませんでした。{history.error}</p>}
        </div>
      </section> : <div className="mb-9 text-muted-foreground">再生する曲をライブラリから選んでください。</div>}
      <section data-testid="now-queue">
        <div className="mb-3 flex items-center gap-3">
          <h2 className="text-[15px] font-bold">次に再生</h2><span className="text-[13px] text-muted-foreground">{total.toLocaleString()} 曲</span>
          <div className="flex-1" />
          {total > PAGE_SIZE && <>
            <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setPage(offset / PAGE_SIZE - 1)}>前のページ</Button>
            <Button variant="outline" size="sm" disabled={offset + PAGE_SIZE >= total} onClick={() => setPage(offset / PAGE_SIZE + 1)}>次のページ</Button>
          </>}
        </div>
        {!total ? <p className="text-muted-foreground">次の曲はありません。</p>
          : current?.error ? <p role="alert">キューを取得できませんでした。{current.error}</p>
          : !current?.rows ? <p role="status">読み込み中…</p>
          : <ol start={offset + 1} className="rounded-xl border bg-panel p-1.5 shadow-xs">
            {current.rows.map((row, index) => {
              const movement = queueMovement(offset + index, total)
              return <li key={row.id} data-testid={'now-queue-track-' + row.id}
                className="grid grid-cols-[2rem_minmax(0,2fr)_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-1 hover:bg-muted/70">
                <span className="tabular text-right text-xs text-muted-foreground">{offset + index + 1}</span>
                <span className="truncate text-[13px] font-medium">{row.title}</span>
                <span className="truncate text-xs text-muted-foreground">{row.artist ?? '—'}</span>
                <span className="flex">
                  <Button variant="ghost" size="icon-sm" disabled={busy || !movement.earlier} aria-label={row.title + 'を前へ'} data-testid={'queue-earlier-' + row.id} onClick={() => move(row.id, true)}><ChevronUp /></Button>
                  <Button variant="ghost" size="icon-sm" disabled={busy || !movement.later} aria-label={row.title + 'を後ろへ'} data-testid={'queue-later-' + row.id} onClick={() => move(row.id, false)}><ChevronDown /></Button>
                  <Button variant="ghost" size="icon-sm" disabled={busy} aria-label={row.title + 'をキューから削除'} data-testid={'queue-remove-' + row.id} onClick={() => remove(row.id)}><X /></Button>
                </span>
              </li>
            })}
          </ol>}
      </section>
    </div>
  </main>
}
