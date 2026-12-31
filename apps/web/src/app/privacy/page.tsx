import { InformationPage } from "@/components/information-page";
export const metadata = { title: "Privacy notice | QaamuusAi" };
export default function PrivacyPage() {
  return (
    <InformationPage title="Privacy notice">
      <p>
        Last updated: 28 December 2026. QaamuusAi is a community project operated by Abdiaziz
        Abdullahi. Contact <a href="mailto:hello@smidify.com">hello@smidify.com</a> about your
        information or account.
      </p>
      <h2>Information we use</h2>
      <p>
        Applications contain your name, email, study or training, professional background, review
        status and decision dates. Technical administrators can review applications. Your chosen
        professional title does not grant editorial permissions.
      </p>
      <p>
        Accounts contain an email, profile name and assigned roles. We store your contributions,
        sources, licensing evidence, discussions and review history. Published resources and their
        attribution are public. Workspace members see information permitted by their roles.
      </p>
      <h2>Somali translation reviews</h2>
      <p>
        With your permission we store scores, optional comments, original English and Somali
        sentences, consent choices, submission time and a receipt for private assessment by
        technical administrators. No account is needed. Please leave out personal details. We also
        store decisions and edits for batches of five drafts. Training permission for those edits is
        optional and applies only after verification. Blind feedback is for evaluation only.
        Original sentence pairs and teacher corrections require separate permission and assessment
        before training. We use temporary request limits based on a keyed network identifier. Keep
        your receipt and contact us above to request withdrawal or deletion.
      </p>
      <h2>AI draft feedback</h2>
      <p>
        When you review vocabulary, grammar or terminology, we store the draft ID, your decision,
        the proposed wording and optional notes with your consent choices, submission time and
        receipt. Technical administrators review these privately. Identical pending feedback is
        combined. Only new corrections with separate permission can be considered for future
        training after verification. Please keep your receipt for withdrawal.
      </p>
      <h2>Language mistake reports</h2>
      <p>
        Reporting is optional. Technical administrators receive the term ID or model version and the
        answer excerpt you choose, issue type, correction and any notes, with a receipt, timestamp,
        consent choices and review status. The report excludes chat history and account identifiers.
        Omit private details. Only your own suggested correction can be considered for training if
        you separately opt in and it passes review. Reports do not publish changes. Keep the receipt
        to request withdrawal as described above.
      </p>
      <h2>Why we use it</h2>
      <p>
        We use this information to review applications, deliver invitations, authenticate members,
        coordinate contributions and preserve an accountable review process. Application and account
        processing supports your request to join and use the service. Security and audit processing
        supports our legitimate interest in protecting the community and published resources.
      </p>
      <h2>Service providers and security</h2>
      <p>
        Vercel hosts the app, Supabase provides authentication and the database, and Simply.com
        sends authentication email. These providers may process technical logs and network
        addresses. International processing may occur under their service terms and applicable
        transfer safeguards. Passwords are handled by Supabase Auth; administrators do not need your
        password.
      </p>
      <p>
        Application abuse limits store a keyed hash of the source address, not the raw address, in
        our database. Expired budget records are removed on subsequent applications after one day.
        Hosting providers may separately keep access and security logs.
      </p>
      <h2>Optional AI chat and local project guide</h2>
      <p>
        With your permission, each question goes through Vercel and a private Supabase queue to the
        QaamuusAI project computer running V5.3.3 on AfriqueQwen with local dictionary lookup. Each
        message is independent. The queue expires requests after about 48 seconds. The app clears
        the entry after delivery or timeout. If interrupted, cleanup happens when the worker
        reconnects or another question arrives. Infrastructure logs and backups follow provider
        retention policies. Operators with administrative access may see queued content. Do not send
        sensitive, confidential or personal information. We do not train on chats. Chat history
        stays in the page until cleared or reloaded. We temporarily count requests using a hashed
        network identifier for rate limiting. The Project guide uses local notes. Responses may be
        inaccurate.
      </p>
      <h2>Cookies and browser storage</h2>
      <p>
        Authentication cookies keep your session signed in. Browser storage remembers your language
        preference. Signing out clears the current authentication session.
      </p>
      <h2>Retention and your choices</h2>
      <p>
        We keep applications while review and account administration require them, and contribution
        history while it supports attribution and independent review. Security logs and provider
        backups follow the providers’ retention settings. Contact us to request access, correction,
        deletion, restriction or an export, or to object to processing based on legitimate
        interests. Some audit records and published attribution may need to remain to protect
        others’ work and comply with legal obligations. Deletions from backups follow the backup
        retention cycle.
      </p>
      <p>
        You may raise a concern with your local data protection authority; in Sweden this is IMY.
        Please avoid submitting sensitive personal information in applications or contributions.
      </p>
    </InformationPage>
  );
}
