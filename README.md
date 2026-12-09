English | [日本語](README.ja.md)

# audio-next

audio-next is one Windows application for everything done with audio: playing and managing a library, editing, tags and
artwork, listening history, discovering music, extracting and restoring sound, and comparing and building versions to
listen to. The name is a working name.

- **Originals stay as they are.** Media files are never changed, and each result keeps where it came from.
- **It works on your machine.** Audio never leaves the PC, and each lookup or download asks for permission first.
- **Music from finished video.** The aim is to extract wanted music from the finished stereo mix, keeping the singing.

It is in development, and there is no release yet. [What it is for](docs/PRODUCT.md) and the
[open issues](../../issues) say where it is going.

## Build and test

Windows with Python 3.11, Node.js, Rust and FFmpeg. Each block starts from the repository root.

```powershell
cd apps/desktop
npm ci
npm run build
npm test
npm run demo      # the interface alone, over sample data, at http://127.0.0.1:5174
```

```powershell
cargo test --workspace --locked
```

```powershell
cd workers/separation
python -m pip install ".[test]"
python -m pytest -q
```

## Rights

All rights reserved. This repository grants no license to its code or assets. Third-party material is under the terms
in the [third-party notices](THIRD_PARTY_NOTICES.md).
