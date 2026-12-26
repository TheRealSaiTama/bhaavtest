import type { Metadata } from "next";
import { Recorder } from "@/components/Recorder";
import script from "@/data/script.json";
import { mayRecord } from "@/lib/access";

export const metadata: Metadata = { title: "Record", robots: { index: false } };

export default async function Record({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const { key } = await searchParams;
  if (!mayRecord(key)) {
    return (
      <section className="page">
        <h1>This page needs an invite</h1>
        <p className="lead">Open the full recording link you were sent. If it still doesn&apos;t work, ask the person who sent it for a new one.</p>
      </section>
    );
  }
  return <Recorder lines={script.map(({ id, text, delivery }) => ({ id, text, delivery }))} accessKey={key!} />;
}
