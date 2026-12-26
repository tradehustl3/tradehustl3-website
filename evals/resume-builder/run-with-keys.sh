#!/usr/bin/env bash
# Asks for both API keys, checks them for free, then offers the paid comparison.
# Keys are hidden while pasted, may contain line breaks, are never saved to a file
# or shell history, and are gone when this script ends.
set -u
cd "$(dirname "$0")/../.." || exit 1
models="anthropic:claude-sonnet-5-6,anthropic:claude-opus-5-6,openai:gpt-6.2-sol"
budget=10

saved_tty=$(stty -g) || { echo "Run this in a terminal window."; exit 1; }
trap 'stty "$saved_tty"' EXIT
trap 'exit 130' INT TERM

ask() { # name, required start, start that means the wrong key
  local line rest
  while true; do
    stty -echo
    while read -r -t 0.2 rest; do :; done
    printf '\nPaste your %s key, then press Enter TWICE (nothing will show): ' "$1"
    key=
    while true; do
      IFS= read -r line || { echo; echo "No key entered."; exit 1; }
      # Some apps turn the dashes in a copied key into longer ones.
      line=$(printf %s "$line" | sed 's/‐/-/g; s/‑/-/g; s/‒/-/g; s/–/-/g; s/—/-/g; s/−/-/g' | tr -cd 'A-Za-z0-9_-')
      [ -n "$line" ] || break
      key+=$line
    done
    stty "$saved_tty"
    echo
    # Every Claude API key starts the same way, so a clipped start can be put back.
    if [ "$1" = Claude ] && [[ $key == *ant-api* ]]; then key="sk-ant-api${key#*ant-api}"; fi
    if [[ $key == *npmrun* || $key == *evals* || $key == *benchmark* || $key == *printf* ]]; then echo "That is a terminal command, not a key. Copy the $1 key from its website, then paste."
    elif [ "$1" = Claude ] && [[ $key == sk-* && $key != sk-ant-* ]]; then echo "That is an OpenAI key. Copy the Claude key instead."
    elif [[ $key == *ant-admin* ]]; then echo "That is a Claude ADMIN key. Create a normal API key on the API keys page instead."
    elif [[ $key == *ant-oat* || $key == *ant-sid* ]]; then echo "That is a Claude login token, not an API key. Create a key on the API keys page instead."
    elif [ -n "$3" ] && [[ $key == "$3"* ]]; then echo "That is the other key. Copy the $1 key and try again."
    elif [[ $key != "$2"* ]]; then echo "Not a $1 key: it should start with $2 (got ${#key} characters starting with \"${key:0:3}\"). Copy it again."
    elif [ "${#key}" -lt 40 ]; then echo "Only ${#key} characters, so part of the key is missing. Copy it again."
    else echo "Looks right: ${#key} characters."; return; fi
  done
}

ask Claude sk-ant- ""; ANTHROPIC_API_KEY=$key
ask OpenAI sk- sk-ant; OPENAI_API_KEY=$key
unset key
export ANTHROPIC_API_KEY OPENAI_API_KEY

echo; echo "Checking both keys. This is free."
result=$(npm run -s eval:resume -- --check --models "$models" 2>&1)
echo "$result"
if [ "$(grep -c 'key works and the model is available' <<<"$result")" -ne 3 ]; then
  echo; echo "Not ready yet. Nothing was charged."; exit 1
fi

echo; read -r -p "All three work. Start the PAID comparison, up to \$$budget? Type yes: " answer
[ "$answer" = yes ] || { echo "Stopped. Nothing was charged."; exit 0; }
npm run -s eval:resume -- --budget "$budget" --models "$models"
