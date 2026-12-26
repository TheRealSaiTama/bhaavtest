import "server-only";
import { namesPrivateModel } from "./guard";
import { chat, translate } from "./sarvam";
import { anyUntidy, brief, clean, draftSchema, inScript, LIMITS, ONE_BREATH, readDraft, readSetup, rough, SAID_SCHEMA, sayBrief, shorten, type Draft, type Language, type Setup } from "./studio";

/** Sarvam 105B creates the character in English, then says its lines in the bot's language. If it slips out of the script twice, Mayura takes over those lines. */
export async function write(l: Language, request: string): Promise<Setup> {
  let draft: Draft | null = null, setup: Setup | null = null;
  for (let i = 0; i < 4 && (!draft || (rough(draft) > ONE_BREATH && i < 3)); i++) {
    const next = readDraft(await chat(brief(l), request, draftSchema(l)), l);
    if (next && (!draft || rough(next) < rough(draft))) draft = next;
  }
  if (!draft) throw new Error("105B sent no usable character");
  const lines = JSON.stringify({ greeting: draft.greetingEn, ...Object.fromEntries(draft.lines.map((x) => [x.kind, x.en])) });
  for (let i = 0; i < 3 && (!setup || (anyUntidy(setup, l) && i < 2)); i++) setup = readSetup(draft, l.script ? await chat(sayBrief(l, draft), lines, SAID_SCHEMA) : null, l) ?? setup;
  if (!setup || namesPrivateModel(JSON.stringify(setup))) throw new Error("105B sent no usable lines");
  if (!inScript(setup.greeting, l)) setup.greeting = clean(await translate(setup.greetingEn, l, setup.voice), LIMITS.line);
  for (const x of setup.lines) if (!inScript(x.text, l, x.kind === "codeswitch" ? 0.25 : undefined)) x.text = clean(await translate(x.en, l, setup.voice), LIMITS.line);
  setup.greeting = shorten(setup.greeting);
  for (const x of setup.lines) x.text = shorten(x.text);
  return setup;
}
