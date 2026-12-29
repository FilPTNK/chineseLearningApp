import { Link } from 'react-router-dom';
import { APP_NAME, CONTACT_EMAIL } from '../lib/brand';

const UPDATED = 'December 25, 2026';

function Contact() {
  if (!CONTACT_EMAIL) return null;
  return (
    <>
      <h2>Contact</h2>
      <p>
        Questions about your account or data: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </>
  );
}

export function PrivacyPage() {
  return (
    <section className="page about">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated {UPDATED}</p>

      <h2>Without an account</h2>
      <p>Your progress and settings stay in your browser. We don’t receive them.</p>

      <h2>With an account</h2>
      <p>We store what {APP_NAME} needs to save your learning and bring it to your other devices:</p>
      <ul>
        <li>your email address and display name</li>
        <li>your password, kept only in hashed form, so we can’t read it</li>
        <li>words and lessons studied, review dates and results, and daily activity</li>
        <li>your custom flashcard decks, settings and the language you study</li>
      </ul>
      <p>We don’t sell this data or use it for advertising.</p>

      <h2>Who handles it</h2>
      <p>
        Accounts and synced progress are stored with <a href="https://supabase.com/privacy">Supabase</a>, which also
        keeps technical logs such as IP addresses to run and protect the service. If error reporting or page analytics
        are switched on for this site, technical error details go to Sentry and page counts without cookies go to
        Plausible.
      </p>

      <h2>On your device</h2>
      <p>We use your browser’s storage to keep you logged in and to save progress. We don’t set advertising cookies.</p>

      <h2>Your choices</h2>
      <p>
        On the <Link to="/account">Account</Link> page you can change your name, download your data, or delete your
        account. Deleting removes your account and progress from our database right away. Copies in backups may remain
        until those backups expire.
      </p>
      <Contact />
    </section>
  );
}

export function TermsPage() {
  return (
    <section className="page about">
      <h1>Terms of use</h1>
      <p className="muted">Last updated {UPDATED}</p>

      <h2>Using {APP_NAME}</h2>
      <p>
        {APP_NAME} helps you learn Chinese and Korean. By creating an account you agree to these terms and to the{' '}
        <Link to="/privacy">privacy policy</Link>.
      </p>

      <h2>Your account</h2>
      <p>
        Give a working email address, keep your password to yourself, and use the account only for yourself. If you are
        too young to agree to these terms where you live, ask a parent or guardian to agree for you.
      </p>

      <h2>Fair use</h2>
      <p>Don’t try to break the service, get into other people’s accounts, or overload it with automated requests.</p>

      <h2>Content</h2>
      <p>
        Decks you create are yours. Some dictionaries, fonts and stroke data come from other projects under their own
        licenses, listed on the <Link to="/about">About</Link> page.
      </p>

      <h2>No guarantee</h2>
      <p>
        We work to keep lessons correct and the service running, but we can’t promise either, and lessons don’t
        guarantee an exam result. {APP_NAME} isn’t affiliated with the HSK or TOPIK exams.
      </p>

      <h2>Ending and changes</h2>
      <p>
        You can delete your account at any time. We may close accounts that break these terms. If the terms change, we’ll
        update this page and its date.
      </p>
      <Contact />
    </section>
  );
}
