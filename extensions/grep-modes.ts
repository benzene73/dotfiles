/**
 * grep-modes — add "which files" and "how many" search verbs alongside the
 * builtin grep, without touching it.
 *
 * Why: Pi's grep has one output shape — matching lines, capped at 100 MATCHES
 * (grep.ts kills rg at match #100). For "which files contain X" that's the wrong
 * unit and can be silently wrong: a symbol with >100 matches reports only the
 * files rg reached before the cap, so the agent sees a complete-LOOKING file list
 * that omits the rest — and then refactors the wrong set. It's also wasteful: you
 * pay full source lines to learn a set of filenames.
 *
 * Two small tools fix exactly that:
 *   - grep_files — files whose contents match (rg --files-with-matches). One entry
 *     per file, so the 100-match cap never bites: complete file set, cheap.
 *   - grep_count — per-file match counts (rg --count-matches). Answers "how many
 *     call sites" past 100.
 * Both also exclude VCS dirs (.git, …), which the builtin grep does not — rg
 * --hidden otherwise descends into .git and pollutes results.
 *
 * Scope / limits: these do NOT replace grep — keep using grep for the actual
 * matching lines. A separate, salient tool name beats an output_mode flag for a
 * weaker model: the choice is the verb it picks, not a parameter it must remember
 * to set. No pagination/offset — a complete file/count list is small by nature;
 * the only cap here is a generous output limit on the rendered list.
 *
 * Convention for extensions in this dir: docblock (what / why / scope+limits) →
 * config consts → pure helpers (exported, so they read as the spec) → registration
 * + I/O at the bottom. One concern per file. Fail open on uncertainty.
 */

import type { AgentToolResult, ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

// ─── config ──────────────────────────────────────────────────────────────────

const RG = "rg";

/** VCS metadata dirs: noise in code search, and rg --hidden would descend into them. */
const VCS_GLOBS: readonly string[] = [".git", ".svn", ".hg", ".bzr", ".jj", ".sl"].flatMap((d) => [
	"--glob",
	`!${d}`,
]);

const DEFAULT_FILE_LIMIT = 200;
const DEFAULT_COUNT_LIMIT = 200;

/** Parameters shared by both tools — mirrors the builtin grep's surface so it reads familiar. */
const COMMON_PARAMS = {
	pattern: Type.String({ description: "Search pattern (regex, or literal string with literal=true)" }),
	path: Type.Optional(Type.String({ description: "Directory or file to search (default: current directory)" })),
	glob: Type.Optional(Type.String({ description: "Filter files by glob, e.g. '*.ex' or '**/*.heex'" })),
	ignoreCase: Type.Optional(Type.Boolean({ description: "Case-insensitive search (default: false)" })),
	literal: Type.Optional(
		Type.Boolean({ description: "Treat pattern as a literal string instead of regex (default: false)" }),
	),
};

// ─── pure helpers ──────────────────────────────────────────────────────────────

type SearchParams = {
	pattern: string;
	path?: string;
	glob?: string;
	ignoreCase?: boolean;
	literal?: boolean;
};

/** Build the rg argv for a given output mode (e.g. ["--files-with-matches"]). */
export function searchArgs(p: SearchParams, mode: readonly string[]): string[] {
	const args = [...mode, "--color=never", "--hidden", ...VCS_GLOBS];
	if (p.ignoreCase) args.push("--ignore-case");
	if (p.literal) args.push("--fixed-strings");
	if (p.glob) args.push("--glob", p.glob);
	args.push("--", p.pattern, p.path ?? ".");
	return args;
}

/** Non-empty, trimmed output lines. */
export function outputLines(stdout: string): string[] {
	return stdout.split("\n").map((l) => l.trim()).filter(Boolean);
}

/** Parse one `path:count` row from `rg --count-matches`. Splits on the LAST colon (paths may contain colons). */
export function parseCountRow(line: string): { file: string; count: number } | null {
	const idx = line.lastIndexOf(":");
	if (idx < 0) return null;
	const count = Number(line.slice(idx + 1));
	if (!Number.isInteger(count)) return null;
	return { file: line.slice(0, idx), count };
}

function clampLimit(n: number | undefined, fallback: number): number {
	return Math.max(1, Math.floor(n ?? fallback));
}

/** All returns flow through here so every path is a consistent AgentToolResult<unknown>. */
function result(text: string, details: unknown = null): AgentToolResult<unknown> {
	return { content: [{ type: "text", text }], details };
}

// ─── registration ──────────────────────────────────────────────────────────────

export default function (pi: ExtensionAPI) {
	// rg exit codes: 0 = matches, 1 = no matches, 2 = real error.
	const isRgError = (code: number, stderr: string) =>
		code === 2 ? `ripgrep error: ${stderr.trim() || "unknown error"}` : null;

	pi.registerTool({
		name: "grep_files",
		label: "grep files",
		description:
			"List the files whose contents match a pattern (ripgrep --files-with-matches). " +
			"Returns one path per file, so it gives the COMPLETE set of matching files — unlike grep, " +
			"which caps at 100 matches and can miss files for common patterns. Use this for 'where is X used'.",
		promptSnippet: "List files containing a pattern (complete file set; use for 'where is X used')",
		promptGuidelines: [
			"Use grep_files (not grep) when you need which files contain a pattern — e.g. every call site of a function — rather than the matching lines. grep caps at 100 matches and can silently omit files; grep_files returns the complete set.",
		],
		parameters: Type.Object({
			...COMMON_PARAMS,
			limit: Type.Optional(Type.Number({ description: `Max file paths to return (default ${DEFAULT_FILE_LIMIT})` })),
		}),
		async execute(_toolCallId, params, signal) {
			const { stdout, stderr, code } = await pi.exec(RG, searchArgs(params, ["--files-with-matches"]), { signal });
			const err = isRgError(code, stderr);
			if (err) return result(err);

			const files = outputLines(stdout);
			if (files.length === 0) return result("No files contain that pattern.");

			const limit = clampLimit(params.limit, DEFAULT_FILE_LIMIT);
			const shown = files.slice(0, limit);
			const note = files.length > limit ? `, showing first ${limit} (raise limit for more)` : "";
			return result(`${files.length} file(s) match${note}:\n${shown.join("\n")}`, { numFiles: files.length });
		},
	});

	pi.registerTool({
		name: "grep_count",
		label: "grep count",
		description:
			"Count matches per file (ripgrep --count-matches), sorted by count. Reports the repo-wide total " +
			"and per-file breakdown — answers 'how many times is X used' beyond grep's 100-match cap.",
		promptSnippet: "Count matches per file (use for 'how many call sites')",
		promptGuidelines: [
			"Use grep_count when you need how many times a pattern occurs (total and per file). grep stops counting at 100 matches; grep_count does not.",
		],
		parameters: Type.Object({
			...COMMON_PARAMS,
			limit: Type.Optional(
				Type.Number({ description: `Max files to list, highest count first (default ${DEFAULT_COUNT_LIMIT})` }),
			),
		}),
		async execute(_toolCallId, params, signal) {
			const { stdout, stderr, code } = await pi.exec(RG, searchArgs(params, ["--count-matches"]), { signal });
			const err = isRgError(code, stderr);
			if (err) return result(err);

			const rows = outputLines(stdout)
				.map(parseCountRow)
				.filter((r): r is { file: string; count: number } => r !== null)
				.sort((a, b) => b.count - a.count);
			if (rows.length === 0) return result("No matches.");

			const total = rows.reduce((sum, r) => sum + r.count, 0);
			const limit = clampLimit(params.limit, DEFAULT_COUNT_LIMIT);
			const shown = rows.slice(0, limit);
			const note = rows.length > limit ? `, top ${limit} by count` : "";
			const body = shown.map((r) => `${r.count}\t${r.file}`).join("\n");
			return result(`${total} match(es) across ${rows.length} file(s)${note}:\n${body}`, {
				totalMatches: total,
				numFiles: rows.length,
			});
		},
	});
}
