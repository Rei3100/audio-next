import { Archive, Folder, MicVocal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { desktop, type LibraryGroup, type LibraryView, type SourceGroup } from '@/lib/api'
import { Cover } from '@/pages/library/listening'
import { PAGE_SIZE, pageOffset, windowOffsets } from '@/lib/track-window'

export function SourceGroups({ choose }: { choose: (view: LibraryView) => void }) {
  const [groups, setGroups] = useState<SourceGroup[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (error) return
    let current = true
    void desktop.sourceGroups().then(rows => {
      if (current) setGroups(rows)
    }).catch(reason => {
      if (current) setError(String(reason))
    })
    return () => { current = false }
  }, [error])

  return <main className="library" data-testid="source-groups">
    <div className="flex min-h-14 items-center gap-3 px-4 py-3"><h1 className="text-xl font-extrabold tracking-tight">取り込み元</h1></div>
    {error && <div className="notice error" role="alert">取り込み元を取得できませんでした。{error} <button onClick={() => setError(null)}>再試行</button></div>}
    <div className="table-scroll group-scroll">
      {groups === null && !error && <div className="empty" role="status">読み込み中…</div>}
      {groups?.length === 0 && <div className="empty">登録したフォルダや ZIP はありません。</div>}
      {groups?.map(group => <div className="px-3 first:pt-2" key={group.id}>
        <button data-slot="group" className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-muted/70" title={group.path}
          onClick={() => choose({ kind: 'source', groupId: group.id, path: group.path })}>
          {group.kind === 'archive' ? <Archive className="size-4 shrink-0 text-muted-foreground" /> : <Folder className="size-4 shrink-0 text-muted-foreground" />}
          <span className="min-w-0 flex-1 truncate">{group.path}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{group.kind === 'archive' ? 'ZIP' : 'フォルダ'}</span>
        </button>
      </div>)}
    </div>
  </main>
}

export function LibraryGroups({ albums, query, revision, choose }: {
  albums: boolean
  query: string
  revision: number
  choose: (view: LibraryView) => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const fetching = useRef(new Set<number>())
  const [pages, setPages] = useState(new Map<number, LibraryGroup[]>())
  const [total, setTotal] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = scroll.current
    if (!element) return
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const columns = albums ? Math.max(2, Math.floor(width / 190)) : 1
  const height = albums ? Math.round((width - 24) / columns + 48) : 48
  const virtual = useVirtualizer({
    count: Math.ceil((total ?? 0) / columns),
    getScrollElement: () => scroll.current,
    estimateSize: () => height,
    overscan: 2,
  })
  useEffect(() => virtual.measure(), [virtual, height])
  const items = virtual.getVirtualItems()
  const offsets = (total === null ? [0] : windowOffsets(items.flatMap(item =>
    Array.from({ length: columns }, (_, col) => ({ index: item.index * columns + col }))
      .filter(({ index }) => index < total)))).join(',')

  useEffect(() => {
    if (!offsets || error) return
    for (const offset of offsets.split(',').map(Number)) {
      if (pages.has(offset) || fetching.current.has(offset)) continue
      fetching.current.add(offset)
      void desktop.groups(albums, query, offset, PAGE_SIZE).then(page => {
        setTotal(page.total)
        setPages(previous => {
          const next = new Map(previous).set(offset, page.rows)
          if (next.size > 8) {
            const visible = new Set(virtual.getVirtualItems().flatMap(item =>
              Array.from({ length: columns }, (_, col) => pageOffset(item.index * columns + col))))
            const oldest = [...next.keys()].find(key => !visible.has(key))
            if (oldest !== undefined) next.delete(oldest)
          }
          return next
        })
      }).catch(reason => setError(String(reason))).finally(() => fetching.current.delete(offset))
    }
  }, [albums, columns, error, offsets, pages, query, virtual])

  const heading = albums ? 'アルバム' : 'アーティスト'
  return <main className="library" data-testid={albums ? 'album-view' : 'artist-view'}>
    <div className="flex min-h-14 items-center gap-3 px-4 py-3"><h1 className="text-xl font-extrabold tracking-tight">{heading}</h1>{total !== null && <span className="muted">{total.toLocaleString()} 件</span>}</div>
    {error && <div className="notice error" role="alert">一覧を取得できませんでした。{error} <button onClick={() => setError(null)}>再試行</button></div>}
    <div className="table-scroll group-scroll" ref={scroll}>
      {total === null && !error && <div className="empty" role="status">読み込み中…</div>}
      {total === 0 && <div className="empty">表示する項目がありません。</div>}
      <div className="track-spacer" style={{ height: virtual.getTotalSize() }}>
        {items.map(item => <div className="absolute top-0 grid w-full px-3" key={item.key}
          style={{ height: item.size, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, transform: 'translateY(' + item.start + 'px)' }}>
          {Array.from({ length: columns }, (_, col) => {
            const index = item.index * columns + col
            const group = pages.get(pageOffset(index))?.[index % PAGE_SIZE]
            if (!group) return null
            const choice: LibraryView = albums
              ? { kind: 'album', artist: group.artist, album: group.album } : { kind: 'artist', artist: group.artist }
            return albums
              ? <button key={index} data-slot="group" data-testid="album-card" onClick={() => choose(choice)}
                className="flex min-w-0 flex-col self-start rounded-xl p-2 text-left transition-colors hover:bg-muted/70">
                <div className="mb-2 w-full overflow-hidden rounded-lg border"><Cover trackId={group.artworkTrackId} revision={revision} /></div>
                <strong className="w-full truncate text-[13px] font-bold">{group.album ?? 'アルバム不明'}</strong>
                <span className="w-full truncate text-xs text-muted-foreground">{group.artist ?? 'アーティスト不明'} · {group.count.toLocaleString()} 曲</span>
              </button>
              : <button key={index} data-slot="group" data-testid="artist-row" onClick={() => choose(choice)}
                className="flex h-11 min-w-0 items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-muted/70">
                <MicVocal className="size-4 shrink-0 text-muted-foreground" />
                <strong className="min-w-0 flex-1 truncate text-[13px] font-medium">{group.artist ?? 'アーティスト不明'}</strong>
                <span className="text-xs text-muted-foreground">{group.count.toLocaleString()} 曲</span>
              </button>
          })}
        </div>)}
      </div>
    </div>
  </main>
}
