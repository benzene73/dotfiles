import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

type Mode = "quick" | "balanced" | "deep" | "brutal";
type Answers = Record<string, string>;

interface Field {
	key: string;
	label: string;
	placeholder?: string;
}

const USAGE = "Usage: /decide [--quick|--deep|--brutal] <decision text>";

const FIELD_SETS: Record<Mode, Field[]> = {
	quick: [
		{ key: "decision", label: "Context / framing" },
		{ key: "options", label: "Options", placeholder: "A vs B, or the real options" },
		{ key: "optimizationTarget", label: "What am I optimizing for?" },
		{ key: "fear", label: "What am I afraid of?" },
		{ key: "next24hAction", label: "Next 24h action" },
	],
	balanced: [
		{ key: "decision", label: "Context / framing" },
		{ key: "optionA", label: "Option A" },
		{ key: "optionB", label: "Option B" },
		{ key: "optimizationTarget", label: "What am I optimizing for?" },
		{ key: "fear", label: "What am I afraid of?" },
		{ key: "evidence", label: "What direct evidence do I already have?" },
		{ key: "reversibility", label: "How reversible is this?" },
		{ key: "experiment", label: "What small experiment would settle 70% of this?" },
	],
	deep: [
		{ key: "decision", label: "Context / framing" },
		{ key: "optionA", label: "Option A" },
		{ key: "optionB", label: "Option B" },
		{ key: "optimizationTarget", label: "What am I optimizing for?" },
		{ key: "deadline", label: "Deadline / urgency" },
		{ key: "advantage", label: "Existing skill or advantage" },
		{ key: "evidence", label: "Direct evidence" },
		{ key: "unknowns", label: "Unknowns" },
		{ key: "fear", label: "Fear / emotional driver" },
		{ key: "reversibility", label: "Reversibility" },
		{ key: "premortem", label: "Pre-mortem: how could this choice fail?" },
		{ key: "experiment", label: "Small experiment" },
		{ key: "killCriteria", label: "Kill criteria" },
		{ key: "revisitTrigger", label: "Revisit trigger" },
	],
	brutal: [],
};
FIELD_SETS.brutal = FIELD_SETS.balanced;

const DEFAULT_FORMAT = [
	"Recommendation",
	"Why",
	"Hidden assumption",
	"What could go wrong",
	"Reversible experiment",
	"Kill criteria",
	"Next 24h action",
	"Stop condition",
];

const BRUTAL_FORMAT = [
	"The obvious truth",
	"The cope",
	"The fear",
	"The selfish founder move",
	"The expensive mistake",
	"The experiment",
	"The decision",
	"Next 24h action",
	"Stop condition",
];

function parseArgs(rawArgs: string): { mode: Mode; decisionText: string; error?: string } {
	const args = rawArgs.trim();
	if (!args) return { mode: "balanced", decisionText: "" };

	const parts = args.split(/\s+/);
	const first = parts[0];
	if (first === "--quick") return { mode: "quick", decisionText: parts.slice(1).join(" ") };
	if (first === "--deep") return { mode: "deep", decisionText: parts.slice(1).join(" ") };
	if (first === "--brutal") return { mode: "brutal", decisionText: parts.slice(1).join(" ") };
	if (first.startsWith("--")) {
		return { mode: "balanced", decisionText: parts.slice(1).join(" "), error: `Unknown mode flag: ${first}` };
	}
	return { mode: "balanced", decisionText: args };
}

function parseDecisionText(decisionText: string): Answers {
	const text = decisionText.trim();
	if (!text) return {};

	const vsMatch = text.match(/^(.+?)\s+(?:vs\.?|versus)\s+(.+)$/i);
	if (!vsMatch) return { decision: text };

	const optionA = vsMatch[1].trim();
	let optionB = vsMatch[2].trim();
	let decision = `${optionA} vs ${optionB}`;

	const contextLabels: Record<string, string> = {
		backend: "backend stack choice",
		frontend: "frontend stack choice",
		database: "database choice",
		db: "database choice",
		stack: "stack choice",
		language: "language choice",
		framework: "framework choice",
		infra: "infrastructure choice",
		cloud: "cloud/platform choice",
		hosting: "hosting choice",
		auth: "authentication choice",
		payments: "payments choice",
		architecture: "architecture choice",
	};

	const words = optionB.split(/\s+/);
	const trailingContext = words.length > 1 ? words[words.length - 1].toLowerCase() : "";
	if (contextLabels[trailingContext]) {
		optionB = words.slice(0, -1).join(" ").trim();
		decision = contextLabels[trailingContext];
	}

	return {
		decision,
		optionA,
		optionB,
		options: optionA && optionB ? `${optionA} vs ${optionB}` : text,
	};
}

async function askField(ctx: ExtensionCommandContext, label: string, initial: string, placeholder: string): Promise<string | null> {
	if (initial.trim()) {
		const value = await ctx.ui.editor(label, initial);
		return value == null ? null : value.trim();
	}
	const value = await ctx.ui.input(label, placeholder);
	return value == null ? null : value.trim();
}

async function collectWithWizard(ctx: ExtensionCommandContext, mode: Mode, decisionText: string): Promise<Answers | null> {
	const answers: Answers = parseDecisionText(decisionText);
	const fields = FIELD_SETS[mode];

	ctx.ui.notify(`Decision wizard (${mode}). Prefilled fields are editable. Esc cancels.`, "info");

	for (const field of fields) {
		const initial = answers[field.key] || "";
		const value = await askField(ctx, field.label, initial, field.placeholder || "");
		if (value == null) return null;
		answers[field.key] = value;
	}

	return answers;
}

function section(label: string, value: string | undefined): string {
	return `${label}:\n${(value || "(not provided)").trim()}`;
}

function compilePrompt(mode: Mode, answers: Answers): string {
	const format = mode === "brutal" ? BRUTAL_FORMAT : DEFAULT_FORMAT;
	const lines = [
		"I want help making this decision. Be direct and practical.",
		"",
		`Mode: ${mode}`,
		"",
		section("Decision / framing", answers.decision),
	];

	if (answers.options) lines.push("", section("Options", answers.options));
	if (answers.optionA) lines.push("", section("Option A", answers.optionA));
	if (answers.optionB) lines.push("", section("Option B", answers.optionB));

	lines.push("", section("Optimization target", answers.optimizationTarget));
	if (answers.deadline) lines.push("", section("Deadline / urgency", answers.deadline));
	if (answers.advantage) lines.push("", section("Existing skill or advantage", answers.advantage));
	lines.push("", section("Fear", answers.fear));
	lines.push("", section("Evidence", answers.evidence));
	if (answers.unknowns) lines.push("", section("Unknowns", answers.unknowns));
	lines.push("", section("Reversibility", answers.reversibility));
	if (answers.premortem) lines.push("", section("Pre-mortem", answers.premortem));
	lines.push("", section("Experiment", answers.experiment));
	if (answers.killCriteria) lines.push("", section("Kill criteria", answers.killCriteria));
	if (answers.revisitTrigger) lines.push("", section("Revisit trigger", answers.revisitTrigger));
	if (answers.next24hAction) lines.push("", section("Next 24h action", answers.next24hAction));

	lines.push(
		"",
		"Do not use fake numeric scoring, weighted matrices, or pretend precision. Separate evidence from fear and force action.",
		"",
		"Please answer using this exact format:",
		...format.map((item) => `* ${item}`),
	);

	return lines.join("\n");
}

function answersFromArgs(_mode: Mode, decisionText: string): Answers {
	return parseDecisionText(decisionText);
}

function sendToAgent(pi: ExtensionAPI, ctx: ExtensionCommandContext, prompt: string) {
	if (ctx.isIdle()) {
		pi.sendUserMessage(prompt);
	} else {
		pi.sendUserMessage(prompt, { deliverAs: "followUp" });
		if (ctx.hasUI) ctx.ui.notify("Decision prompt queued as follow-up.", "info");
	}
}

export default function decideExtension(pi: ExtensionAPI) {
	pi.registerCommand("decide", {
		description: "De-loop a founder/engineering decision into a recommendation, experiment, kill criteria, next action, and stop condition",
		handler: async (rawArgs, ctx) => {
			const parsed = parseArgs(rawArgs);

			if (parsed.error) {
				if (ctx.hasUI) ctx.ui.notify(`${parsed.error}\n${USAGE}`, "warning");
				return;
			}

			if (!ctx.hasUI) {
				if (!parsed.decisionText.trim()) return;
				sendToAgent(pi, ctx, compilePrompt(parsed.mode, answersFromArgs(parsed.mode, parsed.decisionText)));
				return;
			}

			const answers = await collectWithWizard(ctx, parsed.mode, parsed.decisionText);
			if (!answers) {
				ctx.ui.notify("Decision cancelled.", "info");
				return;
			}

			if (!answers.decision?.trim()) {
				ctx.ui.notify(USAGE, "warning");
				return;
			}

			sendToAgent(pi, ctx, compilePrompt(parsed.mode, answers));
		},
	});
}
