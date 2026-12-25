import { SiteShell } from "@/components/SiteShell";
import { A, Code, H2, Lead, LI, Note, OL, P, Table, UL } from "@/components/prose";
import { AnalyticsSetting } from "@/components/AnalyticsConsent";
import { LegalPage, CONTACT_EMAIL } from "@/components/LegalPage";

export const metadata = {
  title: "Privacy Policy",
  description:
    "What ForkLeaf collects, what it does not, where your notes live, and how to delete everything.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <SiteShell>
      <LegalPage title="Privacy Policy">
        <Lead>
          ForkLeaf is a Markdown editor that stores your notes in a GitHub repository you own. That
          design decides most of this policy: there is no ForkLeaf database holding your writing, so
          most of the questions a privacy policy usually has to answer do not arise.
        </Lead>

        <Note>
          <strong>The short version.</strong> Your notes are in your browser and in your own GitHub
          repository. We never store them. If you sign in we keep a small account record, and if you
          agree to it we count which features get used. We do not sell anything to anyone, and there
          are no advertising trackers.
        </Note>

        <H2 id="who">1. Who this covers</H2>
        <P>
          This policy applies to the hosted ForkLeaf service. ForkLeaf is open source under
          Apache-2.0, and anyone may run their own instance — a self-hosted copy is operated by
          whoever deployed it, not by us, and this policy does not govern it. A self-hosted instance
          with no Firebase configuration collects nothing described in section 3.
        </P>

        <H2 id="notes">2. Your notes</H2>
        <P>Notes are stored in exactly two places, and neither is a server we run:</P>
        <Table
          head={["Location", "What is stored", "Controlled by"]}
          rows={[
            [
              <strong key="a">Your browser</strong>,
              "Notes you have opened, plus the queue of changes not yet pushed, in IndexedDB",
              "You. Clearing site data deletes it.",
            ],
            [
              <strong key="b">Your GitHub repository</strong>,
              "Notes as .md files, with their full commit history",
              "You, under GitHub's own terms and privacy policy",
            ],
          ]}
        />
        <P>
          Note content passes through our servers in memory when it is being relayed to the GitHub
          API, in order to attach your access token server-side. It is not written to disk, not
          logged and not retained.
        </P>

        <H2 id="collect">3. What we do collect</H2>

        <P>
          <strong>Account information.</strong> When you sign in with GitHub we store, in Google
          Firestore:
        </P>
        <UL>
          <LI>Your GitHub numeric id and username</LI>
          <LI>Your display name and avatar URL</LI>
          <LI>When your account was created and when it was last active</LI>
        </UL>
        <P>
          That is the whole record. It exists so the app can show which account you are signed in as
          and so we can tell how many people use ForkLeaf. It is filed under a random Firebase id,
          which is created when you sign in and not before: using ForkLeaf without signing in
          creates no account of any kind.
        </P>

        <P>
          <strong>Usage analytics, only if you say yes.</strong> Nothing is loaded, sent or stored
          for analytics until you agree, and a browser that sends Do Not Track or Global Privacy
          Control is never asked. If you do agree, then through Google Firebase Analytics and
          PostHog we record which screens are opened and which features are used — for example that
          a note was created, a sign-in was started and finished, or the desktop app was downloaded
          — together with the public GitHub username you are signed in with, if you are. These
          events contain <em>no</em> note content, note titles, filenames or repository names.
        </P>

        <P>
          <strong>Session data.</strong> Your GitHub access token and public profile, encrypted into
          an <Code>httpOnly</Code> cookie that only our server can decrypt. It expires after 30
          days. It is never readable by JavaScript in your browser and never appears in a URL.
        </P>

        <P>
          <strong>Server logs.</strong> Our hosting provider keeps standard HTTP request logs — IP
          address, user agent, path, timestamp — for operational and security purposes.
        </P>

        <H2 id="not-collect">4. What we do not collect</H2>
        <UL>
          <LI>The content of your notes</LI>
          <LI>The names of your notes, folders or repositories</LI>
          <LI>Your GitHub password — we never see it; authentication happens on github.com</LI>
          <LI>Payment card details — no payment provider is currently connected at all</LI>
          <LI>Location data beyond what an IP address implies</LI>
          <LI>Anything from advertising networks, data brokers or session-replay tools</LI>
        </UL>

        <H2 id="cookies">5. Cookies</H2>
        <P>
          ForkLeaf itself sets the cookies below, and signing in does not work without them. Every
          one of them is <Code>httpOnly</Code> — unreadable to any script on the page — and in
          production every one carries the <Code>__Host-</Code> prefix, which is a browser&rsquo;s
          promise that the cookie was written by this site itself and by no other host that shares
          the domain.
        </P>
        <Table
          head={["Cookie", "Purpose", "Lifetime"]}
          rows={[
            [
              <Code key="a">forkleaf_acct_&lt;id&gt;</Code>,
              "Your encrypted sign-in session. One per GitHub account signed in on this browser, named for that account's numeric GitHub id — never your username",
              "30 days, or until you sign out",
            ],
            [
              <Code key="b">forkleaf_active</Code>,
              "Which of those accounts is the one in front",
              "30 days, or until you sign out",
            ],
            [
              <Code key="c">forkleaf_ended_&lt;id&gt;</Code>,
              "Names a sign-in that has ended, so it cannot be used again. Holds a one-way fingerprint of the token, never the token",
              "30 days",
            ],
            [
              <Code key="d">forkleaf_oauth_state</Code>,
              "Cross-site request forgery protection during sign-in",
              "30 minutes, deleted as soon as it is used",
            ],
            [
              <Code key="e">forkleaf_return_to</Code>,
              "The page to come back to once GitHub has answered",
              "10 minutes, deleted as soon as it is used",
            ],
            [
              <Code key="f">forkleaf_mcp_pending</Code>,
              "Only when connecting an AI assistant: keeps its authorisation request across the round trip to GitHub",
              "10 minutes, deleted as soon as it is used",
            ],
          ]}
        />
        <P>
          Analytics cookies are separate, are not needed for anything to work, and exist only after
          you have agreed to them: Google Firebase Analytics sets <Code>_ga</Code> and{" "}
          <Code>_ga_&lt;id&gt;</Code>, and PostHog sets <Code>ph_&lt;key&gt;_posthog</Code>. Each
          holds a random identifier for counting returning visits. Unlike ours, these are readable
          to scripts on the page. None is used for advertising, none is shared with an advertising
          network. While you sign in, a note of which button you pressed is also kept in that
          browser tab. Saying no leaves the app working exactly the same. This is your current
          choice, and you can change it here at any time:
        </P>
        <Note>
          <AnalyticsSetting />
        </Note>
        <P>
          Session recording, autocapture and dead-click capture — which could read the contents of
          your notes — are switched off in the code rather than left to a setting.
        </P>
        <P>
          Preferences such as your theme choice are kept in <Code>localStorage</Code> on your device
          and are never sent to us. So are earlier versions of your notes and the notes you deleted,
          for 30 days.
        </P>

        <H2 id="processors">6. Who else is involved</H2>
        <Table
          head={["Provider", "Role", "What they receive"]}
          rows={[
            [
              <strong key="a">GitHub, Inc.</strong>,
              "Hosts your notes repository and authenticates you",
              "Everything in your repository — it is your repository on their platform",
            ],
            [
              <strong key="b">Google (Firebase)</strong>,
              "Product analytics and the account record",
              "The account record in section 3 when you sign in, and usage events if you agreed to them",
            ],
            [
              <strong key="posthog">PostHog</strong>,
              "Product and website analytics",
              "Only if you agreed: usage events, and your public GitHub username when signed in. No note content and no recordings",
            ],
            [
              <strong key="ai">Anthropic, OpenAI, OpenRouter or Google (Gemini)</strong>,
              "Answers in the Assistant panel",
              "Only if you add your own key for one of them: your question and the parts of your notes shown beside it, sent straight from your browser",
            ],
            [
              <strong key="speech">Your browser’s maker</strong>,
              "Turning speech into text",
              "Only while you dictate, in browsers that do this online, such as Chrome: the sound of your voice",
            ],
            [
              <strong key="pictures">Sites your notes show pictures from</strong>,
              "Hosting those pictures",
              "Your IP address and the picture asked for, once you choose to show pictures from that site",
            ],
            [
              <strong key="c">Our hosting provider</strong>,
              "Serves the application",
              "Standard HTTP request logs",
            ],
          ]}
        />
        <P>
          We do not sell personal information, and we do not share it with anyone beyond the parties
          above.
        </P>

        <H2 id="legal">7. Why we are allowed to process it</H2>
        <P>
          For users in the UK, EEA and other jurisdictions with equivalent law, our lawful bases
          are:
        </P>
        <UL>
          <LI>
            <strong>Contract</strong> — session data and the account record are necessary to provide
            a service you asked for.
          </LI>
          <LI>
            <strong>Consent</strong> — usage analytics. You can take it back in section 5 at any
            time, as easily as you gave it.
          </LI>
          <LI>
            <strong>Legitimate interests</strong> — server logs, to keep the service working and
            secure.
          </LI>
        </UL>

        <H2 id="retention">8. How long we keep it</H2>
        <UL>
          <LI>
            <strong>Session cookie:</strong> 30 days, or until you sign out.
          </LI>
          <LI>
            <strong>Account record:</strong> until you ask us to delete it.
          </LI>
          <LI>
            <strong>Analytics events:</strong> according to the retention window configured in
            Firebase, currently 14 months.
          </LI>
          <LI>
            <strong>Server logs:</strong> according to our hosting provider&rsquo;s retention
            policy, typically 30 days.
          </LI>
          <LI>
            <strong>Your notes:</strong> we do not hold them, so there is nothing for us to retain
            or delete. They persist for as long as you keep the repository.
          </LI>
        </UL>

        <H2 id="rights">9. Your rights</H2>
        <P>
          Depending on where you live you may have the right to access, correct, delete, export or
          restrict processing of your personal data, and to object to it. To exercise any of these,
          email <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>.
        </P>
        <P>You can also do most of it yourself, immediately:</P>
        <OL>
          <li>
            <strong>Notes on GitHub</strong> — delete the repository in your GitHub settings. It is
            your data in your account; we cannot delete it for you.
          </li>
          <li>
            <strong>Notes in your browser</strong> — ⌘K → “Erase everything on this device”, or
            clear site data for this domain. Both also remove earlier versions and deleted notes,
            which otherwise stay in this browser for 30 days.
          </li>
          <li>
            <strong>Your session</strong> — sign out, then revoke ForkLeaf at{" "}
            <A href="https://github.com/settings/applications">
              GitHub → Settings → Applications → Authorized OAuth Apps
            </A>
            .
          </li>
          <li>
            <strong>Your account record</strong> — email us and it will be deleted within 30 days.
          </li>
        </OL>
        <Note kind="warn">
          Do step 1 before step 2. Notes in the &ldquo;On this device&rdquo; workspace exist only in
          your browser — clearing site data destroys them, and there is no other copy anywhere.
        </Note>

        <H2 id="transfers">10. International transfers</H2>
        <P>
          GitHub and Google both operate globally and may process data outside your country,
          including in the United States, under their own standard contractual clauses and transfer
          mechanisms.
        </P>

        <H2 id="children">11. Children</H2>
        <P>
          ForkLeaf is not directed at children under 13, and we do not knowingly collect their
          personal information. GitHub requires account holders to be at least 13.
        </P>

        <H2 id="changes">12. Changes to this policy</H2>
        <P>
          If this policy changes materially, the date at the top of the page changes and a notice
          appears in the app. The history of every revision is public in the{" "}
          <A href="https://github.com/praneeth132006/ForkLeaf">git repository</A>, so you can diff
          it.
        </P>

        <H2 id="contact">13. Contact</H2>
        <P>
          Privacy questions, data requests and complaints:{" "}
          <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. For security vulnerabilities,
          please follow the disclosure process in{" "}
          <A href="https://github.com/praneeth132006/ForkLeaf/blob/main/SECURITY.md">SECURITY.md</A>{" "}
          instead of filing a public issue.
        </P>
        <P>
          The engineering-level account of the same material, with the exact document shapes, is in{" "}
          <A href="/docs/privacy-and-data">the documentation</A>.
        </P>
      </LegalPage>
    </SiteShell>
  );
}
