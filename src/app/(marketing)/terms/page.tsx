import LegalPage, { H2, Mail, UL } from '@/components/LegalPage';
import { OPERATOR, SITE_URL } from '@/content/legal-meta';

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      intro={
        'Sesh helps skateboarders find spots and see who is skating live. It is run by ' +
        OPERATOR +
        ' in Lagos, Nigeria ("we", "us"), at ' +
        SITE_URL +
        '. The web version is currently a free test release.'
      }
    >
      <H2>1. Acceptance</H2>
      <p>
        By ticking the acceptance box, creating an account or using Sesh, you agree to these Terms.
        If you do not agree, do not use Sesh. Our Privacy Policy explains how we handle your
        personal data.
      </p>

      <H2>2. License to use the app</H2>
      <p>
        We give you a personal, limited, non-exclusive, non-transferable and revocable license to
        use Sesh for non-commercial purposes. Because this is a test release, features may break,
        change or disappear, and test data may be reset or lost. Feedback you send us may be used to
        improve Sesh without payment to you.
      </p>

      <H2>3. Eligibility</H2>
      <p>
        You must be at least 18 to use this test release. You must give accurate information, keep
        your login secure and use only your own account. You may not use Sesh if we have previously
        removed you.
      </p>

      <H2>4. Subscriptions, pricing and billing</H2>
      <p>
        The test release is free. We do not collect payment or sell subscriptions, and anything
        earned during testing has no cash value. Before any paid feature starts, we will show the
        price in naira, the billing period, and the renewal, cancellation and refund terms, and ask
        you to agree. Nothing here removes any refund or other right you have under law. Your own
        mobile data charges are your responsibility.
      </p>

      <H2>5. Your content and recordings</H2>
      <p>
        You keep ownership of the spots, descriptions, photos, videos, profile details and other
        content you submit. You give us a worldwide, royalty-free, non-exclusive license to host,
        store, copy, resize, display and share that content to run, improve and promote Sesh. We
        will ask first before using your photo or video in paid advertising. The license ends when
        you delete the content, except for backup copies kept for a limited period and copies others
        lawfully shared.
      </p>
      <p>
        You confirm that you have the rights to what you upload. We may review, approve, reject,
        edit for format or remove submissions. Approval of a spot does not mean it is safe, legal or
        open to the public.
      </p>

      <H2>6. Recording other people</H2>
      <p>
        Get permission before you film or photograph an identifiable person and upload it to Sesh.
        Do not upload recordings of anyone under 18 without their parent or guardian&apos;s
        permission. Never record people in private places, such as toilets or changing areas, or
        record anyone to mock, harass or expose them. Follow the rules of the property you are on.
        If you appear in content and want it removed, email <Mail /> with a link and we will review
        it promptly.
      </p>

      <H2>7. Third-party services</H2>
      <p>
        Sesh relies on services run by others, including hosting, database, sign-in, map and storage
        providers. Some process data outside Nigeria, as our Privacy Policy explains. Their own
        terms may apply, and we do not control their availability or content. Links and group chats
        outside Sesh are not part of our service.
      </p>

      <H2>8. Acceptable use</H2>
      <p>You must not:</p>
      <UL>
        <li>break the law, trespass or encourage others to do so;</li>
        <li>submit fake, dangerous or private-residence spots, or start fake live sessions;</li>
        <li>use location or session information to stalk, follow, threaten or rob anyone;</li>
        <li>harass, bully, impersonate or discriminate against others;</li>
        <li>upload sexual, violent, hateful or infringing content;</li>
        <li>cheat in challenges or fake session hours;</li>
        <li>
          scrape, hack, overload, reverse engineer or spread malware through Sesh, except where law
          allows it.
        </li>
      </UL>

      <H2>9. Our intellectual property</H2>
      <p>
        The Sesh name, logo, design, software and other material we create belong to us or our
        licensors. You may not copy, sell or build a competing product from them without written
        permission. These Terms do not give you ownership of any of it. If you believe content on
        Sesh infringes your rights, email <Mail /> with details and proof of ownership.
      </p>

      <H2>10. Disclaimers</H2>
      <p>
        <strong>Skateboarding is risky and can cause serious injury or death.</strong> You skate at
        your own judgment. Check every spot yourself, wear suitable protection and respect traffic,
        property owners and local rules.
      </p>
      <p>
        We do not inspect spots or verify users. Spot details, heatmaps, live sessions and locations
        may be wrong or out of date. Be careful when meeting people you met through Sesh. To the
        extent the law allows, the test release is provided &quot;as is&quot; and &quot;as
        available&quot;, without promises that it will be uninterrupted, accurate, secure or
        error-free.
      </p>

      <H2>11. Limitation of liability</H2>
      <p>
        To the extent the law allows, we are not liable for indirect or consequential loss, lost
        profits, lost data, or the conduct of other users, property owners or third parties. Our
        total liability for claims about Sesh is limited to the greater of what you paid us in the
        past 12 months or ₦10,000.
      </p>
      <p>
        Nothing in these Terms excludes or limits liability for death or personal injury caused by
        our negligence, fraud, gross negligence, your data protection rights, or any liability or
        consumer right that cannot legally be excluded.
      </p>

      <H2>12. Indemnification</H2>
      <p>
        To the extent the law allows, you will compensate us for reasonable losses and legal costs
        from third-party claims caused by your content, your unlawful conduct or your serious breach
        of these Terms. This does not cover losses caused by our own fault. We will tell you
        promptly about any such claim.
      </p>

      <H2>13. Termination</H2>
      <p>
        You may stop using Sesh or ask us to delete your account at any time. We may suspend or
        remove accounts or content for breaking these Terms, creating safety or legal risk, or when
        the test ends. Where practical, we will tell you why and let you respond. Sections that by
        their nature should continue, including 5, 9 to 12 and 15 to 16, survive termination.
      </p>

      <H2>14. App store terms</H2>
      <p>
        Sesh is currently offered on the web, not through an app store. If you later get it from the
        Apple App Store or Google Play, that store&apos;s terms also apply. These Terms are between
        you and us, not the store, and we are responsible for the app and its support.
      </p>

      <H2>15. Governing law</H2>
      <p>
        The laws of the Federal Republic of Nigeria govern these Terms. If you live elsewhere, you
        keep any mandatory protections of your local law.
      </p>

      <H2>16. Dispute resolution and arbitration</H2>
      <UL>
        <li>
          Email <Mail /> describing the problem. Both sides will try in good faith to settle it
          within 30 days.
        </li>
        <li>If that fails, either side may propose mediation in Lagos.</li>
        <li>
          Any dispute still unresolved may, if both sides agree in writing after it arises, go to
          arbitration by one arbitrator seated in Lagos under the Arbitration and Mediation Act
          2023, in English.
        </li>
        <li>Otherwise, the courts of competent jurisdiction in Lagos State will decide it.</li>
      </UL>
      <p>
        This section does not stop you from complaining to the Federal Competition and Consumer
        Protection Commission or the Nigeria Data Protection Commission, or from using any court or
        remedy the law guarantees you. Either side may ask a court for urgent relief.
      </p>

      <H2>17. Regional notices</H2>
      <UL>
        <li>
          <strong>Nigeria, including all states:</strong> your rights under the Federal Competition
          and Consumer Protection Act 2018, the Nigeria Data Protection Act 2023 and applicable
          state law remain in force.
        </li>
        <li>
          <strong>Outside Nigeria:</strong> this test is intended for users in Nigeria. If you use
          it from another country, you are responsible for following local law, and mandatory local
          rights still apply.
        </li>
      </UL>

      <H2>18. Changes and contact</H2>
      <p>
        We may update these Terms as Sesh develops. We will post the new date and give notice in the
        app or by email of important changes, and ask you to accept again where required. If you
        disagree, stop using Sesh. If a court finds one part unenforceable, the rest remains. These
        Terms and the Privacy Policy are the whole agreement about the test release.
      </p>
      <p>
        {OPERATOR}, <Mail />, Lagos, Nigeria.
      </p>
    </LegalPage>
  );
}
