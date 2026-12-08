import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { desktop, type LibraryView, type TrackDetails, type TrackRow } from '@/lib/api'
import { audioFormat, duration, unknown } from '@/lib/format'
import { DerivedResults, ExtractDialog, type ExtractionSource } from '@/components/app/extract'
import { HEADER_HEIGHT, PAGE_SIZE, pageOffset, trackWindowOptions, windowOffsets } from '@/lib/track-window'
import { LibraryGroups, SourceGroups } from '@/pages/library/groups'
import { Cover, ListeningHistory } from '@/pages/library/listening'
import { Regions } from '@/pages/library/regions'
import { AudioLines, Clock, Disc3, FolderInput, ListPlus, MicVocal, Music, Play, Tags as TagsIcon, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { cn } from '@/lib/utils'

const columns = ['#', 'タイトル', 'アーティスト', 'アルバム', '長さ', '形式', '']
export type ViewSection = 'all' | LibraryView['kind']
const views = [
  ['all', 'すべての曲', Music], ['album', 'アルバム', Disc3], ['artist', 'アーティスト', MicVocal],
  ['source', '取り込み元', FolderInput],
  ['recent', '最近の取り込み', Clock], ['frequent', 'よく聴く', TrendingUp],
] as const
const tabs = ['版', '派生', 'タグ', '来歴'] as const
type Tab = typeof tabs[number]

interface LibraryProps {
  query: string
  selectedIds: number[]
  selectIds: (ids: number[]) => void
  selecting: (pending: boolean) => void
  selection: TrackRow | null
  select: (track: TrackRow | null) => void
  playingId: number | null
  play: (track: TrackRow) => void
  enqueue: (track: TrackRow) => void
  openImport: () => void
  openTags: () => void
  clearSearch: () => void
  visible: boolean
  openJobs: (id: number) => void
  playDerived: (id: number) => void
  section: ViewSection
  view: LibraryView | null
  changeSection: (section: ViewSection) => void
  chooseView: (view: LibraryView) => void
  revision: number
  historyRevision: number
}

export function Library(props: LibraryProps) {
  const { section, view, changeSection, chooseView, revision, historyRevision, query, selection } = props
  const [extractSource, setExtractSource] = useState<ExtractionSource | null>(null)
  useEffect(() => {
    if (!props.visible) setExtractSource(null)
  }, [props.visible])

  function openTrack(track: TrackRow) {
    if (track.extractionOnly) setExtractSource({ track, region: null })
    else props.play(track)
  }

  const grouped = view === null && (section === 'album' || section === 'artist')
  const key = JSON.stringify([revision, section, view, query, section === 'frequent' ? historyRevision : 0])
  return <>
    <aside className="flex w-52 shrink-0 flex-col gap-0.5 overflow-y-auto border-r bg-panel p-2 scrollbar-thin" aria-label="ビュー">
      {views.map(([kind, label, Icon]) => <button key={kind} data-slot="view"
        data-testid={'library-view-' + kind} aria-current={section === kind}
        className={cn('flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground transition-colors',
          'hover:bg-muted/70 hover:text-foreground', section === kind && 'bg-muted text-foreground')}
        onClick={() => {
          changeSection(kind)
          if (kind === 'all') props.clearSearch()
        }}><Icon className={cn('size-4', section === kind && 'text-brand')} />{label}</button>)}
    </aside>
    {view === null && section === 'source' ? <SourceGroups key={revision} choose={chooseView} />
      : grouped ? <LibraryGroups key={key} albums={section === 'album'} query={query} revision={revision} choose={chooseView} />
      : <TrackList key={key} {...props} activateTrack={openTrack} extract={track => setExtractSource({ track, region: null })} />}
    <Inspector track={selection} enqueue={props.enqueue} visible={props.visible} openJobs={props.openJobs}
      playDerived={props.playDerived} historyRevision={historyRevision}
      extractSource={extractSource} setExtractSource={setExtractSource} />
  </>
}

function TrackList({ query, view, section, changeSection, selectedIds, selectIds, selecting, select, playingId, activateTrack, enqueue, extract, openImport, openTags }: LibraryProps & {
  activateTrack: (track: TrackRow) => void
  extract: (track: TrackRow) => void
}) {
  const selected = new Set(selectedIds)
  const anchor = useRef<number | null>(null)
  const pending = useRef(false)
  const mounted = useRef(false)
  const keyboardCursor = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (pending.current) selecting(false)
    }
  }, [selecting])
  const scroll = useRef<HTMLDivElement>(null)
  const fetching = useRef(new Set<number>())
  const [pages, setPages] = useState<Map<number, TrackRow[]>>(new Map())
  const [total, setTotal] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cursor, setCursor] = useState(-1)
  const virtual = useVirtualizer({
    count: total ?? 0,
    getScrollElement: () => scroll.current,
    ...trackWindowOptions,
  })
  const items = virtual.getVirtualItems()
  const offsets = (total === null ? [0] : windowOffsets(items)).join(',')
  const rowAt = (index: number) => pages.get(pageOffset(index))?.[index % PAGE_SIZE]
  const rowId = (track: TrackRow) => track.sourceLocation ? 'source-track-' + track.sourceLocation.fileId : 'track-' + track.id

  useEffect(() => {
    if (error || !offsets) return
    for (const offset of offsets.split(',').map(Number)) {
      if (pages.has(offset) || fetching.current.has(offset)) continue
      fetching.current.add(offset)
      const request = view ? desktop.viewPage(view, query, offset, PAGE_SIZE) : desktop.page(query, offset, PAGE_SIZE)
      void request.then(page => {
        setTotal(page.total)
        setPages(current => {
          const next = new Map(current).set(offset, page.rows)
          if (next.size > 8) {
            const visible = new Set(windowOffsets(virtual.getVirtualItems()))
            const oldest = [...next.keys()].find(key => !visible.has(key))
            if (oldest !== undefined) next.delete(oldest)
          }
          return next
        })
      }).catch(reason => setError(String(reason))).finally(() => fetching.current.delete(offset))
    }
  }, [offsets, query, view, pages, error, virtual])

  // A keyboard move across a page can select the row when its request completes.
  const cursorTrack = rowAt(cursor)
  useEffect(() => {
    if (cursorTrack && keyboardCursor.current) {
      keyboardCursor.current = false
      anchor.current = cursor
      select(cursorTrack)
      selectIds([cursorTrack.id])
    }
  }, [cursor, cursorTrack, select, selectIds])

  function selectRange(start: number, length: number, keep: boolean) {
    if (pending.current) return
    pending.current = true
    selecting(true)
    async function idsInRange() {
      if (!view) return desktop.trackIds(query, start, length)
      const ids: number[] = []
      for (let offset = start; mounted.current && offset < start + length; offset += PAGE_SIZE) {
        const page = await desktop.viewPage(view, query, offset, Math.min(PAGE_SIZE, start + length - offset))
        ids.push(...page.rows.map(track => track.id))
      }
      return [...new Set(ids)]
    }
    void idsInRange().then(ids => {
      if (mounted.current) selectIds(keep ? [...new Set([...selectedIds, ...ids])] : ids)
    }).catch(reason => {
      if (mounted.current) setError(String(reason))
    }).finally(() => {
      pending.current = false
      if (mounted.current) selecting(false)
    })
  }

  function tableKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!total || event.nativeEvent.isComposing || event.altKey || event.metaKey || pending.current) return
    if (event.ctrlKey && event.key.toLowerCase() === 'a') {
      event.preventDefault()
      selectRange(0, total, false)
      return
    }
    if (event.ctrlKey) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const firstVisible = Math.floor((scroll.current?.scrollTop ?? 0) / trackWindowOptions.estimateSize())
      const next = cursor < 0 ? firstVisible : cursor + (event.key === 'ArrowDown' ? 1 : -1)
      const index = Math.max(0, Math.min(total - 1, next))
      keyboardCursor.current = true
      setCursor(index)
      virtual.scrollToIndex(index, { align: 'auto' })
    } else if (event.key === 'Enter') {
      const track = cursorTrack ?? (cursor < 0 ? rowAt(Math.floor((scroll.current?.scrollTop ?? 0) / trackWindowOptions.estimateSize())) : undefined)
      if (track) {
        event.preventDefault()
        activateTrack(track)
      }
    }
  }

  const heading = view?.kind === 'album' ? view.album ?? 'アルバム不明'
    : view?.kind === 'artist' ? view.artist ?? 'アーティスト不明'
    : view?.kind === 'source' ? view.path
    : section === 'all' && query ? '検索結果' : views.find(([kind]) => kind === section)?.[1]
  const canGoBack = view?.kind === 'album' || view?.kind === 'artist' || view?.kind === 'source'
  return <main className="library" data-testid={'library-tracks-' + section}>
      <div className="flex min-h-14 items-center gap-3 px-4 py-3">
        {canGoBack && <Button variant="outline" size="sm" data-testid="library-back-to-groups"
          onClick={() => changeSection(section)}>一覧へ戻る</Button>}
        <h1 className="truncate text-xl font-extrabold tracking-tight" title={view?.kind === 'source' ? view.path : undefined}>{heading}</h1>
        {view?.kind === 'album' && view.artist && <span className="muted">{view.artist}</span>}
        {total !== null && <span className="muted">{total.toLocaleString()} 曲</span>}
        <div className="spacer" />
      </div>
      {error && <div role="alert" className="notice error">
        曲を取得できませんでした。{error} <button onClick={() => setError(null)}>再試行</button>
      </div>}
      <div
        className="table-scroll track-scroll"
        ref={scroll}
        tabIndex={0}
        role="grid"
        aria-label="曲"
        aria-multiselectable="true"
        data-testid="library-track-grid"
        aria-rowcount={total === null ? -1 : total + 1}
        aria-activedescendant={cursorTrack && items.some(item => item.index === cursor) ? rowId(cursorTrack) : undefined}
        onKeyDown={tableKey}
      >
        <div className="track-line table-header" role="row" aria-rowindex={1}>
          {columns.map(column => <span role="columnheader" key={column} aria-label={column || '種類'}>{column}</span>)}
        </div>
        {total === null && !error && <div className="empty" role="status">曲を読み込み中…</div>}
        {total === 0 && <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Music /></EmptyMedia>
            <EmptyTitle>{section === 'frequent' ? '聴取回数に入った曲がありません'
              : query || section !== 'all' ? '一致する曲がありません' : '曲がまだありません'}</EmptyTitle>
            {!query && section === 'all' && <EmptyDescription>ファイル、フォルダ、ZIP をこのウィンドウにドロップすると取り込めます。</EmptyDescription>}
          </EmptyHeader>
          {!query && section === 'all' && <EmptyContent><Button onClick={openImport}>取り込みを開く</Button></EmptyContent>}
        </Empty>}
        <div className="track-spacer" style={{ height: virtual.getTotalSize() }}>
          {items.map(item => {
            const track = rowAt(item.index)
            const style = { height: item.size, transform: 'translateY(' + (item.start - HEADER_HEIGHT) + 'px)' }
            if (!track) return <div className="track-line virtual-row muted" key={item.key} style={style} aria-hidden="true">
              <span>{item.index + 1}</span><span>読み込み中…</span>
            </div>
            const location = track.sourceLocation
            return <ContextMenu key={item.key}><ContextMenuTrigger asChild><div
              id={rowId(track)}
              style={style}
              className={'track-line virtual-row track-row' + (track.id === playingId ? ' playing' : '')}
              role="row"
              aria-rowindex={item.index + 2}
              aria-selected={selected.has(track.id)}
              data-testid={'library-track-' + track.id}
              onClick={event => {
                if (pending.current) return
                keyboardCursor.current = false
                if (event.shiftKey && anchor.current !== null) {
                  selectRange(Math.min(anchor.current, item.index), Math.abs(anchor.current - item.index) + 1, event.ctrlKey)
                } else {
                  anchor.current = item.index
                  selectIds(event.ctrlKey
                    ? selected.has(track.id) ? selectedIds.filter(id => id !== track.id) : [...selectedIds, track.id]
                    : [track.id])
                }
                setCursor(item.index)
                select(track)
                scroll.current?.focus({ preventScroll: true })
              }}
              onDoubleClick={() => activateTrack(track)}
              onContextMenu={() => {
                keyboardCursor.current = false
                anchor.current = item.index
                setCursor(item.index)
                select(track)
                if (!selected.has(track.id)) selectIds([track.id])
              }}
            >
              <span role="gridcell">{track.id === playingId ? <AudioLines className="size-4" aria-label="再生中" /> : item.index + 1}</span>
              <span role="gridcell" className="track-title truncate" title={location?.archiveEntry ?? location?.path ?? track.title}>
                {location?.subFolder && <span className="secondary">{location.subFolder} / </span>}{track.title}
              </span>
              <span role="gridcell" className="truncate secondary" title={track.artist ?? undefined}>{track.artist ?? '—'}</span>
              <span role="gridcell" className="truncate secondary" title={track.album ?? undefined}>{track.album ?? '—'}</span>
              <span role="gridcell" className="secondary">{duration(track.durationMs)}</span>
              <span role="gridcell" className="truncate secondary format">{audioFormat(track)}</span>
              <span role="gridcell" className="muted">{track.extractionOnly ? '動画' : ''}</span>
            </div></ContextMenuTrigger><ContextMenuContent className="w-52">
              {!track.extractionOnly && <>
                <ContextMenuItem onSelect={() => activateTrack(track)}><Play />再生</ContextMenuItem>
                <ContextMenuItem onSelect={() => enqueue(track)}><ListPlus />再生キューに追加</ContextMenuItem>
                <ContextMenuSeparator />
              </>}
              <ContextMenuItem onSelect={() => extract(track)}><AudioLines />欲しい音を取り出す</ContextMenuItem>
              <ContextMenuItem onSelect={openTags}><TagsIcon />タグと画像を編集</ContextMenuItem>
            </ContextMenuContent></ContextMenu>
          })}
        </div>
      </div>
    </main>
}

function Inspector({ track, enqueue, visible, openJobs, playDerived, historyRevision, extractSource, setExtractSource }: Pick<LibraryProps, 'enqueue' | 'visible' | 'openJobs' | 'playDerived' | 'historyRevision'> & {
  track: TrackRow | null
  extractSource: ExtractionSource | null
  setExtractSource: (source: ExtractionSource | null) => void
}) {
  const [tab, setTab] = useState<Tab>('版')
  const [details, setDetails] = useState<TrackDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const id = track?.id

  useEffect(() => {
    let current = true
    if (id !== undefined) {
      void desktop.details(id).then(result => {
        if (current) {
          setDetails(result)
          setError(result ? null : '曲が見つかりませんでした。')
        }
      }).catch(reason => {
        if (current) setError(String(reason))
      })
    }
    return () => { current = false }
  }, [id])

  const detail = details?.id === id ? details : null
  const location = track?.sourceLocation ?? detail
  return <aside className="inspector panel" aria-label="選択中の曲">
    {visible && extractSource && <ExtractDialog source={extractSource} close={() => setExtractSource(null)}
      openJobs={id => { setTab('派生'); setExtractSource(null); openJobs(id) }} />}
    <div className="track-summary">
      {track && <div className="overflow-hidden rounded-xl border"><Cover trackId={track.id} /></div>}
      {track ? <>
        <div>
          <h2>{track.title}</h2>
          <div className="secondary">{track.artist ?? unknown} — {track.album ?? unknown}</div>
        </div>
        <div className="badges">
          {track.extractionOnly && <Badge variant="secondary">抽出用の動画</Badge>}
          <Badge variant="secondary">{audioFormat(track)}</Badge><Badge variant="outline">原本は変更なし</Badge>
        </div>
        {!track.extractionOnly && <Button variant="outline" onClick={() => enqueue(track)}><ListPlus />再生キューに追加</Button>}
        <Button data-testid="extract-open" onClick={() => setExtractSource({ track, region: null })}><AudioLines />欲しい音を取り出す</Button>
      </> : <div className="secondary">曲を選ぶと詳細を表示します。</div>}
    </div>
    <div className="tabs" role="tablist" aria-label="詳細">
      {tabs.map((label, index) => <button
        type="button" key={label} role="tab" id={'detail-tab-' + label}
        data-testid={label === '派生' ? 'derived-tab' : label === '来歴' ? 'listening-history-tab' : undefined}
        aria-selected={label === tab} aria-controls="detail-panel" tabIndex={label === tab ? 0 : -1}
        onClick={() => setTab(label)}
        onKeyDown={event => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]
          setTab(next)
          document.getElementById('detail-tab-' + next)?.focus()
        }}
      >{label}</button>)}
    </div>
    <div className="detail-panel" id="detail-panel" role="tabpanel" aria-labelledby={'detail-tab-' + tab}>
      {track && <>
        {tab === '版' && <>
          <div className="muted format">同じ曲の版（録音・盤・ファイルを区別）</div>
          <div className="detail-card"><i className="dot" /><div><strong>原本</strong><div className="muted format">{audioFormat(track)}</div></div></div>
          <span className="muted">別の録音や盤との関係は未確認です。</span>
          {visible && <Regions key={track.id} trackId={track.id} extract={region => setExtractSource({ track, region })}
            sampleRate={detail?.sampleRate ?? null} durationSamples={detail?.durationSamples ?? null} />}
        </>}
        {tab === '派生' && visible && <DerivedResults key={track.id} trackId={track.id} play={playDerived} />}
        {tab === 'タグ' && <dl className="metadata">
          <dt>タイトル</dt><dd>{track.title}</dd>
          <dt>アーティスト</dt><dd>{track.artist ?? unknown}</dd>
          <dt>アルバム</dt><dd>{track.album ?? unknown}</dd>
          <dt>長さ</dt><dd>{duration(track.durationMs)}</dd>
          <dt>形式</dt><dd>{audioFormat(track)}</dd>
          <dt>チャンネル</dt><dd>{detail?.channels ?? unknown}</dd>
        </dl>}
        {tab === '来歴' && (location ? <dl className="metadata">
          <dt>元の場所</dt><dd>{location.path}</dd>
          {location.archiveEntry !== null && <><dt>ZIP 内の場所</dt><dd>{location.archiveEntry}</dd></>}
          <dt>ファイル ID</dt><dd>{location.fileId}</dd>
          <dt>録音 ID</dt><dd>{detail?.recordingId ?? unknown}</dd>
          <dt>盤 ID</dt><dd>{detail?.releaseId ?? unknown}</dd>
          <dt>サイズ</dt><dd>{location.size.toLocaleString()} バイト</dd>
        </dl> : <span className="muted">{error ? '詳細を取得できませんでした。' : '詳細を読み込み中…'}</span>)}
        {tab === '来歴' && visible && <ListeningHistory trackId={track.id} revision={historyRevision} />}
      </>}
    </div>
  </aside>
}
