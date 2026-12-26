import "server-only";
import { namesPrivateModel } from "./guard";
import { dialectOf } from "./dialects";
import { chat, translate } from "./sarvam";
import { brief, casting, clean, inScript, LIMITS, MEANING_SCHEMA, meaningBrief, readRole, roleSchema, rough, shorten, withMeaning, type Language, type Role, type Setup } from "./studio";

/** Sarvam 105B writes the character straight in their own tongue. English comes last, as subtitles. */
export async function write(l: Language, idea: string, more = ""): Promise<Setup & { scene: string }> {
  let role: Role | null = null, best = Infinity;
  for (let i = 0; i < 4 && (best > 0) && !(role && i > 2); i++) {
    const next = readRole(await chat(brief(l, dialectOf(more, l.id) ? more : idea), casting(l, idea, more), roleSchema(l)), l), n = next ? rough(next, l) : Infinity;
    if (next && n < best) [role, best] = [next, n];
  }
  if (!role) throw new Error("105B sent no usable character");
  const lines = JSON.stringify({ greeting: role.greeting, ...Object.fromEntries(role.lines.map((x) => [x.kind, x.text])) });
  const written = role;
  for (let i = 0; i < 2 && !role.greetingEn; i++) role = withMeaning(written, l.script ? await chat(meaningBrief(l, written), lines, MEANING_SCHEMA).catch(() => null) : JSON.parse(lines));
  if (namesPrivateModel(JSON.stringify(role))) throw new Error("105B named a model");
  // If a line still slipped into Latin letters after three tries, Mayura puts it back.
  if (!inScript(role.greeting, l) && role.greetingEn) role.greeting = clean(await translate(role.greetingEn, l, role.voice), LIMITS.line) || role.greeting;
  for (const x of role.lines) if (x.en && !inScript(x.text, l, x.kind === "codeswitch" ? 0.25 : undefined)) x.text = clean(await translate(x.en, l, role.voice), LIMITS.line) || x.text;
  const { who: _, ...setup } = role;
  return { ...setup, greeting: shorten(setup.greeting), lines: setup.lines.map((x) => ({ ...x, text: shorten(x.text) })) };
}
