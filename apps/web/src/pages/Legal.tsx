import { ReactNode } from "react";
import { Link } from "react-router-dom";

export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 md:px-6 md:py-16">
      <p className="text-xs uppercase tracking-[0.16em] text-text-muted">Voice Versa</p>
      <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-text md:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-text-muted">Last updated 24 August 2026. This is a product foundation draft, not legal advice.</p>
      <div className="prose-legal mt-8 space-y-4 text-sm leading-6 text-text">{children}</div>
      <p className="mt-10 text-sm text-text-muted">
        <Link to="/" className="text-brand-600 hover:underline">
          Back to home
        </Link>
      </p>
    </article>
  );
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms of Service">
      <p>These Terms govern access to Voice Versa, including web, mobile, APIs, and live-call captions.</p>
      <h2 className="pt-2 text-base font-semibold text-text">Accounts</h2>
      <p>You must provide accurate information, keep credentials secret, and are responsible for activity on your account. Demo accounts are for evaluation only and may be reset.</p>
      <h2 className="pt-2 text-base font-semibold text-text">Content and licenses</h2>
      <p>
        You retain rights in media you upload. You grant Voice Versa a limited license to process that media to provide localization, storage, and delivery. You represent you have rights to the audio/video and any depicted people.
      </p>
      <h2 className="pt-2 text-base font-semibold text-text">Acceptable use</h2>
      <p>Do not upload illegal content, CSAM, or material intended to harass. Do not attempt to reverse-engineer models or overload the service. We may suspend accounts that violate this policy.</p>
      <h2 className="pt-2 text-base font-semibold text-text">Plans and minutes</h2>
      <p>Free, Creator, and Team plans include monthly processing minutes. Unused minutes do not roll over. Output on the Free plan may include a watermark.</p>
      <h2 className="pt-2 text-base font-semibold text-text">Liability</h2>
      <p>The service is provided as-is. Machine transcription, translation, and dubbing can be wrong. Review output before publishing. We are not liable for indirect damages to the extent permitted by law.</p>
    </LegalLayout>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>We process account data (email, name, locale, plan) and media you upload (video, transcripts, translations, dubbed audio) to run the product.</p>
      <h2 className="pt-2 text-base font-semibold text-text">Legal bases (GDPR)</h2>
      <p>Contract (providing the service), legitimate interests (security, abuse prevention), and consent (non-essential cookies, optional marketing).</p>
      <h2 className="pt-2 text-base font-semibold text-text">Retention</h2>
      <p>Jobs and media are retained for 30 days by default unless your plan says otherwise. You can export or delete your account at any time from Settings.</p>
      <h2 className="pt-2 text-base font-semibold text-text">Training</h2>
      <p>We do not train models on your content when “Do not train on my content” is enabled (the default).</p>
      <h2 className="pt-2 text-base font-semibold text-text">Subprocessors</h2>
      <p>Infrastructure may include PostgreSQL, Redis, object storage, and licensed speech/translation APIs you configure (DeepL, Google Cloud Translation, ElevenLabs, OpenAI). A current list is available on request.</p>
      <h2 className="pt-2 text-base font-semibold text-text">Your rights</h2>
      <p>EEA/UK/California users can access, correct, export, and delete personal data, and object to certain processing. Contact privacy@voiceversa.app.</p>
      <h2 className="pt-2 text-base font-semibold text-text">International transfers</h2>
      <p>If you choose an EU workspace region, media is stored in the EU. Otherwise storage may be in the region nearest the deployment.</p>
    </LegalLayout>
  );
}

export function DpaPage() {
  return (
    <LegalLayout title="Data Processing Addendum">
      <p>This DPA applies when Voice Versa processes personal data on behalf of a business customer.</p>
      <p>Roles: you are the controller; Voice Versa is the processor for uploaded media and generated transcripts/dubbing. We will only process instructions documented in the product (jobs, retention, deletion).</p>
      <p>Security measures include encryption in transit, access-controlled storage, signed download links, and production isolation of demo accounts.</p>
      <p>We will notify you without undue delay after becoming aware of a personal-data breach affecting your workspace.</p>
    </LegalLayout>
  );
}

export function AcceptableUsePage() {
  return (
    <LegalLayout title="Acceptable Use">
      <p>Prohibited: child sexual abuse material, non-consensual intimate imagery, terrorist content, malware, scraping other users, or using localization to impersonate someone for fraud.</p>
      <p>Report abuse to abuse@voiceversa.app. We may preserve data as required by law.</p>
    </LegalLayout>
  );
}

export function CookiesPage() {
  return (
    <LegalLayout title="Cookie notice">
      <p>Essential cookies store your session, theme, language, and cookie choice. We do not use advertising cookies in this version of the product.</p>
    </LegalLayout>
  );
}
