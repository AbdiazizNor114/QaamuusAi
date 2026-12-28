"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import { byId, draftPacket, draftVersion, shuffle, type Counts } from "@/lib/everyday";
import styles from "./somali-review.module.css";
type T = (so: string, en: string) => string;
const actions = ["approve", "correct", "reject"] as const;
type Action = (typeof actions)[number];
export function DraftForm({ t }: { t: T }) {
  const [deck, setDeck] = useState(shuffle);
  const [offset, setOffset] = useState(0);
  const [votes, vote] = useState<Record<string, Action>>({});
  const [edits, edit] = useState<Record<string, string>>({});
  const [permission, allow] = useState(false),
    [future, train] = useState(false);
  const [sent, done] = useState(""),
    [busy, saving] = useState(false),
    [error, fail] = useState(0);
  const retry = useRef("");
  const top = useRef<HTMLHeadingElement>(null);
  const batch = deck.slice(offset, offset + 5);
  const correcting = batch.some((d) => votes[d.id] === "correct");
  function valid(id: string) {
    const text = edits[id]?.trim() ?? "";
    return (
      votes[id] &&
      (votes[id] !== "correct" ||
        (text.length >= 2 &&
          /\p{L}/u.test(text) &&
          text.normalize() !== byId.get(id)?.somali.trim().normalize()))
    );
  }
  const count = batch.filter((d) => valid(d.id)).length;
  function changed() {
    fail(0);
    retry.current = "";
  }
  function next() {
    if (offset + 5 >= deck.length) {
      setDeck(shuffle());
      setOffset(0);
    } else setOffset(offset + 5);
    vote({});
    edit({});
    allow(false);
    train(false);
    done("");
    changed();
    top.current?.focus();
  }
  async function submit() {
    if (count !== 5 || !permission || busy) return;
    const receipt = retry.current || crypto.randomUUID();
    const payload = {
      schema: "qaamuus-review-1",
      synthetic: false,
      receipt,
      packet: draftPacket,
      version: draftVersion,
      fields: Object.fromEntries(
        batch.map(({ id }) => [
          id,
          votes[id] === "correct" ? "correct:" + edits[id].trim() : votes[id],
        ]),
      ),
      consent: { private_review: true, future_training: correcting && future },
    };
    saving(true);
    fail(0);
    try {
      const res = await fetch("/api/somali-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (
        (res.status === 201 && (await res.json()).receipt === receipt) ||
        (res.status === 409 && retry.current === receipt)
      ) {
        done(receipt);
        top.current?.focus();
      } else {
        fail(res.status);
        retry.current = receipt;
      }
    } catch {
      fail(503);
      retry.current = receipt;
    } finally {
      saving(false);
    }
  }
  return (
    <>
      <h2 tabIndex={-1} ref={top}>
        {t("Jumlado maalinle ah", "Everyday sentences")} · V5.2
      </h2>
      {sent ? (
        <div className={styles.card} role="status">
          <strong>
            {t(
              "Waad mahadsan tahay! Kaydso lambarkan si aad uga noqon karto qiimaynta.",
              "Thank you! Save this receipt to request withdrawal.",
            )}
          </strong>
          <p>
            <code>{sent}</code>
          </p>
          <button onClick={next}>
            {offset + 5 === deck.length
              ? t("Dib u bilow", "Shuffle again")
              : t("5 kale", "Review another 5")}
          </button>
        </div>
      ) : (
        <>
          <p>
            {t(
              "AI ayaa diyaarisay tarjumaadahan. Haddii macnaha iyo hadalkuba sax yihiin, aqbal. Haddii aad sixi karto, qor jumladda oo dhan. Haddii kale, diid. Lahjadaha kala duwan waa la aqbalayaa.",
              "These are AI drafts. Approve an accurate, natural translation, correct it by rewriting the full sentence, or reject it. Regional variants are welcome.",
            )}
          </p>
          <div className={styles.line}>
            <strong>
              {count} / 5 {t("la qiimeeyay", "reviewed")}
            </strong>
            <progress value={count} max={5} aria-label={t("Horumarka", "Batch progress")} />
          </div>
          {batch.map(({ id, english, somali }, i) => (
            <fieldset key={id} disabled={busy} className={styles.card} style={{ minWidth: 0 }}>
              <legend lang="en">
                <b>
                  {i + 1}. {english}
                </b>
              </legend>
              <p lang="so">{somali}</p>
              <div className={styles.line}>
                {actions.map((a, j) => (
                  <button
                    type="button"
                    key={a}
                    aria-pressed={votes[id] === a}
                    onClick={() => {
                      changed();
                      vote({ ...votes, [id]: a });
                      train(false);
                    }}
                  >
                    {[t("Aqbal", "Approve"), t("Sax", "Correct"), t("Diid", "Reject")][j]}
                  </button>
                ))}
              </div>
              {votes[id] === "correct" && (
                <label>
                  {t("Qor jumladda saxda ah", "Write the corrected Somali sentence")}
                  <textarea
                    lang="so"
                    rows={2}
                    maxLength={400}
                    value={edits[id] ?? ""}
                    onChange={(e) => {
                      changed();
                      train(false);
                      edit({ ...edits, [id]: e.target.value });
                    }}
                  />
                  {!valid(id) && (
                    <small>
                      {t("Wax ka beddel tarjumaadda.", "Enter a different translation.")}
                    </small>
                  )}
                </label>
              )}
            </fieldset>
          ))}
          <p>
            {t(
              "Ha ku darin xog qofeed. Adigu qor sixitaanka.",
              "Write your own corrections without personal details.",
            )}{" "}
            <Link href="/privacy">{t("Asturnaanta", "Privacy")}</Link>
          </p>
          <label className={styles.tick}>
            <input
              type="checkbox"
              checked={permission}
              disabled={busy}
              onChange={(e) => {
                changed();
                allow(e.target.checked);
              }}
            />
            {t(
              "Waxaan oggolahay in qiimayntayda la kaydiyo oo si gaar ah loo eego.",
              "I agree to private storage and review of this batch.",
            )}
          </label>
          {correcting && (
            <label className={styles.tick}>
              <input
                type="checkbox"
                checked={future}
                disabled={busy}
                onChange={(e) => {
                  changed();
                  train(e.target.checked);
                }}
              />
              {t(
                "Ikhtiyaari. Waxaan oggolahay in sixitaannadayda loo adeegsado tababarka QaamuusAI marka la hubiyo.",
                "Optional. QaamuusAI may train on my corrections after verification.",
              )}
            </label>
          )}
          {error !== 0 && (
            <p role="alert">
              {error === 429
                ? t("Sug 15 daqiiqo.", "Try again in 15 minutes.")
                : t(
                    "Dirista lama xaqiijin. Mar kale isku day.",
                    "Submission unconfirmed. Retry this batch.",
                  )}
            </p>
          )}
          <button
            type="button"
            className={styles.primary}
            onClick={submit}
            disabled={busy || count !== 5 || !permission}
          >
            {busy
              ? t("Waa la dirayaa…", "Sending…")
              : t("Dir qiimaynta shanta jumladood", "Submit 5 reviews")}
          </button>
          {!count && !Object.keys(votes).length && (
            <button style={{ marginTop: 12 }} onClick={next}>
              {t("Dooro 5 kale", "Show a different 5")}
            </button>
          )}
        </>
      )}
    </>
  );
}

export function DraftDetails({ fields }: { fields: Record<string, string> }) {
  return (
    <>
      {Object.entries(fields).map(([id, v]) => (
        <div key={id} className={styles.card}>
          <b>
            {id} · {byId.get(id)?.english}
          </b>
          <p lang="so">{byId.get(id)?.somali}</p>
          {v.startsWith("correct:") ? (
            <p>
              <strong>Proposed correction</strong> · <span lang="so">{v.slice(8)}</span>
            </p>
          ) : (
            <strong>{v === "approve" ? "Approved" : "Rejected"}</strong>
          )}
        </div>
      ))}
    </>
  );
}
export function DraftSummary({ counts }: { counts?: Counts[] | null }) {
  const [filter, choose] = useState("reviewed");
  if (!counts) return <p role="alert">Draft progress unavailable.</p>;
  const map = new Map(counts.map((c) => [c.id, c]));
  const rows = [...byId.values()].map((d) => {
    const c = map.get(d.id);
    const approved = Number(c?.approved ?? 0),
      corrected = Number(c?.corrected ?? 0),
      rejected = Number(c?.rejected ?? 0);
    return { ...d, approved, corrected, rejected, total: approved + corrected + rejected };
  });
  const reviewed = rows.filter((r) => r.total > 0);
  const total = (key: "approved" | "corrected" | "rejected") =>
    rows.reduce((s, r) => s + r[key], 0);
  const visible = rows.filter((r) =>
    filter === "unseen"
      ? !r.total
      : filter === "edits"
        ? r.corrected
        : filter === "rejected"
          ? r.rejected
          : filter === "mixed"
            ? [r.approved, r.corrected, r.rejected].filter(Boolean).length > 1
            : r.total,
  );
  return (
    <section className={styles.card}>
      <h2>V5.2 · Everyday sentences</h2>
      <div className={styles.line}>
        <strong>
          {reviewed.length} / {rows.length} reviewed
        </strong>
        <progress aria-label="Draft coverage" value={reviewed.length} max={rows.length} />
      </div>
      <p>
        {rows.length - reviewed.length} remaining · {total("approved")} approvals ·{" "}
        {total("corrected")} corrections · {total("rejected")} rejections
      </p>
      <p>
        Coverage counts distinct sentences across all pages. Votes may include repeat reviewers. No
        automatic training approval.
      </p>
      <details>
        <summary>Inspect sentence counts</summary>
        <label>
          Show{" "}
          <select value={filter} onChange={(e) => choose(e.target.value)}>
            <option value="reviewed">Reviewed</option>
            <option value="edits">With corrections</option>
            <option value="rejected">With rejections</option>
            <option value="mixed">Mixed votes</option>
            <option value="unseen">Unreviewed</option>
          </select>
        </label>
        <p>{visible.length} sentences</p>
        {visible.map((r) => (
          <p key={r.id}>
            <strong>
              {r.id} · {r.english}
            </strong>
            <br />
            <span lang="so">{r.somali}</span>
            <br />
            {r.approved} approve · {r.corrected} correct · {r.rejected} reject
          </p>
        ))}
      </details>
    </section>
  );
}
