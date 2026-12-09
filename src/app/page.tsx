import { getSettings, SETTING_KEYS } from "@/lib/settings";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import Header from "@/components/site/Header";
import Hero from "@/components/site/Hero";
import WeeklyOffersTop from "@/components/site/WeeklyOffersTop";
import ServicesSection from "@/components/site/ServicesSection";
import OpeningOffer from "@/components/site/OpeningOffer";
import GallerySection from "@/components/site/GallerySection";
import ReviewsSection from "@/components/site/ReviewsSection";
import LocationSection from "@/components/site/LocationSection";
import Footer from "@/components/site/Footer";
import WhatsAppFloatButton from "@/components/site/WhatsAppFloatButton";
import FacebookFloatButton from "@/components/site/FacebookFloatButton";
import TikTokFloatButton from "@/components/site/TikTokFloatButton";
import ChristmasOffers from "@/components/ChristmasOffers";

// Always fetch fresh data from the database — without this, Next.js would
// bake the homepage (services, offers, gallery, reviews) into a static
// snapshot at deploy time, so anything added later from the admin
// dashboard wouldn't show up until the next deploy.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getSettings();
  const whatsappHref = buildWhatsAppLink(
    settings[SETTING_KEYS.WHATSAPP_SHOP_LINK_NUMBER],
    "مرحبًا، أريد الاستفسار عن الخدمات في Zina Nails"
  );

  return (
    <>
      <Header siteName={settings[SETTING_KEYS.SITE_NAME]} />
      <main>
      <ChristmasOffers />

        <WeeklyOffersTop />
        <Hero
          siteName={settings[SETTING_KEYS.SITE_NAME]}
          tagline={settings[SETTING_KEYS.SITE_TAGLINE]}
          whatsappHref={whatsappHref}
        />
        <OpeningOffer />
        <ServicesSection />
        <GallerySection />
        <ReviewsSection />
        <LocationSection
          address={settings[SETTING_KEYS.MAP_ADDRESS]}
          mapUrl={settings[SETTING_KEYS.MAP_URL]}
          lat={settings[SETTING_KEYS.MAP_LAT]}
          lng={settings[SETTING_KEYS.MAP_LNG]}
        />
      </main>
      <Footer
        siteName={settings[SETTING_KEYS.SITE_NAME]}
        whatsappHref={whatsappHref}
        instagramUrl={settings[SETTING_KEYS.INSTAGRAM_URL] || undefined}
        facebookUrl={settings[SETTING_KEYS.FACEBOOK_URL] || undefined}
        tiktokUrl={settings[SETTING_KEYS.TIKTOK_URL] || undefined}
      />
      <div className="hidden md:block">
      <WhatsAppFloatButton href={whatsappHref} />
      {settings[SETTING_KEYS.FACEBOOK_URL] && (
        <FacebookFloatButton href={settings[SETTING_KEYS.FACEBOOK_URL]} />
      )}
      {settings[SETTING_KEYS.TIKTOK_URL] && (
        <TikTokFloatButton href={settings[SETTING_KEYS.TIKTOK_URL]} />
      )}
      </div>
    </>
  );
}
