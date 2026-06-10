/**
 * edit-args-sanitizer — strip unknown keys from `edit` tool calls before Pi's
 * strict schema validation rejects the whole call.
 *
 * Why: a model emitted a scratch key (`newText_FIXME: ""`) inside an edits[]
 * item. Pi's edit schema is `additionalProperties: false` at both levels and
 * validation runs *before* the `tool_call` extension hook (agent-loop
 * prepareToolCall), so a single junk key throws away the entire edit — often a
 * very large one — and the model regenerates it from scratch. On the
 * pi-anthropic-oauth path this is likelier still: the package opts into
 * fine-grained tool streaming (tool-input JSON has no validity guarantee) and
 * its schema conversion drops the top-level `additionalProperties: false`.
 *
 * How: `message_end` is the one extension hook that runs before validation —
 * its `{ message }` replacement is applied in place by the harness and the
 * agent loop reads tool calls from that same object. We rewrite `edit` tool
 * calls to keep only schema keys.
 *
 * Scope/limits: only the `edit` tool; only *drops* keys, never invents or
 * renames them — an item genuinely missing oldText/newText still fails
 * validation with the real error. Fails open: anything unexpected in shape is
 * left untouched.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// ─── config ──────────────────────────────────────────────────────────────────

/** Keys the edit schema accepts at the top level. oldText/newText are the
 * legacy single-edit form, folded into edits[] by the tool's own
 * prepareArguments — keep them so that path keeps working. */
const TOP_LEVEL_KEYS: ReadonlySet<string> = new Set(["path", "edits", "oldText", "newText"]);

/** Keys the edits[] item schema accepts. */
const EDIT_ITEM_KEYS: ReadonlySet<string> = new Set(["oldText", "newText"]);

// ─── pure helpers ─────────────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickKeys(
	record: Record<string, unknown>,
	allowed: ReadonlySet<string>,
	dropped: string[],
): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(record)) {
		if (allowed.has(key)) out[key] = value;
		else dropped.push(key);
	}
	return out;
}

/**
 * Drop keys the edit schema would reject. Returns the original object when
 * nothing was dropped, so callers can use identity to detect a change.
 */
export function sanitizeEditArguments(args: unknown): {
	args: unknown;
	dropped: string[];
} {
	if (!isRecord(args)) return { args, dropped: [] };

	const dropped: string[] = [];
	const next = pickKeys(args, TOP_LEVEL_KEYS, dropped);

	// edits may arrive as a JSON string (some models do this; the tool's own
	// prepareArguments parses it later). Parse only to inspect items; replace
	// the string only when an item actually had junk keys.
	let edits = next.edits;
	let editsWasString = false;
	if (typeof edits === "string") {
		try {
			const parsed = JSON.parse(edits);
			if (Array.isArray(parsed)) {
				edits = parsed;
				editsWasString = true;
			}
		} catch {
			// fail open — leave the string for the tool/validator to report
		}
	}

	if (Array.isArray(edits)) {
		const droppedInItems: string[] = [];
		const items = edits.map((item) =>
			isRecord(item) ? pickKeys(item, EDIT_ITEM_KEYS, droppedInItems) : item,
		);
		if (droppedInItems.length > 0) {
			dropped.push(...droppedInItems);
			next.edits = items;
		} else if (editsWasString) {
			// nothing junk inside the stringified form — leave it untouched
		}
	}

	if (dropped.length === 0) return { args, dropped };
	return { args: next, dropped };
}

// ─── hook ─────────────────────────────────────────────────────────────────────

export default function (pi: ExtensionAPI) {
	pi.on("message_end", (event) => {
		const message = event.message;
		if (message.role !== "assistant" || !Array.isArray(message.content)) return undefined;

		let changed = false;
		const content = message.content.map((block) => {
			if (block.type !== "toolCall" || block.name !== "edit") return block;
			const { args, dropped } = sanitizeEditArguments(block.arguments);
			if (dropped.length === 0) return block;
			changed = true;
			return { ...block, arguments: args as Record<string, any> };
		});

		if (!changed) return undefined;
		return { message: { ...message, content } };
	});
}
