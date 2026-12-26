"use client";

import { useMemo } from "react";
import { current, KINDS, language, type Bot } from "@/lib/studio";
import { Lanes } from "./Trial";

/** A published bot's five lines, to play and compare but not to change. */
export function BotLines({ bot }: { bot: Bot }) {
  return <ol className="trials">{bot.lines.map((_, i) => <One key={i} bot={bot} i={i} />)}</ol>;
}
function One({ bot, i }: { bot: Bot; i: number }) {
  const line = bot.lines[i]!, kind = KINDS.find((k) => k.id === line.kind)!;
  const takes = useMemo(() => [`line-${i}`, `compare-${i}-flash`, `compare-${i}-v3`].flatMap((s) => current(bot, s) ?? []), [bot, i]);
  const missed = takes[0]?.check?.words === "right" ? [] : takes[0]?.check?.missed ?? [];
  if (!takes.length) return null;
  return (
    <li>
      <div className="trial-head"><h4>{kind.name}</h4><p>{kind.why}</p></div>
      <div className="trial-line"><p className="said" lang={language(bot.track)!.code}>{line.text.split(" ").map((w, n) => <span key={n}>{missed.includes(n) ? <mark>{w}</mark> : w} </span>)}</p>{line.en && <p>{line.en}</p>}</div>
      <Lanes takes={takes} />
    </li>
  );
}
