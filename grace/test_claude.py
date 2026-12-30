"""Checks which key is used. Made-up keys and no AI calls."""

import pytest

from claude import make_client


def test_uses_project_key_not_the_macs(tmp_path, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "fake-mac-key")
    env = tmp_path / ".env"
    env.write_text("ANTHROPIC_API_KEY= fake-project-key \n")
    assert make_client(env).api_key == "fake-project-key"


def test_stops_when_project_key_is_missing(tmp_path, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "fake-mac-key")
    with pytest.raises(SystemExit):
        make_client(tmp_path / ".env")


@pytest.mark.parametrize("saved", ['"fake-key"', "'fake-key'", ' "fake-key" ', "“fake-key”"])
def test_ignores_quotes_around_the_key(tmp_path, saved):
    env = tmp_path / ".env"
    env.write_text(f"ANTHROPIC_API_KEY={saved}\n")
    assert make_client(env).api_key == "fake-key"
