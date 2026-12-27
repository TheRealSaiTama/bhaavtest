import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Kinetic } from "@/components/Kinetic";
import { Proofs } from "@/components/Proof";
import { clips, heard } from "@/lib/bank";
import { GHEE, GHEE_KEPT, GHEE_SAID, GUESTS, MAYURA, MAYURA_HEARD, MINUS, MINUS_COUNT, MINUS_OK, RUPEES, RUPEES_OK } from "@/lib/report";
import { ENOUGH, results } from "@/lib/results";
import { store } from "@/lib/store";

export const metadata: Metadata = { title: "Field report", description: "What we found while building on Sarvam, with the sound of each one." };

const REPO = "https://github.com/TheRealSaiTama/bhaavtest/blob/main";
const LIST = [["minus", "A hyphen becomes “minus”"], ["felt", "Right words, open feeling"], ["rupees", "₹ switches to English"], ["voices", "Languages with no voice of their own"], ["mayura", "“Outside” becomes “inside”"], ["ghee", "Every answer has ghee in it"], ["prism", "Five questions, one call"]] as const;

function Finding({ id, title, product, children, aside }: { id: string; title: string; product: string; children: React.ReactNode; aside: { fix: React.ReactNode; ask: React.ReactNode; rate: string } }) {
  return (
    <section id={id} className="finding">
      <header><p className="finding-where">{product}</p><Kinetic>{title}</Kinetic><p className="finding-rate">{aside.rate}</p></header>
      <div className="finding-body">{children}
        <dl className="finding-end"><div><dt>What we did about it</dt><dd>{aside.fix}</dd></div><div><dt>What would help</dt><dd>{aside.ask}</dd></div></dl></div>
    </section>
  );
}

export default async function Report() {
  await connection(); // the human count is live. Every clip is a file, and nothing here calls Sarvam
  const rows = await store?.rows().catch(() => null) ?? [], r = results(clips, heard, rows), n = r.feeling.of;
  const bad = MINUS_COUNT.reduce((s, x) => s + x.bad, 0), of = MINUS_COUNT.reduce((s, x) => s + x.of, 0);
  const hyphens = clips.filter((c) => c.model === "latest" && c.words.includes("अभी-अभी")), right = hyphens.filter((c) => heard[c.audio.replace(/^a\/|\.mp3$/g, "")]?.same).length;

  return (
    <article className="page report">
      <header className="report-top">
        <Kinetic as="h1">What broke, and how it sounds</Kinetic>
        <p className="lead">For Sarvam&apos;s voice team. We built BhaavTest on your stack from 25 to 27 December 2026 and kept notes. These are the things we&apos;d want to know if we were you. Press play to hear them.</p>
        <nav aria-label="Findings"><ul>{LIST.map(([id, name]) => <li key={id}><a href={`#${id}`}>{name}</a></li>)}</ul></nav>
      </header>

      <Finding id="minus" product="Bulbul v3" title="It reads the hyphen in अभी-अभी as “minus”" aside={{
        rate: `${bad} of ${of} takes`,
        fix: <>A space in place of the hyphen fixed it. Flash and the latest model don&apos;t need that: the latest got {right} of {hyphens.length} hyphens right.</>,
        ask: "Treat a hyphen between two copies of a word as a repeat in every sentence, not only some. Hindi does this all day long." }}>
        <p>A mother asks for quiet because the baby has just fallen asleep. Bulbul v3 tells her the baby fell asleep now, minus now.</p>
        <Proofs of={MINUS} />
        <p>It depends on the sentence, not on luck. The same words failed every time we sent them, and two other sentences never failed.</p>
        <table className="langs counts"><thead><tr><th scope="col">Sent to v3</th><th scope="col">Said &ldquo;minus&rdquo;</th></tr></thead><tbody>{MINUS_COUNT.map((x) => <tr key={x.text} data-bad={x.bad ? true : undefined}><th scope="row" lang="hi">{x.text}</th><td>{x.bad} of {x.of}</td></tr>)}</tbody></table>
        <h3>These came out right</h3>
        <Proofs of={MINUS_OK} good />
      </Finding>

      <Finding id="felt" product="Sarvam's latest TTS model, checked by Saaras" title="The words pass. The feeling is another question" aside={{
        rate: `Words ${r.words.right} of ${r.words.of}. Feelings ${n ? `${r.feeling.right} of ${n}` : "not judged yet"}`,
        fix: <>We stopped using a transcript as a quality score. Feelings are only ever scored by people, on the <Link href="/results">results page</Link>.</>,
        ask: "A listening set for emotion, by language, next to the word error rate. We'd use it the day it came out." }}>
        <p>Saaras got every word in all {r.words.of} clips of our listening test. That test can&apos;t tell a whisper from a shout. {n === 0 ? "Nobody has answered the blind test yet, so there is no number for the feeling." : `People have given ${n} blind ${n === 1 ? "answer" : "answers"} so far and named the feeling in ${r.feeling.right}.`}{n > 0 && n < ENOUGH ? ` That's early. We print a percentage at ${ENOUGH}, and this line updates as people answer.` : ""}</p>
        <p>Here is the same line twice. To a transcript, these two clips are the same clip.</p>
        <Proofs of={[{ key: "21b938458b9e", model: "Said plainly", lang: "hi", sent: "कितनी बार कहा है, मेरी चीज़ों को हाथ मत लगाओ!", note: "Every word right" }, { key: "1a3a8ec8f7ad", model: "Told to sound angry", lang: "hi", sent: "कितनी बार कहा है, मेरी चीज़ों को हाथ मत लगाओ!", note: "Every word right" }]} good />
        <div className="row"><Link className="next" href="/">Take the blind test</Link></div>
      </Finding>

      <Finding id="rupees" product="All three TTS models" title="₹ turns into English in the middle of a Marathi sentence" aside={{
        rate: "9 of 9 takes in Marathi, Tamil and Bengali. 0 of 3 in Hindi",
        fix: "We write the amount in words when a line has to sound local.",
        ask: "Read ₹ as रुपये in Marathi, ரூபாய் in Tamil and টাকা in Bengali, the way Hindi already does." }}>
        <p>The number is read in Marathi. Then the sign after it comes out as the English word &ldquo;rupees&rdquo;. Tamil and Bengali do the same, on all three models. Our own word check passed these clips too, because &ldquo;rupees&rdquo; is a fair reading of ₹. It took ears to notice.</p>
        <Proofs of={RUPEES} />
        <h3>These came out right</h3>
        <Proofs of={RUPEES_OK} good />
      </Finding>

      <Finding id="voices" product="Sarvam's latest TTS model" title="Some languages borrow a Hindi voice" aside={{
        rate: "2 languages with no voice, 2 with no woman's voice, 1 refused",
        fix: "We label every borrowed voice on the site, so nobody takes a Hindi speaker for a Malayali.",
        ask: "Native Malayalam and Odia voices, a woman's voice in Punjabi and Tamil, and Assamese, which Flash and v3 already take." }}>
        <p>This goes by the voice list we were given. A Hindi voice can read these scripts, and Saaras got every word of the Malayalam and Odia lines. Whether it sounds like home is for a native speaker to say.</p>
        <Proofs of={GUESTS} good />
        <p>Assamese doesn&apos;t get that far. The latest model answers <code>as-IN is not supported</code> and points to Flash and v3. We checked again on 27 December.</p>
      </Finding>

      <Finding id="mayura" product="Mayura, formal mode" title="From Hindi, “outside” becomes “inside”, three times over" aside={{
        rate: "From Hindi: “outside” lost in 9 of 9, repeated three times in 5",
        fix: "We always translate from English. The nine lines on this site came from “They're here, standing outside.”",
        ask: <>Look at <span lang="hi">वो आ गए हैं, बाहर खड़े हैं।</span> as a source sentence. It&apos;s short, plain and wrong in every language we tried.</> }}>
        <p>The Hindi line says they&apos;ve come and they&apos;re standing outside. Mayura sent them indoors in all nine languages, and in five of them it said so three times.</p>
        <Proofs of={MAYURA_HEARD} good />
        <div className="scroll"><table className="langs drift"><thead><tr><th scope="col">Language</th><th scope="col">Translated from Hindi</th><th scope="col">Back into English</th><th scope="col">When we start from English instead</th></tr></thead>
          <tbody>{MAYURA.map((m) => <tr key={m.lang}><th scope="row">{m.name}</th><td lang={m.lang}>{m.text}</td><td data-bad>{m.back}</td><td>{m.english}</td></tr>)}</tbody></table></div>
        <p>The last column is Mayura reading its own good translations back into English. Two of those drift as well: in Punjabi someone is &ldquo;staring me in the eye&rdquo;, and in Gujarati he&apos;s &ldquo;just hanging out&rdquo;. The Punjabi and Gujarati lines themselves still say outside. So a back-translation is a poor test of a good line.</p>
      </Finding>

      <Finding id="ghee" product="Sarvam 105B" title="Give it a list of dialect words and it uses all of them" aside={{
        rate: `${GHEE.any} of ${GHEE.of} answers with the list, 0 of ${GHEE.of} without`,
        fix: <>The word list is gone from every one-line prompt. Grammar and forms of address stay (<a href={`${REPO}/web/lib/dialects.ts`}>dialects.ts</a>).</>,
        ask: "Some way to say “use this if it fits”. Today an optional word reads like an instruction." }}>
        <p>Our Haryanvi notes had a short list of favourite words in them: ghee, a stick, a cot, a buffalo. We meant it as seasoning. 105B treated it as a shopping list, and our gym coach turned into a cartoon of Haryana.</p>
        <ul className="ghee-said">{GHEE_SAID.map((g) => <li key={g.asked}><p>{g.asked}</p><p className="said" lang="hi">{g.said}</p><p>&ldquo;{g.en}&rdquo;</p></li>)}</ul>
        <table className="langs counts"><thead><tr><th scope="col">Word</th><th scope="col">With the list</th><th scope="col">Without it</th></tr></thead><tbody>{GHEE.words.map((w) => <tr key={w.word}><th scope="row"><span lang="hi">{w.word}</span><small>{w.en}</small></th><td><span className="bar-of" style={{ "--n": w.with / GHEE.of } as React.CSSProperties} />{w.with} of {GHEE.of}</td><td>{w.without} of {GHEE.of}</td></tr>)}</tbody></table>
        <p>Same model, same ten situations, two answers each. The only change was the list.</p>
        <Proofs of={GHEE_KEPT} good />
      </Finding>

      <Finding id="prism" product="Sarvam Prism" title="Ask it five things at once" aside={{
        rate: "Slowed us down on 26 December. Not on 27 December",
        fix: <>All five safety questions go in one request (<a href={`${REPO}/web/lib/sarvam.ts`}>sarvam.ts</a>), so one check of a visitor&apos;s idea is one call.</>,
        ask: "Put the rate limit in the docs, next to the fact that one call takes many questions. That second part is the best thing about Prism." }}>
        <p>Before anyone&apos;s idea is spoken, Prism answers five questions about it: sexual content, hate asked two ways, scams and real people. On 26 December, sending those one by one ran into the rate limit.</p>
        <p>We tried to break it again for this report and couldn&apos;t. A hundred single questions at once all came back, and so did 20 batches of five. The limit may have moved, so take this one as a note and not a bug. There&apos;s no clip for it because Prism only answers in numbers.</p>
      </Finding>

      <section className="report-end">
        <Kinetic>How we checked</Kinetic>
        <p>Saaras v4 wrote down every clip in verbatim mode. When its spelling differed from ours, Prism decided whether the words did. The repeat tests for the hyphen, Mayura, Assamese, the word list and Prism ran on 27 December. The counts are small, and we print them so you can judge that yourself.</p>
        <p>We don&apos;t speak all these languages. A native speaker should look at every line that isn&apos;t Hindi.</p>
        <div className="row"><a className="plain-button" href={`${REPO}/web/lib/report.ts`}>All the evidence as data</a><Link className="plain-button" href="/lab">Crash lab</Link></div>
      </section>
    </article>
  );
}
