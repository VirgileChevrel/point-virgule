#!/bin/sh
cd "$(dirname "$0")" || exit 1
while :; do
  [ -e node_modules/.a-jour ] || { npm install && touch node_modules/.a-jour; } || exit 1
  node appli/serveur.mjs; [ $? -eq 42 ] || break
done
