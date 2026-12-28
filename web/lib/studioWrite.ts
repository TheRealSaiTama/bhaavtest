import "server-only";
import { namesPrivateModel } from "./guard";
import { dialectOf } from "./dialects";
import { chat, translate } from "./sarvam";
import { readLook } from "./look";
import type { Tell } from "./studioServer";
import { brief, casting, clean, inScript, LIMITS, MEANING_SCHEMA, meaningBrief, readRole, readTelling, RETELL_SCHEMA, retellBrief, roleSchema, rough, shorten, STORIES, withMeaning, woman, type Feeling, type Language, type Role, type Setup } from "./studio";

/** Sarvam 105B writes the character straight in their own tongue. English comes last, as subtitles. */
export async function write(l: Language, idea: string, more = "", tell: Tell = () => {}): Promise<Setup & { scene: string }> {
  let role: Role | null = null, best = Infinity;
  for (let i = 0; i < 4 && (best > 0) && !(role && i > 2); i++) {
    tell({ step: "write", draft: i });
    const next = readRole(await chat(brief(l, dialectOf(more, l.id) ? more : idea), casting(l, idea, more), roleSchema(l), undefined, (f) => { if (STORIES.some((s) => s.id === f)) tell({ step: "story", id: f }); }), l), n = next ? rough(next, l) : Infinity;
    if (next && n < best) [role, best] = [next, n];
  }
  if (!role) throw new Error("105B sent no usable character");
  role = { ...role, greeting: shorten(role.greeting), lines: role.lines.map((x) => ({ ...x, text: shorten(x.text, LIMITS.story) })) };
  tell({ step: "subtitles" });
  const lines = JSON.stringify({ greeting: role.greeting, ...Object.fromEntries(role.lines.map((x) => [x.kind, x.text])) });
  const written = role;
  for (let i = 0; i < 2 && !role.greetingEn; i++) role = withMeaning(written, l.script ? await chat(meaningBrief(l, written), lines, MEANING_SCHEMA).catch(() => null) : JSON.parse(lines));
  if (namesPrivateModel(JSON.stringify(role))) throw new Error("105B named a model");
  // If a line still slipped into Latin letters after three tries, Mayura puts it back.
  if (!inScript(role.greeting, l) && role.greetingEn) role.greeting = clean(await translate(role.greetingEn, l, role.voice), LIMITS.line) || role.greeting;
  for (const x of role.lines) if (x.en && !inScript(x.text, l)) x.text = clean(await translate(x.en, l, role.voice), LIMITS.story) || x.text;
  const { who: _, ...setup } = role;
  return { ...setup, look: setup.look ?? readLook(null, setup.name, woman(setup.voice)), greeting: shorten(setup.greeting), lines: setup.lines.map((x) => ({ ...x, text: shorten(x.text, LIMITS.story) })) };
}

/** A new telling of one story. Whatever comes back is checked like anything else we'd say out loud. */
export async function retell(l: Language, bot: { idea: string; prompt: string }, k: Feeling, told: string[]): Promise<{ text: string; en: string }> {
  for (let i = 0; i < 3; i++) {
    const t = readTelling(await chat(retellBrief(l, bot, k, told), `Tell me one nobody has heard. The character: ${bot.idea}`, RETELL_SCHEMA), l, i === 2);
    if (t && (t.en || i === 2) && !told.includes(t.en) && !namesPrivateModel(`${t.text} ${t.en}`)) return t;
  }
  throw new Error("105B sent no usable story");
}
