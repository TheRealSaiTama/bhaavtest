import type { Metadata } from "next";
import { Bench } from "@/components/Bench";
import { Kinetic } from "@/components/Kinetic";
import { bank } from "@/lib/bank";

export const metadata: Metadata = { title: "Crash lab", description: "One voice, plain and directed, at the same loudness." };

export default function Lab() {
  return (
    <section className="page">
      <Kinetic as="h1">Crash lab</Kinetic>
      <p className="lead">Is it acting, or just louder? Every version here plays at one loudness. Start one, then switch while it plays.</p>
      <Bench lines={bank.bench()} />
    </section>
  );
}
