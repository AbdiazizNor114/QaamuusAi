"use client";
import Link from "next/link";
import { useState } from "react";
import { drafts, sections, type Section, type Draft } from "@/lib/catalog-drafts";
import { catalogReport, reportPacket, reportVersion } from "@/lib/language-report";
import css from "./catalog-drafts.module.css";
const all = [...drafts.values()];
const titles = { vocabulary: "Vocabulary", grammar: "Grammar", terminology: "Terminology" };
export function DraftLinks({ current }: { current?: Section }) {
  return (
    <section className={css.bar} aria-label="Review AI drafts">
      <div>
        <strong>Review AI drafts</strong>
        <small>Unverified · Separate from published entries</small>
      </div>
      {sections.map((s) => (
        <Link aria-current={current === s ? "page" : undefined} href={"/drafts/" + s} key={s}>
          {titles[s]} <b>{all.filter((d) => d.section === s && !d.project).length}</b>
        </Link>
      ))}
    </section>
  );
}
function Card({ d }: { d: Draft }) {
  const [decision, choose] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [receipt, done] = useState("");
  return (
    <article id={d.seed} className={css.card}>
      <small>
        {d.project ? "Project suggestion" : "AI draft"} · {d.domain}
      </small>
      <h2>{d.english}</h2>
      <strong lang="so">{d.somali}</strong>
      {d.example && (
        <p>
          {d.example.english}
          <br />
          <span lang="so">{d.example.somali}</span>
        </p>
      )}
      {receipt ? (
        <p role="status">Pending human review. Keep this receipt for withdrawal. {receipt}</p>
      ) : (
        <form
          autoComplete="off"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            const parsed = catalogReport.safeParse({
              schema: "qaamuus-review-1",
              synthetic: false,
              receipt: crypto.randomUUID(),
              packet: reportPacket,
              version: reportVersion,
              consent: { private_review: data.has("review"), future_training: data.has("train") },
              fields: {
                target: d.target,
                decision,
                issue: d.section === "grammar" ? "grammar" : "translation",
                excerpt: "",
                correction: decision === "correct" ? data.get("edit") : d.somali,
                notes: data.get("notes"),
              },
            });
            if (!parsed.success) {
              fail(
                "Check your correction and consent. Use a changed wording without links or private details.",
              );
              return;
            }
            wait(true);
            fail("");
            try {
              const res = await fetch("/api/somali-reviews", {
                method: "POST",
                credentials: "omit",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
              });
              if (res.status === 201) done(parsed.data.receipt);
              else
                fail(
                  res.status === 409
                    ? "This same feedback is already pending."
                    : res.status === 429
                      ? "Review limit reached. Try again in 15 minutes."
                      : "Could not submit. Try again.",
                );
            } catch {
              fail("Connection failed. Please try again.");
            } finally {
              wait(false);
            }
          }}
        >
          <div className={css.row}>
            {["accept", "correct", "reject"].map((v, i) => (
              <button
                key={v}
                disabled={busy}
                type="button"
                aria-pressed={decision === v}
                onClick={() => {
                  choose(v === decision ? "" : v);
                  fail("");
                }}
              >
                {["Accept", "Correct", "Reject"][i]}
              </button>
            ))}
          </div>
          {decision && (
            <fieldset key={decision} disabled={busy}>
              <legend>
                {decision === "accept"
                  ? "Looks right"
                  : decision === "reject"
                    ? "Needs revision"
                    : "Suggest a change"}
              </legend>
              {decision === "correct" && (
                <label>
                  Corrected Somali
                  <input name="edit" required maxLength={240} defaultValue={d.somali} />
                </label>
              )}
              <label>
                Notes (optional)
                <input name="notes" maxLength={240} placeholder="No private details" />
              </label>
              <label>
                <input name="review" type="checkbox" required /> I agree to private review of this
                feedback.
              </label>
              {decision === "correct" && (
                <label>
                  <input name="train" type="checkbox" /> Optional — I own my correction and permit
                  future training after separate review.
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <button type="submit">{busy ? "Sending…" : "Send review"}</button>
            </fieldset>
          )}
        </form>
      )}
    </article>
  );
}
export function CatalogDrafts({ section }: { section: Section }) {
  const [query, search] = useState(""),
    [domain, filter] = useState(""),
    [limit, show] = useState(12);
  const list = all.filter((d) => d.section === section),
    matches = list.filter(
      (d) =>
        (!domain || d.domain === domain) &&
        [d.english, d.somali, d.example?.english, d.example?.somali]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  return (
    <div className={css.page}>
      <DraftLinks current={section} />
      <h1>{titles[section]} drafts</h1>
      <p lang="so">Hubi macnaha iyo naxwaha. Haddii aad khalad aragto, sax.</p>
      <p>
        {section === "grammar"
          ? "Check the sentence, including tense, agreement and negation. These are examples, not grammar rules."
          : section === "vocabulary"
            ? "Review the highlighted word in context. Action words are shown as commands."
            : "Review four AI drafts and one project suggestion in their software context."}{" "}
        Your feedback goes to a private inbox. Nothing is published automatically.{" "}
        <Link href="/privacy">Privacy</Link>
      </p>
      <div className={css.row}>
        <input
          type="search"
          aria-label="Search drafts"
          placeholder="Search Somali or English"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            show(12);
          }}
        />
        <select
          aria-label="Filter drafts"
          value={domain}
          onChange={(e) => {
            filter(e.target.value);
            show(12);
          }}
        >
          <option value="">All groups</option>
          {[...new Set(list.map((d) => d.domain))].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <p role="status">{matches.length} results</p>
      {matches.slice(0, limit).map((d) => (
        <Card key={d.target} d={d} />
      ))}
      {limit < matches.length && <button onClick={() => show(limit + 12)}>Show more drafts</button>}
    </div>
  );
}
