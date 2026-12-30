#!/bin/zsh
# Double-click to start the site. Close this window to stop it.
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
(sleep 4; open http://localhost:8792) &
uv run --project ../grace python server.py
