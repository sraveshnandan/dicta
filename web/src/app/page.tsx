import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import PixelGlowGrid from '../components/PixelGlowGrid';
import ThemeControls from '../components/ThemeControls';
import GitHubStarButton from '../components/GitHubStarButton';
import HeroAppStage from '../components/stages/HeroAppStage';
import { BentoSection } from '../components/stages/BentoStages';
import { SetupStepsSection } from '../components/stages/SetupStepsStage';
import {
  LogoStrip,
  IntegrationsSection,
  StatsImpactSection,
  ComparisonSection,
  ProductScreenshotsSection,
  TestimonialsSection,
  FaqSection,
  BottomCtaSection,
} from '../components/EcosystemSections';

export default function HomePage() {
  return (
    <div className="page-root">
      <Navbar />

      <main>
        {/* Hero with Interactive Pixel Glow Grid + Stageshow App Window */}
        <section className="hero-section">
          <div className="hero-backdrop">
            <PixelGlowGrid variant="hero" />
          </div>

          <div className="container hero-inner">
            <Link href="/changelog" className="hero-pill">
              <span className="hero-pill-badge">v1.4.0</span>
              <span>MCP Server &amp; CLI, 16kHz PCM Capture &amp; Dynamic Snippets</span>
            </Link>

            <h1 className="hero-title">
              Voice moves faster
              <br />
              than typing, everywhere
              <br />
              you write
            </h1>

            <p className="hero-subtitle">
              Dicta brings instant Groq Whisper transcription, local offline fallback, AI cleanup, and Prompt Architect into one lightweight Apple Glass desktop bar so you speak naturally and paste polished text at your cursor.
            </p>

            <div className="hero-cta-row">
              <a
                href="https://github.com/sraveshnandan/dicta/releases"
                target="_blank"
                rel="noreferrer"
                className="btn-hero-primary"
              >
                Download for free <ArrowRight size={15} />
              </a>
              <GitHubStarButton variant="hero" />
            </div>

            <HeroAppStage />
          </div>
        </section>

        <LogoStrip />
        <BentoSection />
        <SetupStepsSection />
        <IntegrationsSection />
        <StatsImpactSection />
        <ComparisonSection />
        <ProductScreenshotsSection />
        <TestimonialsSection />
        <FaqSection />
        <BottomCtaSection />
      </main>

      <Footer />
      <ThemeControls />
    </div>
  );
}
