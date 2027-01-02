import dynamic from 'next/dynamic';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { OpenBotHeroSection } from '../components/openbot/LandingSections';

const OpenBotHowItWorksSection = dynamic(
  () => import('../components/openbot/HowItWorksWebGL').then((m) => m.OpenBotHowItWorksSection)
);
const OpenBotMachineSection = dynamic(
  () => import('../components/openbot/LandingSections').then((m) => m.OpenBotMachineSection)
);
const OpenBotFeaturesSection = dynamic(
  () => import('../components/openbot/LandingSections').then((m) => m.OpenBotFeaturesSection)
);
const LocalAiSecuritySection = dynamic(
  () => import('../components/openbot/LocalAiSecuritySection').then((m) => m.LocalAiSecuritySection)
);
const OpenBotDotMatrixSection = dynamic(
  () => import('../components/openbot/DotMatrixShowcase').then((m) => m.OpenBotDotMatrixSection)
);
const OpenBotPricingSection = dynamic(
  () => import('../components/openbot/LandingSections').then((m) => m.OpenBotPricingSection)
);
const OpenBotPillarsSection = dynamic(
  () => import('../components/openbot/LandingSections').then((m) => m.OpenBotPillarsSection)
);
const ComparisonSection = dynamic(
  () => import('../components/EcosystemSections').then((m) => m.ComparisonSection)
);
const FaqSection = dynamic(
  () => import('../components/EcosystemSections').then((m) => m.FaqSection)
);
const OpenBotDownloadSection = dynamic(
  () => import('../components/openbot/LandingSections').then((m) => m.OpenBotDownloadSection)
);

const SOFTWARE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Dicta',
  applicationCategory: 'ProductivityApplication',
  operatingSystem: 'Linux, Windows, macOS',
  softwareVersion: '1.5.0',
  license: 'https://opensource.org/licenses/MIT',
  url: 'https://dicta-orpin.vercel.app',
  downloadUrl: 'https://github.com/sraveshnandan/dicta/releases/latest',
  description:
    'Lightweight cross-platform voice dictation & AI cleanup for Linux, Windows, and macOS powered by Groq Whisper and local whisper.cpp.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

export default function HomePage() {
  return (
    <div className="page-root ob-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_JSON_LD) }}
      />
      <Navbar />

      <main>
        <OpenBotHeroSection />
        <OpenBotHowItWorksSection />
        <OpenBotMachineSection />
        <OpenBotFeaturesSection />
        <LocalAiSecuritySection />
        <OpenBotDotMatrixSection />
        <OpenBotPricingSection />
        <OpenBotPillarsSection />
        <ComparisonSection />
        <FaqSection />
        <OpenBotDownloadSection />
      </main>

      <Footer />
    </div>
  );
}
