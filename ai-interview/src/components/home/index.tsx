"use client";

import { useRouter } from "next/navigation";
import { GlassButton } from "@/components/ui/apple-tahoe-liquid-glass-button";
import { ShaderAnimation } from "@/components/ui/shader-lines";

const Home = () => {
  const router = useRouter();

  const handleCreateInterview = () => {
    router.push("/create-interview/");
  };

  return (
    <section className="home-page">
      <div className="home-bg-layer" aria-hidden>
        <ShaderAnimation />
      </div>

      <div className="home-content">
        <div className="home-hero-block">
          <h1 className="home-headline-prefix">Welcome to Minos</h1>
          <h2 className="home-headline">
            Find Your Next Great Hire <br /> Before Competitors Do
          </h2>
        </div>

        <GlassButton
          type="button"
          size="lg"
          className="home-cta-glass shadow-[0_18px_54px_-22px_var(--shader-accent-warm)]"
          accentColor="var(--grey-color-shade-8)"
          glassColor="color-mix(in srgb, var(--grey-color-shade-8) 24%, transparent)"
          lensClassName="bg-[color-mix(in_srgb,var(--grey-color-shade-8)_30%,transparent)]"
          contentClassName="text-var(--grey-color-shade-8) drop-shadow-[0_0_12px_transparent]"
          onClick={handleCreateInterview}
        >
          Create Interview
        </GlassButton>
      </div>
    </section>
  );
};

export default Home;
