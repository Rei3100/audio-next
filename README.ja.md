[English](README.md) | 日本語

# audio-next

audio-next は、音に関することを全部1つでできる Windows のアプリです。ライブラリの再生と管理、編集、タグとアートワーク、再生履歴、音楽の発見、音の抽出と修復、聴くための版の比較と作成を扱います。名前は仮のものです。

- **元のファイルは変えません**: メディアファイルを書き換えることはなく、作ったものには何から作ったかを残します。
- **手元のPCで動きます**: 音源がPCの外に出ることはありません。外部への問い合わせとダウンロードは、その都度許可を取ります。
- **完成した動画からの音楽**: 完成したステレオの音声から、歌を残したまま欲しい音楽を取り出すことを目指しています。

開発中で、まだ配布していません。何のためのものかは[こちら](docs/PRODUCT.md)、これから作るものは [Issue](../../issues) にあります。

## ビルドとテスト

Windows と Python 3.11、Node.js、Rust、FFmpeg が必要です。どのブロックもリポジトリのルートから始めます。

```powershell
cd apps/desktop
npm ci
npm run build
npm test
npm run demo      # 見本のデータで画面だけを動かす(http://127.0.0.1:5174)
```

```powershell
cargo test --workspace --locked
```

```powershell
cd workers/separation
python -m pip install ".[test]"
python -m pytest -q
```

## 権利

すべての権利を留保します。このリポジトリのコードと素材の利用は許諾していません。第三者のものには[第三者の表示](THIRD_PARTY_NOTICES.md)にある条件が適用されます。
