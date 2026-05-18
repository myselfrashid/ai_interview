import Link from "next/link";

export const Feedback = () => {
  return (
    <section className="interview-thank-you">
      <div className="interview-thank-you__content">
        <h1 className="interview-thank-you__title">Thank you</h1>
        <p className="interview-thank-you__text">
          Your interview session has ended. We appreciate your time and
          responses.
        </p>
        <Link href="/" className="home-cta interview-thank-you__link">
          Return home
        </Link>
      </div>
    </section>
  );
};
