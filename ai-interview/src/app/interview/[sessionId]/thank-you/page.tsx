import Link from "next/link";

export default async function ThankYouPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  return (
    <section className="interview-thank-you">
      <h1 className="interview-thank-you__title">Thank you</h1>
      <p className="interview-thank-you__text">
        Your interview session has ended. We appreciate your time and responses.
      </p>
      <p className="interview-thank-you__session">Session: {sessionId}</p>
      <Link href="/" className="home-cta interview-thank-you__link">
        Return home
      </Link>
    </section>
  );
}
