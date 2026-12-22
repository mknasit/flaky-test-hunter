#!/bin/sh
set -eu

project_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$project_dir"
local_node="$project_dir/.tools/node/node_modules/.bin"
if [ -x "$local_node/node" ]; then
  PATH="$local_node:$PATH"
  export PATH
fi

mode=${1:-check}
case "$mode" in
  model)
    exec .tools/ollama/llama-server \
      --host 127.0.0.1 --port 9931 --alias qwen3-1.7b \
      --model .tools/models/qwen3.gguf --ctx-size 16384 --parallel 1 --device none --n-gpu-layers 0 --fit off \
      --reasoning off --cors-origins localhost --jinja
    ;;
  tirion)
    shift
    # Tirion's secure storage needs to open every directory above its session folder.
    # macOS can block that check for the protected Documents folder.
    if [ -z "${TIRION_HOME:-}" ]; then
      session_path="$project_dir/.tools/tirion-session-path"
      if [ -r "$session_path" ]; then
        IFS= read -r TIRION_HOME < "$session_path" || TIRION_HOME=""
      fi
      case "${TIRION_HOME:-}" in
        /private/tmp/nightshift-tirion.??????)
          if [ ! -d "$TIRION_HOME" ] || [ ! -O "$TIRION_HOME" ] || [ -L "$TIRION_HOME" ]; then
            TIRION_HOME=""
          fi
          ;;
        *) TIRION_HOME="" ;;
      esac
      if [ -z "$TIRION_HOME" ]; then
        TIRION_HOME=$(mktemp -d /private/tmp/nightshift-tirion.XXXXXX)
        mkdir -m 700 "$TIRION_HOME/config"
        cp "$project_dir/.tools/tirion-home/config/user-settings.toml" "$TIRION_HOME/config/"
        printf '%s\n' "$TIRION_HOME" > "$session_path"
      fi
    fi
    export TIRION_HOME
    export TIRION_OFFLINE=1
    export GIT_CEILING_DIRECTORIES="$(dirname "$project_dir")"
    exec .tools/tirion-bin/tirion "$@"
    ;;
  *)
    exec node --env-file-if-exists=.env nightshift.mjs "$@"
    ;;
esac
