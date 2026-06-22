/**
 * write-guard — block edits to generated / build-output files, and checkpoint
 * bulk file mutations that bypass the edit tool.
 *
 * Why: an agent doing a bulk find-and-replace via a `python3 - <<PY ... rglob()`
 * heredoc walked `priv/` and rewrote build artifacts (`*.js.map`). A raw
 * filesystem walk ignores `.gitignore`, and because the write went through `bash`
 * rather than the `edit`/`write` tools, no tool-level guard ever saw it.
 *
 * Scope: the hazard is *generated* files whose edits vanish on the next build,
 * not gitignored files in general. We deliberately do NOT guard on
 * `git check-ignore`: many ignored paths (`.env`, `*.local`) are hand-maintained
 * and edited on purpose, so an ignore-based guard taxes the common case to defend
 * one that doesn't apply. The build-output set below is the precise signal.
 *
 * Two layers, mirroring how a stricter harness defends this:
 *   1. edit/write — reliable. The path is a typed field; we check it against the
 *      build-output set and confirm/block.
 *   2. bash — best-effort. We can't parse arbitrary shell, so we only checkpoint a
 *      small set of bulk-mutation shapes (interpreter heredocs, `sed -i`, etc.).
 *      The hard guarantee lives in layer 1; this is a coarse net.
 *
 * Convention notes for future extensions in this dir:
 *   - One concern per file. Lead with this docblock: what / why / scope+limits.
 *   - Config as named consts up top. Logic as small pure functions (exported, so
 *     they read as the spec and can be exercised in isolation). Side effects and
 *     I/O (pi.exec, ctx.ui) stay in the hook at the bottom.
 *   - Fail open on uncertainty; never block silently. In non-interactive mode,
 *     block with a reason rather than guessing.
 */

import { type ExtensionAPI, isToolCallEventType } from "@earendil-works/pi-coding-agent";

// ─── config ──────────────────────────────────────────────────────────────────

/**
 * Directories whose contents are generated or vendored — never hand-edited.
 * Each entry is a path-segment sequence matched against any contiguous run in the
 * target path, so both `priv/static/x` and `/abs/repo/priv/static/x` match.
 */
const GUARDED_DIRS: readonly (readonly string[])[] = [
	["priv", "static"],
	["_build"],
	["deps"],
	["node_modules"],
	[".git"],
];

/** Generated-file suffixes that should never be edited directly. */
const GUARDED_SUFFIXES: readonly string[] = [".map"];

/**
 * Bash command shapes that write files outside the edit tool, in bulk. Kept
 * deliberately small — every false positive trains the user to reflex-approve.
 */
const BULK_WRITE_PATTERNS: readonly { label: string; re: RegExp }[] = [
	{ label: "interpreter heredoc", re: /\b(?:python3?|node|deno|bun|ruby|perl)\b[^\n]*<<-?/ },
	{ label: "in-place sed", re: /\bsed\b[^|;&]*\s-i\b/ },
	{ label: "in-place perl", re: /\bperl\b[^|;&]*\s-i\b/ },
	{ label: "find -exec/-delete", re: /\bfind\b[^|;&]*\s-(?:exec|delete)\b/ },
	{ label: "tee", re: /\btee\b/ },
];

// ─── pure helpers ──────────────────────────────────────────────────────────────

/** Normalize to forward slashes and drop a leading `./`. */
export function normalizePath(path: string): string {
	return path.replace(/\\/g, "/").replace(/^\.\//, "");
}

/** True if `path` is under a guarded dir or carries a guarded suffix. */
export function isBuildOutputPath(path: string): boolean {
	const normalized = normalizePath(path);
	if (GUARDED_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) return true;

	const segments = normalized.split("/").filter(Boolean);
	return GUARDED_DIRS.some((dir) =>
		segments.some((_, i) => dir.every((seg, j) => segments[i + j] === seg)),
	);
}

/** First matching bulk-write shape in a bash command, or null. */
export function matchBulkWrite(command: string): string | null {
	return BULK_WRITE_PATTERNS.find(({ re }) => re.test(command))?.label ?? null;
}

// ─── hook ─────────────────────────────────────────────────────────────────────

export default function (pi: ExtensionAPI) {
	pi.on("tool_call", async (event, ctx) => {
		// edit/write: reliable path-based guard. Narrow with the official guard —
		// `event.toolName === "edit"` does NOT narrow `input`, because
		// CustomToolCallEvent.toolName is `string` and overlaps every literal.
		if (isToolCallEventType("edit", event) || isToolCallEventType("write", event)) {
			const path = event.input.path;
			if (!isBuildOutputPath(path)) return undefined;

			if (!ctx.hasUI) {
				return {
					block: true,
					reason: `Refusing to edit generated / build-output file: ${path} (no UI to confirm)`,
				};
			}
			const ok = await ctx.ui.confirm(
				"Edit a generated / build-output file?",
				`${path} is a generated / build-output file. Edits here are lost on the next build. Edit anyway?`,
			);
			return ok ? undefined : { block: true, reason: "Blocked by user" };
		}

		// bash: best-effort checkpoint on bulk file mutations.
		if (isToolCallEventType("bash", event)) {
			const shape = matchBulkWrite(event.input.command);
			if (!shape) return undefined;

			if (!ctx.hasUI) return undefined; // don't block headless bash on a heuristic
			const ok = await ctx.ui.confirm(
				"Bulk file write outside the edit tool",
				`This looks like a ${shape}. It writes files directly and can bypass .gitignore (hitting generated files). Prefer the edit tool for edits. Proceed?`,
			);
			return ok ? undefined : { block: true, reason: "Blocked by user" };
		}

		return undefined;
	});
}
