import json

import pytest

from scripts import strata_dev as strata


@pytest.fixture
def launch(tmp_path, monkeypatch):
    """A Strata-format launch (q4-lite engine) as `strata launch` writes it for Qwen4 Compact at 16k/int8."""
    monkeypatch.setattr(strata, 'ACTIVE_VARIANT', 'standard')
    monkeypatch.setattr(strata, 'development_policy', lambda: {'process_duty': .1, 'run_tag': 'r1', 'launch_profiles': {'qwen4': {'context': '16k', 'kv': 'int8', 'mtp': 'off'}}})
    model = tmp_path / 'Qwen4-35B-A3B-Compact.strata'
    source = tmp_path / 'user-state/Strata/launch/compact-16k.json'
    source.parent.mkdir(parents=True)
    profile = tmp_path / 'profiles/launch-compact-16k.json'
    profile.parent.mkdir()

    def write(args=None, overrides=None, **config):
        args = args if args is not None else ['--model', str(model), '--ple-gguf', str(tmp_path / 'PLE-Q4.gguf'),
                                              '--max-ctx', '16384', '--kv', 'int8']
        source.write_text(json.dumps(dict({'args': args, 'drafting': 'off', 'port': strata.PORT}, **config)))
        profile.write_text(json.dumps({'source_config': str(source),
                                       'overrides': {'host': '127.0.0.1', 'port': strata.PORT}
                                       if overrides is None else overrides}))
    return model, write


def test_strata_format_launch_for_these_files_is_reused(tmp_path, launch):
    model, write = launch
    write()
    assert strata.prepared_profile(tmp_path, model, 'qwen4') == 'launch-compact-16k'


@pytest.mark.parametrize('change', [
    {'args': ['--model', 'OTHER', '--max-ctx', '16384', '--kv', 'int8']},
    {'args': ['--model', 'MODEL', '--max-ctx', '8192', '--kv', 'int8']},
    {'args': ['--model', 'MODEL', '--max-ctx', '16384', '--kv', 'fp16']},
    {'args': ['--model', 'MODEL', '--max-ctx', '16384']},
    {'args': ['--model', 'MODEL', '--kv', 'int8']},
    {'overrides': {'host': '0.0.0.0', 'port': strata.PORT}},
    {'overrides': {'host': '127.0.0.1', 'port': 9999}},
    {'overrides': {'host': '127.0.0.1', 'port': strata.PORT, 'parallel': 2}},
    {'drafting': 'on'},
])
def test_a_strata_format_launch_that_differs_is_not_reused(tmp_path, launch, change):
    model, write = launch
    if 'args' in change:
        change = dict(change, args=[str(model) if arg == 'MODEL' else arg for arg in change['args']])
    write(**change)
    assert strata.prepared_profile(tmp_path, model, 'qwen4') is None


def test_native_launches_are_still_checked_as_before(tmp_path, monkeypatch):
    monkeypatch.setattr(strata, 'ACTIVE_VARIANT', 'standard')
    monkeypatch.setattr(strata, 'development_policy', lambda: {'process_duty': .1, 'run_tag': 'r1'})
    source = tmp_path / 'user-state/Strata/launch/iq1_m-8k.json'
    source.parent.mkdir(parents=True)
    model = tmp_path / 'model.gguf'
    source.write_text(json.dumps({'args': ['--native', str(model), '--max-context', '8192'],
                                  'mtp': False, 'host': '127.0.0.1', 'port': strata.PORT, 'parallel': 1}))
    profile = tmp_path / 'profiles/launch-iq1_m-8k.json'
    profile.parent.mkdir()
    profile.write_text(json.dumps({'source_config': str(source), 'overrides': {}}))
    assert strata.prepared_profile(tmp_path, model, 'coder') == 'launch-iq1_m-8k'
