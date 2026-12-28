import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { ComparisonSection, FaqSection } from '../components/EcosystemSections';
import {
  OpenBotHeroSection,
  OpenBotMachineSection,
  OpenBotFeaturesSection,
  OpenBotPricingSection,
  OpenBotPillarsSection,
  OpenBotDownloadSection,
} from '../components/openbot/LandingSections';

export default function HomePage() {
  return (
    <div className="page-root ob-page">
      <Navbar />

      <main>
        <OpenBotHeroSection />
        <OpenBotMachineSection />
        <OpenBotFeaturesSection />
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
