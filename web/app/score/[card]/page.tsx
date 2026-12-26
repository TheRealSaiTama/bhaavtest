import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readCard } from "@/lib/card";

type Props = { params: Promise<{ card: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = readCard((await params).card);
  return s ? { title: { absolute: `I heard ${s.right} of ${s.of}. Can you beat me?` }, description: "Some voices are people. Some are machines. What can you hear?" } : {};
}

export default async function Score({ params }: Props) {
  const s = readCard((await params).card);
  if (!s) notFound();
  return (
    <section className="page">
      <h1>Your friend heard {s.right} of {s.of}</h1>
      <p className="lead">Some of these voices are people and some are machines, all acting a feeling. See how many you can hear.</p>
      <Link className="next" href="/">Beat their score</Link>
    </section>
  );
}
