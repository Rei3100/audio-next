/** Made-up music. No title or name here belongs to a real work. */
export const albums: {
  artist: string | null; album: string; codec: string; sampleRate: number; bitDepth: number | null; video?: boolean; titles: string[]
}[] = [
  { artist: '灯台と猫', album: '夜更けの設計図', codec: 'flac', sampleRate: 96_000, bitDepth: 24, titles: ['はじまりの余白', '硝子の階段', '夜更けの設計図', '白い呼吸', '午前四時の信号', '海へ続く廊下', 'ほどける糸', '灯りを消す前に'] },
  { artist: 'Paper Orbit', album: 'Slow Machines', codec: 'flac', sampleRate: 44_100, bitDepth: 16, titles: ['Slow Machines', 'Copper Rain', 'A Room with Two Moons', 'Static Garden', 'Return Address'] },
  { artist: '三日月合奏団', album: '組曲「水の記憶」', codec: 'flac', sampleRate: 192_000, bitDepth: 24, titles: ['第一曲 源流', '第二曲 霧の橋', '第三曲 雨脚', '第四曲 河口'] },
  { artist: '灯台と猫', album: '録音室の窓から（ライブ）', codec: 'alac', sampleRate: 48_000, bitDepth: 24, titles: ['硝子の階段（ライブ）', '話しはじめる前に', '白い呼吸（ライブ）', 'アンコール'] },
  { artist: null, album: '名前のないカセット', codec: 'mp3', sampleRate: 44_100, bitDepth: null, titles: ['A面 1', 'A面 2', 'B面 1'] },
  { artist: 'ミナモ', album: 'ひかりの粒', codec: 'aac', sampleRate: 48_000, bitDepth: null, titles: ['ひかりの粒', '改札の向こう', 'きみの輪郭について書かれたとても長い題名の曲が一覧の幅に収まらないときの見え方', 'またね'] },
  { artist: 'North Pier', album: 'Weather Notes', codec: 'flac', sampleRate: 88_200, bitDepth: 24, titles: ['Low Pressure', 'Salt', 'Weather Notes', 'Harbor, 6 A.M.'] },
  { artist: '星屑放送局', album: '第七話 本編', codec: 'aac', sampleRate: 48_000, bitDepth: null, video: true, titles: ['第七話'] },
]
