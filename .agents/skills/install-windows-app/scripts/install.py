"""Install the application for the current user into one folder, launch it there and stop it.

Usage: python -B .agents/skills/install-windows-app/scripts/install.py [--build] [--replace-running] [--launch [--cdp]] [--models <folder>]
       python -B .agents/skills/install-windows-app/scripts/install.py --quit

    --build            build first: npm run tauri -- build in apps/desktop, then the worker runtime
    --replace-running  stop a running audio-next.exe and install over it; without it, stop when one runs
    --launch           after installing, start the app on a hidden desktop, never on the owner's desktop
    --cdp              with --launch, open the DevTools protocol on port 9222 for a check
    --quit             stop the running audio-next.exe and do nothing else
    --models <folder>  the folder holding the model files models.toml names; default AN_MODELS_DIR

The install folder is %LOCALAPPDATA%\\Programs\\audio-next and holds audio-next.exe, worker\\ and models\\;
the Start menu opens it under the display name in product.json.
Every model file is checked against its size and sha256 in workers/separation/an_separation/models.toml
before anything is copied, and a mismatch stops the install. AN_PYTHON_ARCHIVE, AN_FFMPEG_BIN and,
when the pinned MSST definitions are not in the checkout, AN_MSST_ARCHIVE name the worker build inputs
that workers/separation/README.md describes.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import tomllib

ROOT = Path(__file__).resolve().parents[4]
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
EXE_NAME = "audio-next.exe"
MODELS_TOML = ROOT / "workers" / "separation" / "an_separation" / "models.toml"


def fail(message):
    print(message, file=sys.stderr)
    raise SystemExit(1)


def installed_root():
    local = os.environ.get("LOCALAPPDATA")
    if not local:
        fail("LOCALAPPDATA is not set; the install script installs for the current user on Windows.")
    return Path(local) / "Programs" / "audio-next"


def running():
    result = subprocess.run(["tasklist", "/FI", f"IMAGENAME eq {EXE_NAME}", "/FO", "CSV", "/NH"],
                            capture_output=True, text=True, creationflags=NO_WINDOW)
    return f'"{EXE_NAME}"' in result.stdout


def stop():
    """Stop the application by force; closing its window only hides it and no script reaches its tray."""
    if not running():
        return
    subprocess.run(["taskkill", "/IM", EXE_NAME, "/F", "/T"], capture_output=True, creationflags=NO_WINDOW)
    deadline = time.monotonic() + 10
    while running():
        if time.monotonic() > deadline:
            fail(f"{EXE_NAME} did not stop within 10 seconds; stop it yourself and run the script again.")
        time.sleep(0.5)


def head_commit():
    result = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "HEAD"], capture_output=True,
                            text=True, creationflags=NO_WINDOW)
    if result.returncode != 0:
        fail("Cannot read the checkout HEAD; run the install script from the repository root.")
    return result.stdout.strip()


def worker_folder(commit):
    return Path(tempfile.gettempdir()) / "audio-next-install" / commit / "worker"


def build(commit):
    npm = shutil.which("npm")
    if not npm:
        fail("npm is not on PATH; install Node.js or build by hand and run without --build.")
    result = subprocess.run([npm, "run", "tauri", "--", "build"], cwd=ROOT / "apps" / "desktop",
                            creationflags=NO_WINDOW)
    if result.returncode != 0:
        fail("The desktop build failed; fix what it printed and run the install script again.")
    python_archive = os.environ.get("AN_PYTHON_ARCHIVE")
    ffmpeg_bin = os.environ.get("AN_FFMPEG_BIN")
    missing = [name for name, value in (("AN_PYTHON_ARCHIVE", python_archive), ("AN_FFMPEG_BIN", ffmpeg_bin))
               if not value]
    if missing:
        fail("The worker runtime needs " + ", ".join(missing)
             + "; workers/separation/README.md says how to obtain the pinned inputs.")
    argv = ["pwsh", "-NoProfile", "-File", str(ROOT / "scripts" / "build_worker_runtime.ps1"),
            "-OutputDirectory", str(worker_folder(commit)), "-PythonArchive", python_archive,
            "-FFmpegDirectory", ffmpeg_bin]
    msst = os.environ.get("AN_MSST_ARCHIVE")
    if msst:
        argv += ["-MSSTArchive", msst]
    result = subprocess.run(argv, creationflags=NO_WINDOW)
    if result.returncode != 0:
        fail("The worker runtime build failed; fix what it printed and run the install script again.")


def model_records(toml_path=MODELS_TOML):
    """The files models.toml names, with the size and sha256 each is pinned to."""
    data = tomllib.loads(Path(toml_path).read_text(encoding="utf-8"))
    records = []
    for entry in data["models"].values():
        holders = [entry]
        config = entry.get("config")
        if isinstance(config, dict):
            holders.append(config)
        assets = entry.get("assets")
        if isinstance(assets, dict):
            holders += [value for value in assets.values() if isinstance(value, dict)]
        records += [holder for holder in holders if "path" in holder]
    return records


def copy_models(source, target, records):
    """Verify every source file against its pin and only then copy them all into target."""
    source = Path(source)
    for record in records:
        path = source / record["path"]
        if not path.is_file():
            fail(f"The models folder does not hold {path}; pass --models with the folder models.toml names.")
        size = path.stat().st_size
        if size != record["size"]:
            fail(f"{path} is {size} bytes but models.toml pins {record['size']}; the file is not the pinned model.")
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1 << 20), b""):
                digest.update(chunk)
        if digest.hexdigest() != record["sha256"]:
            fail(f"{path} hashes to {digest.hexdigest()} but models.toml pins {record['sha256']}; "
                 "the file is not the pinned model.")
    target = Path(target)
    if target.exists():
        shutil.rmtree(target)
    for record in records:
        path = target / record["path"]
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / record["path"], path)


def stage(root, exe, worker, models, records):
    """Assemble the whole new install beside root, so that nothing installed changes until it is complete."""
    staged = root.with_name(root.name + ".new")
    if staged.exists():
        shutil.rmtree(staged)
    copy_models(models, staged / "models", records)
    shutil.copytree(worker, staged / "worker")
    shutil.copyfile(exe, staged / EXE_NAME)
    return staged


def replace(root, staged):
    """Swap the staged install in for root.

    A run stopped between the two renames leaves root.old behind, which the next run removes before its own swap.
    """
    old = root.with_name(root.name + ".old")
    if old.exists():
        shutil.rmtree(old)
    if root.exists():
        root.rename(old)
    staged.rename(root)
    if old.exists():
        shutil.rmtree(old)


def add_start_menu_shortcut(exe):
    """Put a shortcut to exe in the current user's Start menu under the product's display name."""
    name = json.loads((ROOT / "product.json").read_text(encoding="utf-8"))["displayName"]
    shortcut = Path(os.environ["APPDATA"]) / "Microsoft" / "Windows" / "Start Menu" / "Programs" / f"{name}.lnk"
    script = ("$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:AN_SHORTCUT); "
              "$s.TargetPath = $env:AN_SHORTCUT_TARGET; $s.WorkingDirectory = $env:AN_SHORTCUT_FOLDER; $s.Save()")
    environment = dict(os.environ, AN_SHORTCUT=str(shortcut), AN_SHORTCUT_TARGET=str(exe),
                       AN_SHORTCUT_FOLDER=str(exe.parent))
    result = subprocess.run(["pwsh", "-NoProfile", "-NonInteractive", "-Command", script], env=environment,
                            capture_output=True, text=True, creationflags=NO_WINDOW)
    if result.returncode != 0:
        fail(f"Could not write the Start menu shortcut {shortcut}: {result.stderr.strip()}")


def launch_app(exe, with_cdp):
    sys.path.insert(0, str(ROOT / "tests" / "acceptance"))
    try:
        from hidden_desktop import HiddenDesktop
    finally:
        sys.path.pop(0)
    # The check is of the installed folders, so the overrides that would point the app elsewhere are left out.
    environment = {name: value for name, value in os.environ.items()
                   if name.upper() not in {"AN_WORKER_PYTHON", "AN_MODELS_DIR"}}
    if with_cdp:
        environment["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = (
            "--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1")
    try:
        desktop = HiddenDesktop()
        desktop.launch(exe, environment)
    except RuntimeError as error:
        fail(str(error))
    # The handles stay referenced until the script exits; the application keeps running on its desktop.
    globals()["_launched_desktop"] = desktop
    where = " (CDP: http://127.0.0.1:9222/json)" if with_cdp else ""
    print(f"launched {exe} on a hidden desktop{where}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Install the application on this machine.",
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--build", action="store_true")
    parser.add_argument("--replace-running", action="store_true")
    parser.add_argument("--launch", action="store_true")
    parser.add_argument("--cdp", action="store_true")
    parser.add_argument("--quit", action="store_true")
    parser.add_argument("--models", default=os.environ.get("AN_MODELS_DIR"))
    args = parser.parse_args(argv)
    if os.name != "nt":
        fail("The install script runs on Windows.")
    if args.cdp and not args.launch:
        fail("--cdp is given together with --launch.")
    if args.quit:
        stop()
        print("Stopped the running application.")
        return 0
    commit = head_commit()
    if args.build:
        build(commit)
    target = Path(os.environ.get("CARGO_TARGET_DIR") or ROOT / "target")
    exe = target / "release" / EXE_NAME
    if not exe.is_file():
        fail(f"{exe} is missing; pass --build to build the application first.")
    worker = worker_folder(commit)
    if not (worker / "python.exe").is_file():
        fail(f"The worker runtime is missing at {worker}; pass --build to build it first.")
    if not args.models:
        fail("No models folder; pass --models or set AN_MODELS_DIR to the folder models.toml names.")
    source = Path(args.models)
    if not source.is_dir():
        fail(f"The models folder {source} does not exist.")
    if running() and not args.replace_running:
        fail(f"{EXE_NAME} is running; pass --replace-running or stop it and run the script again.")
    root = installed_root()
    staged = stage(root, exe, worker, source, model_records())
    stop()
    replace(root, staged)
    add_start_menu_shortcut(root / EXE_NAME)
    print(f"installed {root / EXE_NAME} from commit {commit}")
    if args.launch:
        launch_app(root / EXE_NAME, args.cdp)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
