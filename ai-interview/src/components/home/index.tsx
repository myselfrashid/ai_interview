"use client";

import { useRouter } from "next/navigation";
import DotField from "@/components/dot-field/DotField";

const Home = () => {
    const router = useRouter();

    const handleCreateInterview = () => {
        router.push(`/create-interview/`);
    };

    return (
        <section className="home-page">
            <div className="home-dot-layer">
                <DotField
                    dotRadius={3}
                    dotSpacing={18}
                    bulgeStrength={67}
                    glowRadius={160}
                    sparkle={false}
                    waveAmplitude={0}
                    gradientFrom="rgba(5, 85, 200, 0.65)"
                    gradientTo="rgba(5, 85, 200, 0.45)"
                    glowColor="#7eb3f2"
                />
            </div>

            <div className="home-content">

                <div className="home-badge">
                    <span className="home-badge-regular">Welcome to</span>
                    <span className="home-badge-bold">Minos</span>
                </div>

                <div className="home-hero-block">
                    <h1 className="home-headline">
                        Your AI Interview for Screening Solution!
                    </h1>
                    <p className="home-subcopy">
                        Evaluate candidates faster with intelligent interviews, automated
                        assessments, and insightful feedback designed for smarter hiring
                        decisions.
                    </p>
                </div>

                <button
                    type="button"
                    className="home-cta"
                    onClick={handleCreateInterview}
                >
                    Create AI Interview
                </button>
            </div>
        </section>
    );
};

export default Home;
