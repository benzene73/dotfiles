# pi config

Authored [Pi](https://pi.dev) config — version-controlled here, symlinked into
`~/.pi/agent/` so Pi loads it globally (active in every project, regardless of cwd).

## Layout

- `agents/` — custom subagent defs (`scout`, `reviewer`, `planner`) + disable
  overrides for the shipped defaults (`Explore`, `Plan`).
- `extensions/` — Pi extensions (TypeScript). `write-guard.ts` blocks edits to
  generated/gitignored files; `grep-modes.ts` adds `grep_files`/`grep_count` search
  verbs (complete file set + per-file counts — the builtin grep caps at 100 matches
  and can silently miss files); `edit-args-sanitizer.ts` strips junk keys from
  `edit` tool calls at `message_end`, before Pi's strict validation would reject
  the whole edit; `decide.ts` is a command. `tsconfig.json` typechecks
  them against the *installed* Pi's types.
- `AGENTS.md` — global agent instructions.
- `settings.json` — provider / model / package config (no secrets).

Secrets (`auth.json`) and runtime state (`sessions/`) deliberately stay in
`~/.pi/agent/` and are never tracked here — see `.gitignore`.

## Fresh machine

```sh
git clone <remote> pi-config   # into wherever; e.g. ~/Documents/Vasanth/pi-lab/pi-config
cd pi-config && ./setup.sh      # recreates the ~/.pi/agent/ symlinks
```

## Typecheck extensions

```sh
npx -y -p typescript@5.9.3 tsc -p extensions/tsconfig.json
```

The `tsconfig.json` pins types to the global Pi install
(`/opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/dist`). If Pi
moves, update that one path (find it with `readlink -f "$(which pi)"`).
