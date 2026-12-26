import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page">
      <h1>That clip isn&apos;t here</h1>
      <p className="lead">It may have been replaced with a newer take. There are plenty more to listen to.</p>
      <Link className="next" href="/">Play a round</Link>
    </section>
  );
}
