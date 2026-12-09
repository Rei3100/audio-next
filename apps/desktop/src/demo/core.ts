import { emit } from '@tauri-apps/api/event'
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks'
import type { ImportSource, LibraryGroup, LibraryView, PlaybackState, TrackDetails, TrackRow } from '@/lib/api'
import type { Job } from '@/lib/extraction-api'
import type { TagSnapshot } from '@/lib/tag-edits'
import { albums } from '@/demo/fixtures'
import release from '../../../../VERSION?raw'

const tracks: TrackRow[] = albums.flatMap((album, a) => album.titles.map((title, i) => ({
  id: a * 100 + i + 1,
  extractionOnly: album.video ?? false,
  title,
  artist: album.artist,
  album: album.album,
  codec: album.codec,
  sampleRate: album.sampleRate,
  bitDepth: album.bitDepth,
  durationMs: 150_000 + (a * 37 + i * 53) % 170 * 1000,
})))

const now = Math.floor(Date.now() / 1000)
const jobs: Job[] = (['running', 'queued', 'completed', 'failed'] as const).map((state, i) => ({
  id: i + 1, trackId: tracks[i].id, title: tracks[i].title, request: ['ボーカルだけ', 'ピアノを抜く', '劇伴を取り出す', 'ドラムだけ'][i], state,
  input: 'C:\\Music\\' + tracks[i].title + '.flac', archiveEntry: null, rangeStart: 2_880_000, rangeEnd: 8_640_000,
  regionId: i === 0 ? 1 : null, sampleRate: 96_000,
  outputDir: 'C:/Music/out', createdAt: now - 600 + i * 60, startedAt: state === 'queued' ? null : now - 570,
  finishedAt: i > 1 ? now - 400 : null, reason: state === 'failed' ? 'モデルのファイルが見つかりません。' : null, method: null,
  events: state === 'running' ? [{ at: now - 560, phase: 'separating', details: { completed_blocks: 12, total_blocks: 40 } }] : [],
}))

const sources: ImportSource[] = [{
  name: '新しい録音', path: 'C:\\Music\\新しい録音', kind: 'folder',
  candidates: (['new', 'new', 'identical', 'same_name', 'unreadable'] as const).map((classification, i) => ({
    id: i + 1, title: ['朝の部屋', '階段', '窓辺', '遠い汽笛', '壊れた録音'][i], path: `C:\\Music\\新しい録音\\0${i + 1}.flac`, classification,
    reason: null, codec: 'flac', sampleRate: 96_000, bitDepth: 24, durationMs: 200_000 + i * 9000,
  })),
}]

/** Stands in for the Rust core. It holds no rule of the product: it only answers with fixed data. */
export function startDemo() {
  let position = 83_000
  let current: TrackRow | null = tracks[2]
  let playing = true
  let volume = 0.7
  let queue = tracks.slice(3, 12)

  const state = (): PlaybackState => ({
    track: current, playing, positionMs: position, hasPrevious: true, upcoming: queue.length, queueRevision: queue.length, volume,
    outputRate: 96_000, outputChannels: 2, outputEncoding: '32-bit float', historyRevision: 0, underruns: 0, error: null,
  })
  const found = (query: string) => tracks.filter(track => [track.title, track.artist, track.album].some(text => text?.includes(query)))
  const page = <T>(rows: T[], { offset, limit }: { offset: number; limit: number }) => ({ total: rows.length, rows: rows.slice(offset, offset + limit) })
  const inView = (view: LibraryView) => view.kind === 'album' ? tracks.filter(track => track.album === view.album)
    : view.kind === 'artist' ? tracks.filter(track => track.artist === view.artist) : tracks.slice(0, 20)

  // A command the demo does not answer is a defect of the demo, so it fails.
  const commands: Record<string, (args: never) => unknown> = {
    build_info: () => ({ displayName: 'audio-next', version: release.trim(), revision: 'demo', diagnostic: false }),
    playback_state: state,
    list_tracks: (args: { offset: number; limit: number }) => page(tracks, args),
    search_tracks: (args: { query: string; offset: number; limit: number }) => page(found(args.query), args),
    library_track_ids: (args: { query: string; offset: number; limit: number }) => page(found(args.query), args).rows.map(track => track.id),
    library_view_page: (args: { view: LibraryView; offset: number; limit: number }) => page(inView(args.view), args),
    source_group_tracks: (args: { offset: number; limit: number }) => page(tracks.slice(0, 8), args),
    list_source_groups: () => [{ id: 1, path: 'C:\\Music\\アルバム', kind: 'folder' }, { id: 2, path: 'C:\\Music\\ライブ.zip', kind: 'archive' }],
    library_groups: (args: { albums: boolean; offset: number; limit: number }) => page(albums.map((album, a): LibraryGroup => ({
      artist: album.artist, album: album.album, count: album.titles.length, artworkTrackId: a * 100 + 1,
    })), args),
    get_track_details: ({ trackId }: { trackId: number }): TrackDetails => ({
      ...tracks.find(track => track.id === trackId)!, fileId: trackId, recordingId: null, releaseId: null,
      path: `C:\\Music\\アルバム\\${trackId}.flac`, archiveEntry: null, size: 48_220_113, channels: 2, durationSamples: 9_600_000,
    }),
    cover_thumbnail: ({ trackId }: { trackId: number }) => cover(Math.floor(trackId / 100)),
    listening_history: () => ({ count: 14, lastAtMs: 1_790_000_000_000, recent: [
      { id: 1, startedAtMs: 1_790_000_000_000, listenedMs: 201_000, counted: true, outcome: 'ended' },
      { id: 2, startedAtMs: 1_789_900_000_000, listenedMs: 31_000, counted: false, outcome: 'skipped' }] }),
    list_regions: () => [{ id: 1, contentId: 1, sampleRate: 44_100, startSample: 1_323_000, endSample: 3_969_000 }],
    extraction_results: () => [{ id: 1, label: 'ボーカル', status: 'done', chosen: true }, { id: 2, label: 'ピアノ', status: 'held', chosen: false, details: { reason: 'ほかの楽器と重なっています。' } }],
    extraction_queue: () => ({ paused: false, jobs }),
    queue_preview: () => queue,
    upcoming_page: ({ offset, limit }: { offset: number; limit: number }) => queue.slice(offset, offset + limit),
    tag_snapshots: ({ ids }: { ids: number[] }): TagSnapshot[] => tracks.filter(track => ids.includes(track.id)).map(track => ({
      id: track.id, title: track.title, overrides: {}, encodings: {},
      observed: { title: [track.title], artist: track.artist ? [track.artist] : [], album: track.album ? [track.album] : [] },
    })),
    tag_artwork: () => [],
    scan_paths: () => sources,
    'plugin:dialog|open': () => ['C:\\Music\\新しい録音'],
    choose_version: () => undefined,
    play_view: ({ trackId }: { trackId: number }) => {
      const index = tracks.findIndex(track => track.id === trackId)
      current = tracks[index]
      queue = tracks.slice(index + 1, index + 10)
      position = 0
      playing = true
    },
    pause_player: () => { playing = false },
    resume_player: () => { playing = true },
    next_track: () => { current = queue[0]; queue = queue.slice(1); position = 0 },
    previous_track: () => { position = 0 },
    seek_player: ({ positionMs }: { positionMs: number }) => { position = positionMs },
    set_volume: (args: { volume: number }) => { volume = args.volume },
    enqueue_track: ({ trackId }: { trackId: number }) => { queue = [...queue, tracks.find(track => track.id === trackId)!] },
    remove_queued_track: ({ trackId }: { trackId: number }) => { queue = queue.filter(track => track.id !== trackId) },
  }

  mockWindows('main')
  mockIPC((command, args) => {
    const answer = commands[command]
    if (!answer) throw new Error('The demo does not answer ' + command)
    const result = answer(args as never)
    if (command !== 'playback_state') void emit('playback-state', state())
    return result
  }, { shouldMockEvents: true })
  setInterval(() => {
    if (!playing || !current) return
    position = Math.min(position + 500, current.durationMs ?? 0)
    void emit('playback-state', state())
  }, 500)
}

/** An abstract cover drawn for the demo. Every fifth album has none. */
function cover(index: number) {
  if (index % 5 === 4) return null
  const hue = index * 67 % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="oklch(0.72 0.12 ${hue})"/>`
    + `<circle cx="${30 + index * 13 % 40}" cy="${35 + index * 7 % 30}" r="${22 + index * 5 % 20}" fill="oklch(0.55 0.16 ${(hue + 40) % 360})"/>`
    + `<path d="M0 ${70 + index % 3 * 6} Q 30 50 55 72 T 100 62 V100 H0Z" fill="oklch(0.35 0.1 ${(hue + 80) % 360})"/></svg>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
