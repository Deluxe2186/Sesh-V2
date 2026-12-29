import LegalPage, { H2, Mail, UL } from '@/components/LegalPage';
import { OPERATOR, SITE_URL } from '@/content/legal-meta';

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        'Sesh collects personal data from you when you use it. This explains what we collect during the free web test, which third-party services handle it, how we use AI, and how to have your data deleted. Sesh is run by ' +
        OPERATOR +
        ' in Lagos, Nigeria ("we", "us"), and this policy covers the website at ' +
        SITE_URL +
        '.'
      }
    >
      <H2>What we collect and why</H2>
      <UL>
        <li>
          <strong>Email address and password</strong> — to create your account and let you log back
          in. The password is scrambled by our login provider and we never see it.
        </li>
        <li>
          <strong>Name and username</strong> — to show who you are to other skaters.
        </li>
        <li>
          <strong>Date of birth</strong> — to check you are 18 or over at sign-up. It is checked in
          your browser and never sent to us or stored.
        </li>
        <li>
          <strong>Stance, level and preferred obstacles</strong> — to fill in your skater profile.
          You choose these and can change or clear them.
        </li>
        <li>
          <strong>Spots you submit</strong> — name, area, description, obstacles and map pin, so
          other skaters can find the spot. You can mark the pin as approximate.
        </li>
        <li>
          <strong>Photos and videos you upload</strong> — to check a spot is real, and to show it on
          the spot page.
        </li>
        <li>
          <strong>Sessions you start or join</strong> — which spot and when, so the app can show
          live counts and the heatmap.
        </li>
        <li>
          <strong>Security reports you add</strong> — to warn other skaters about a spot.
        </li>
        <li>
          <strong>Your settings</strong> — ghost mode, auto-join, spot reminders, low-data mode, theme and whether
          you appear by name.
        </li>
      </UL>
      <p>
        We do not use advertising or tracking services. The heatmap and activity charts are worked
        out from the sessions above, not from any outside tracker, and we do not sell your data.
      </p>

      <H2>Cookies and browser storage</H2>
      <p>
        Sesh saves a few things in your browser, some as cookies and some in the browser&apos;s own
        storage. We do not use any of it for ads or to track you. This is what is there:
      </p>
      <UL>
        <li>
          Login cookies from Supabase, which keep you signed in. They can last up to 400 days, and
          logging out removes them.
        </li>
        <li>Your settings, like theme, low-data mode and ghost mode.</li>
        <li>
          Any spot you started adding but have not finished, along with its photos and videos.
        </li>
        <li>
          Recent spots and pages you have opened, so Sesh can still load when your signal is bad or
          gone.
        </li>
        <li>The spot you are in a session at, so this device can tell when you have left.</li>
        <li>
          Small notes, like which messages you have closed, whether you accepted the terms, and
          whether an under-18 date was entered at sign-up.
        </li>
        <li>What you picked in the cookie banner, so we do not keep asking.</li>
      </UL>
      <p>
        All of this stays on whichever button you pick in the banner, because Sesh needs it to work
        properly. If we add something optional later, it will be off until you say yes, and we will
        ask you again. To change your mind, use the &quot;Cookie settings&quot; link at the bottom of
        this page.
      </p>
      <p>
        You can also clear Sesh&apos;s data from your browser settings. You will be logged out, and
        any unfinished drafts on that device will be gone.
      </p>

      <H2>Planned sessions and reminder emails</H2>
      <p>
        When you plan a session, we save the spot, the time and any note you add. If you answer
        someone else&apos;s plan, we save whether you are going. Anyone logged in can see upcoming
        plans, their notes and how many people are going. Your name only shows if you choose to show
        it.
      </p>
      <p>
        If you planned a session or said you are in, we email you about two hours before and again
        when it starts. The emails name the spot and say how many skaters are going, but never who.
        They are on by default. You can turn them off in Settings or with the link at the bottom of
        any reminder.
      </p>
      <p>
        We keep past plans and answers, and a record of which reminders we sent you, until your
        account or the spot is deleted.
      </p>

      <H2>Push notifications</H2>
      <p>
        You can follow a spot and get a notification when someone starts a session there. Sesh only
        sends these if you turn them on, and your browser asks for your permission first.
      </p>
      <p>
        To reach your phone or computer, we save the spots you follow, a notification address your
        browser gives us for that device, and the type of browser and device it is. We also note when
        a notification last got through. Each one goes through the company that runs notifications for
        your browser, such as Google, Apple or Mozilla. It names the spot and may say how many skaters
        are there, but never who.
      </p>
      <p>
        You can turn these alerts off in Settings, or unfollow a spot. Turning them off stops the
        alerts but keeps the notification address on your account. Logging out deletes the address for
        that device, and we also delete it if we find it no longer works.
      </p>

      <H2>Location</H2>
      <p>
        Sesh never reads your location until you allow it, and your browser asks your permission
        first. Four separate things can happen:
      </p>
      <UL>
        <li>
          <strong>Show my location</strong> centres the map on where you are. Your position stays in
          your browser and is not sent to us.
        </li>
        <li>
          <strong>Auto-join</strong> is off unless you switch it on in Settings. When on, the app
          counts you into a session within 75 metres of a known spot. We store that you were at
          that spot, not a trail of where you have been.
        </li>
        <li>
          <strong>Ending your session when you leave</strong> is always on. While you are in a
          session and Sesh is open, the app checks about every 30 seconds whether you are still at
          the spot, and ends your session once you have gone. If you left with Sesh closed, it ends
          the next time you open it. The check happens in your browser. We store the last time you
          were confirmed at the spot, never your position. It only works once you have allowed
          location, and never asks for it itself.
        </li>
        <li>
          <strong>Spot reminders</strong> ask if you want to start a session when Sesh is open and
          you are within 75 metres of a known spot. They only work once you have allowed location,
          and never ask for it themselves. The check happens in your browser and is not sent to us;
          you are only counted if you tap to start or join. You can turn them off in Settings.
        </li>
      </UL>
      <p>
        Ghost mode stops auto-join and spot reminders and hides you from live counts, and you can choose whether
        sessions show your name. Switching location off in your browser or phone settings stops all
        of this at once.
      </p>

      <H2>Photos, videos and who can see them</H2>
      <p>
        <strong>Treat anything you upload as public.</strong> Files are stored so that anyone
        holding the link can open them without logging in, and a spot page shows them to every
        visitor once the spot is approved.
      </p>
      <p>
        So only upload photos and videos you have the right to use, get permission before uploading
        a recognisable person, never upload anyone under 18 without their parent or
        guardian&apos;s permission, and leave out anything in the shot you would not want public,
        such as number plates or house numbers. Some phones record the exact place and time a shot
        was taken; we do not read those details, but we do not strip them out either.
      </p>
      <p>
        If you appear in something on Sesh and want it gone, email <Mail /> with the link. We will
        take it down while we look into it.
      </p>

      <H2>Third parties who handle your data</H2>
      <p>We use these third-party services to run Sesh, and each one handles some of your data:</p>
      <UL>
        <li>
          <strong>Supabase</strong> — holds your account, profile, spots, sessions and uploaded
          files.
        </li>
        <li>
          <strong>Netlify</strong> — hosts the website and serves it to your browser.
        </li>
        <li>
          <strong>Google</strong> — only if you choose to sign in with a Google account, which tells
          us your name and email address.
        </li>
        <li>
          <strong>Resend</strong> — sends our session reminder emails. It gets your email address and
          what the email says, including the spot and time.
        </li>
        <li>
          <strong>OpenStreetMap</strong> — supplies the map images. Loading a map sends your network
          address to its servers, as visiting any website does. If they do not answer, the images
          come from OpenStreetMap France instead.
        </li>
        <li>
          <strong>Open-Meteo</strong> — supplies the weather on spot pages. Loading it sends your
          network address and the spot&apos;s location to its servers.
        </li>
      </UL>
      <p>
        These run on servers outside Nigeria, so using Sesh means your data is transferred abroad.
        Nigerian law allows this where the receiving service protects data to a comparable standard,
        which is why we chose established providers. We may also share data where the law requires it,
        such as a valid order from a court or regulator, or to protect someone from serious harm.
      </p>

      <H2>How we use AI</H2>
      <p>
        We use artificial intelligence (AI) tools, including AI coding assistants, to help design,
        write and test Sesh. These tools work on the app&apos;s code, not on your account. We do not
        send your profile, uploads, location or sessions to any AI service, and no AI makes
        decisions about you: spots and reports are reviewed by a person. If we add a feature that
        uses AI on your data, we will update this policy and tell you before it starts.
      </p>

      <H2>Keeping your data, and deleting it</H2>
      <p>
        We keep your account and profile while your account is open. Live sessions end automatically
        when Sesh sees you have left the spot, or about four hours after they start, and ended ones stay as the history behind the heatmap and
        activity charts. Spots and their photos stay as long as the spot is on the map. Because this
        is a test release, data may also be reset or lost while we are still building.
      </p>
      <p>
        To have your account and data deleted, email <Mail /> from the address you signed up with.
        We will do it and confirm, normally within seven days. Spots and reports already approved
        may stay on the map with your name removed, because other skaters rely on them.
      </p>

      <H2>Your rights</H2>
      <p>Under the Nigeria Data Protection Act 2023 you can:</p>
      <UL>
        <li>ask what data we hold about you and get a copy;</li>
        <li>have anything wrong corrected;</li>
        <li>have your data deleted;</li>
        <li>
          object to what we are doing with it, or withdraw permission you gave, such as location
          sharing;
        </li>
        <li>ask us to pause using it while we sort out a dispute.</li>
      </UL>
      <p>
        Email <Mail /> and we will answer within 30 days. If you are not satisfied, you can complain
        to the{' '}
        <a
          href="https://ndpc.gov.ng"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline"
        >
          Nigeria Data Protection Commission
        </a>
        , and nothing in this policy takes away any right the law gives you.
      </p>
      <p>
        We protect your data with the security built into the services above, including encrypted
        connections and database rules that stop one user reading another&apos;s private data. No
        system is perfectly secure, so please use a password you do not use anywhere else.
      </p>

      <H2>Under-18s</H2>
      <p>
        This test is for people aged 18 and over, and sign-up asks for your date of birth to check.
        We are not trying to collect anything from children. If you believe someone under 18 has
        made an account, or that a child appears in a photo or video on Sesh, email <Mail /> and we
        will remove it.
      </p>

      <H2>Changes and contact</H2>
      <p>
        As Sesh grows we will update this policy, post the new date at the top and tell you in the
        app or by email about anything important. If you disagree with a change, you can delete your
        account.
      </p>
      <p>
        {OPERATOR}, <Mail />, Lagos, Nigeria.
      </p>
    </LegalPage>
  );
}
