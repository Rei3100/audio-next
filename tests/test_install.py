"""The install script copies the files models.toml names and refuses anything that differs from its pin."""
import hashlib
import importlib.util
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / ".agents" / "skills" / "install-windows-app" / "scripts" / "install.py"
SPEC = importlib.util.spec_from_file_location("install", SCRIPT)
install = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(install)

FILES = {"small/model.bin": b"abc", "big/model.bin": b"de",
         "big/config.yaml": b"fg", "big/tokenizer.json": b"x"}


def sha(data):
    return hashlib.sha256(data).hexdigest()


MODELS_TOML = f"""
[models.small]
path = "small/model.bin"
size = {len(FILES["small/model.bin"])}
sha256 = "{sha(FILES["small/model.bin"])}"

[models.with_config]
path = "big/model.bin"
size = {len(FILES["big/model.bin"])}
sha256 = "{sha(FILES["big/model.bin"])}"
config = {{ path = "big/config.yaml", size = {len(FILES["big/config.yaml"])}, sha256 = "{sha(FILES["big/config.yaml"])}" }}
assets = {{ tokenizer = {{ path = "big/tokenizer.json", size = {len(FILES["big/tokenizer.json"])}, sha256 = "{sha(FILES["big/tokenizer.json"])}" }} }}

[models.string_config]
path = "small/other.bin"
size = 1
sha256 = "{sha(b"z")}"
config = "not-a-file"
"""


@pytest.fixture
def pinned(tmp_path):
    toml = tmp_path / "models.toml"
    toml.write_text(MODELS_TOML, encoding="utf-8")
    source = tmp_path / "source"
    for relative, data in FILES.items():
        path = source / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    path = source / "small/other.bin"
    path.write_bytes(b"z")
    return toml, source


def test_records_name_every_file_including_configs_and_assets(pinned):
    toml, _ = pinned
    records = install.model_records(toml)
    assert sorted(record["path"] for record in records) == sorted([*FILES, "small/other.bin"])


def test_copy_puts_every_pinned_file_at_its_path(pinned, tmp_path):
    toml, source = pinned
    target = tmp_path / "installed" / "models"
    install.copy_models(source, target, install.model_records(toml))
    for relative, data in FILES.items():
        assert (target / relative).read_bytes() == data


@pytest.mark.parametrize(("relative", "damage"), [("big/model.bin", b"corrupt"), ("big/config.yaml", b"")])
def test_a_differing_file_stops_the_copy_before_anything_lands(pinned, tmp_path, relative, damage):
    toml, source = pinned
    (source / relative).write_bytes(damage)
    target = tmp_path / "installed" / "models"
    with pytest.raises(SystemExit):
        install.copy_models(source, target, install.model_records(toml))
    assert not target.exists()


def test_a_missing_file_stops_the_copy(pinned, tmp_path):
    toml, source = pinned
    (source / "small/model.bin").unlink()
    with pytest.raises(SystemExit):
        install.copy_models(source, tmp_path / "installed" / "models", install.model_records(toml))


@pytest.fixture
def built(pinned, tmp_path):
    exe = tmp_path / "build" / install.EXE_NAME
    exe.parent.mkdir()
    exe.write_bytes(b"new exe")
    worker = tmp_path / "build" / "worker"
    worker.mkdir()
    (worker / "python.exe").write_bytes(b"new python")
    root = tmp_path / "Programs" / "audio-next"
    (root / "worker").mkdir(parents=True)
    (root / install.EXE_NAME).write_bytes(b"old exe")
    (root / "worker" / "python.exe").write_bytes(b"old python")
    (root / "worker" / "stale.pyd").write_bytes(b"old")
    return pinned, exe, worker, root


def test_a_differing_model_leaves_the_installed_application_as_it_was(built):
    (toml, source), exe, worker, root = built
    (source / "big/model.bin").write_bytes(b"corrupt")
    with pytest.raises(SystemExit):
        install.stage(root, exe, worker, source, install.model_records(toml))
    assert (root / install.EXE_NAME).read_bytes() == b"old exe"
    assert (root / "worker" / "python.exe").read_bytes() == b"old python"


def test_the_staged_install_replaces_the_old_one_whole(built):
    (toml, source), exe, worker, root = built
    leftover = root.with_name(root.name + ".old")
    (leftover / "worker").mkdir(parents=True)
    staged = install.stage(root, exe, worker, source, install.model_records(toml))
    install.replace(root, staged)
    assert (root / install.EXE_NAME).read_bytes() == b"new exe"
    assert sorted(path.name for path in (root / "worker").iterdir()) == ["python.exe"]
    for relative, data in FILES.items():
        assert (root / "models" / relative).read_bytes() == data
    assert not staged.exists() and not leftover.exists()
