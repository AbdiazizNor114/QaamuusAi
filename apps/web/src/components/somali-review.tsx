"use client";
import { drafts } from "@/lib/catalog-drafts";
import { reportPacket } from "@/lib/language-report";
import { useState, useEffect } from "react";
import Link from "next/link";
import packets from "@/lib/review-prompts";
import {
  originalPacket,
  originalVersion,
  emptyRatings,
  type Review,
  type ReviewRecord,
} from "@/lib/somali-review";
import { DraftForm, DraftSummary, DraftDetails } from "./everyday";
import { draftPacket, draftVersion, type Counts } from "@/lib/everyday";
import styles from "./somali-review.module.css";

function download(data: Review) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = data.packet + "-" + data.receipt + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function SomaliReview() {
  const [index, setIndex] = useState(0);
  const [started, start] = useState(false);
  const [so, setSo] = useState(true);
  const t = (somali: string, en: string) => (so ? somali : en);
  return (
    <section className={styles.wrap} lang={so ? "so" : "en"}>
      <div className={styles.line}>
        <strong>QAAMUUSAI / AF-SOOMAALI</strong>
        <button type="button" onClick={() => setSo(!so)}>
          {so ? "English" : "Af Soomaali"}
        </button>
      </div>
      <h1>{t("Qiimee tarjumaadaha", "Review Somali translations")}</h1>
      <p>
        {t(
          "Macnuhu ma sax baa? Adigu sidaas ma u odhan lahayd? Lahjadaha kala duwan waa la aqbalayaa. Looma baahna akoon.",
          "Is the meaning right? Would you say it this way? Regional variants are welcome. No account needed.",
        )}
      </p>
      <div className={styles.line}>
        {packets.map((p, i) => (
          <button
            type="button"
            key={p.packet}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            {i === 0
              ? t("Jawaabaha AI · 5", "AI answers · 5")
              : t("Tusaalooyinka · 6", "Teaching pairs · 6")}
          </button>
        ))}
        <button type="button" aria-pressed={index === 2} onClick={() => setIndex(2)}>
          {t("Ku dar tarjumaad", "Add a translation")}
        </button>
        <button
          type="button"
          aria-pressed={index === 3}
          onClick={() => {
            start(true);
            setIndex(3);
          }}
        >
          {t("Qiimee 5 jumladood", "Review 5 drafts")}
        </button>
      </div>
      <div hidden={index !== 3}>{started && <DraftForm t={t} />}</div>
      <div hidden={index !== 2}>
        <OriginalTranslation t={t} />
      </div>
      {packets.map((p, i) => (
        <div key={p.packet} hidden={i !== index}>
          <ReviewForm index={i} t={t} />
        </div>
      ))}
    </section>
  );
}

function ReviewForm({ index, t }: { index: number; t: (so: string, en: string) => string }) {
  const pack = packets[index],
    n = pack.items.length;
  const [fields, setFields] = useState(() => emptyRatings(pack));
  const [pos, move] = useState(0);
  const [permission, allow] = useState(false);
  const [future, train] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState("");
  const [failed, setFailed] = useState<{ status: number; payload: Review } | null>(null);
  const item = pack.items[pos];
  const any = Object.values(fields).some((x) => x.trim());
  function change(key: string, val: string) {
    setFields((old) => ({ ...old, [key]: val }));
    setFailed(null);
  }
  function step(i: number) {
    move(i);
    requestAnimationFrame(() => document.getElementById("prompt-" + index)?.focus());
  }
  async function submit() {
    if (!permission || !any || saving) return;
    const payload: Review = failed?.payload ?? {
      schema: "qaamuus-review-1",
      synthetic: false,
      receipt: crypto.randomUUID(),
      packet: pack.packet,
      version: pack.version,
      fields,
      consent: { private_review: true, future_training: future },
    };
    setSaving(true);
    try {
      const res = await fetch("/api/somali-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok && (await res.json()).receipt === payload.receipt) setSent(payload.receipt);
      else setFailed({ status: res.status, payload });
    } catch {
      setFailed({ status: 0, payload });
    } finally {
      setSaving(false);
    }
  }
  if (sent)
    return (
      <div className={styles.card} role="status">
        <h2>{t("Waad mahadsan tahay!", "Thank you!")}</h2>
        <p>
          {t(
            "Qiimayntaadii waa la helay. Kaydso lambarkan haddii aad rabto inaad ka noqoto.",
            "Review received. Keep this receipt to request withdrawal.",
          )}
        </p>
        <code>{sent}</code> · <Link href="/privacy">{t("Xogtaada", "Privacy")}</Link>
      </div>
    );
  return (
    <>
      <p>
        {t(
          "Qiyaastii 5–8 daqiiqo. Waxaadan hubin ka gudub. Waxaad diri kartaa inta aad buuxisay.",
          "About 5–8 minutes. Skip anything uncertain. You can submit a partial review.",
        )}
      </p>
      <div className={styles.card}>
        <div className={styles.line}>
          <strong>
            {t("Su’aal", "Question")} {pos + 1} / {n}
          </strong>
          <progress value={pos + 1} max={n} />
        </div>
        <h2 tabIndex={-1} id={"prompt-" + index} lang="en">
          {item.question.replace("Translate into Somali: ", "")}
        </h2>
        <p>
          {t("0 = khalad · 1 = qayb ahaan sax · 2 = fiican", "0 = poor · 1 = partial · 2 = good")}
        </p>
        {item.answers.map((a) => (
          <fieldset key={a.code} className={styles.answer} disabled={saving}>
            <legend lang="so">
              <b>{a.code}</b> {a.text}
            </legend>
            <div className={styles.line}>
              {(["meaning", "fluency"] as const).map((k) => {
                const field = a.code + "-" + k;
                return (
                  <label key={k}>
                    {k === "meaning" ? t("Macnaha", "Meaning") : t("Habka hadalka", "Naturalness")}{" "}
                    <select value={fields[field]} onChange={(e) => change(field, e.target.value)}>
                      <option value="">—</option>
                      {[0, 1, 2].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
        <label>
          {t("Sixid ama faallo (ikhtiyaari)", "Correction or comment (optional)")}
          <textarea
            rows={2}
            maxLength={1200}
            disabled={saving}
            value={fields[item.tag + "-note"]}
            onChange={(e) => change(item.tag + "-note", e.target.value)}
            placeholder={t("Qor sida aad u odhan lahayd…", "How would you say it?")}
          />
        </label>
        <div className={styles.line}>
          <button disabled={pos === 0 || saving} onClick={() => step(pos - 1)}>
            {t("Dib", "Previous")}
          </button>
          {pos < n - 1 ? (
            <button disabled={saving} onClick={() => step(pos + 1)}>
              {t("Xiga", "Next")} →
            </button>
          ) : (
            <span>{t("Su’aashii ugu dambaysay", "Last question")}</span>
          )}
        </div>
      </div>
      <p>
        {t(
          "Ha qorin xog qofeed. Maamulka oo keliya ayaa arki kara jawaabaha.",
          "Leave out personal information. Only administrators can see responses.",
        )}{" "}
        <Link href="/privacy">{t("Asturnaanta", "Privacy")}</Link>
      </p>
      <label className={styles.tick}>
        <input
          type="checkbox"
          checked={permission}
          disabled={saving}
          onChange={(e) => {
            allow(e.target.checked);
            setFailed(null);
          }}
        />
        {t(
          "Waxaan oggolahay in qiimayntayda la kaydiyo oo si gaar ah loo eego.",
          "I agree to private storage and review of my feedback.",
        )}
      </label>
      {index === 1 ? (
        <label className={styles.tick}>
          <input
            type="checkbox"
            checked={future}
            disabled={saving}
            onChange={(e) => {
              train(e.target.checked);
              setFailed(null);
            }}
          />
          {t(
            "Ikhtiyaari. Sixitaankayga waxaa loo adeegsan karaa tababarka AI marka si gooni ah loo hubiyo.",
            "Optional. My corrections may be used for future model training after separate review.",
          )}
        </label>
      ) : (
        <p>
          {t(
            "Qiimayntan looma adeegsanayo tababarka AI.",
            "These ratings are for evaluation only.",
          )}
        </p>
      )}
      <button className={styles.primary} disabled={!permission || !any || saving} onClick={submit}>
        {saving ? t("Waa la dirayaa…", "Sending…") : t("Dir qiimaynta", "Submit review")}
      </button>
      {failed && (
        <div role="alert">
          <p>
            {failed.status === 429
              ? t("Fadlan sug 15 daqiiqo.", "Please wait 15 minutes.")
              : failed.status === 409
                ? t(
                    "Lambarkan hore ayaa loo isticmaalay.",
                    "This receipt has already been submitted.",
                  )
                : t(
                    "Dirista lama xaqiijin. Mar kale isku day ama kaydso faylka.",
                    "Submission unconfirmed. Retry or save a local copy.",
                  )}
          </p>
          <button onClick={() => download(failed.payload)}>{t("Kaydi JSON", "Save JSON")}</button>
        </div>
      )}
    </>
  );
}

type Inbox = { progress?: Counts[] | null; rows: ReviewRecord[]; more: boolean };
export function ReviewInbox() {
  const [labels, setLabels] = useState<Record<string, string[]>>({});
  const [keyMessage, setKeyMessage] = useState("");
  async function loadKey(file?: File) {
    if (!file) return;
    try {
      if (file.size > 50000) throw Error();
      const parsed = JSON.parse(await file.text());
      const checked: Record<string, string[]> = {};
      for (const answer of packets[0].items.flatMap((item) => item.answers)) {
        const names = parsed[answer.code];
        if (
          !Array.isArray(names) ||
          !names.length ||
          !names.every((n) => typeof n === "string" && n.length <= 50)
        )
          throw Error();
        checked[answer.code] = names;
      }
      setLabels(checked);
      setKeyMessage("Labels loaded locally. Reload this page to hide them.");
    } catch {
      setLabels({});
      setKeyMessage("Choose the matching V5.1 key file.");
    }
  }
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Inbox | null>(null);
  const [failed, setFailed] = useState(false);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [reviewError, setReviewError] = useState(false);
  const [retry, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/somali-reviews?page=" + page + (pendingOnly ? "&pending=1" : ""), {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const result = await res.json();
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [page, retry, pendingOnly]);
  function go(i: number) {
    setData(null);
    setFailed(false);
    setPage(i);
    refresh((v) => v + 1);
  }
  return (
    <section className={styles.wrap}>
      <h2>Somali review inbox</h2>
      <p>
        Vocabulary, grammar and terminology draft decisions appear under pending language reports.
      </p>
      <p>
        Private, unverified submissions. Keep blind feedback out of training. Assess original pairs
        and teacher corrections separately before reuse.
      </p>
      <button onClick={() => go(0)}>Refresh inbox</button>
      <label>
        <input
          type="checkbox"
          checked={pendingOnly}
          onChange={(e) => {
            setPendingOnly(e.target.checked);
            go(0);
          }}
        />{" "}
        Pending language reports only
      </label>
      {reviewError && <p role="alert">Could not update. Refresh the inbox.</p>}
      {data && <DraftSummary counts={data.progress} />}
      {data && (
        <p>
          <label>
            Optional local answer key (JSON, stays in this tab){" "}
            <input
              type="file"
              accept=".json"
              onChange={(event) => void loadKey(event.target.files?.[0])}
            />
          </label>
        </p>
      )}
      <p role="status">{keyMessage}</p>
      {failed ? (
        <p role="alert">Could not load reviews. Check administrator access and database setup.</p>
      ) : !data ? (
        <p role="status">Loading reviews…</p>
      ) : (
        <>
          {!data.rows.length && <p>No submissions on this page.</p>}
          {data.rows.map((row) => {
            const pack = packets.find((p) => p.packet === row.packet && p.version === row.version);
            const { created_at, ...payload } = row;
            return (
              <details key={row.receipt} className={styles.card}>
                <summary>
                  {new Date(created_at).toLocaleString()} · {row.packet}{" "}
                  {row.fields.decision && (
                    <strong>
                      Draft · {drafts.get(row.fields.target)?.section} · {row.fields.decision}
                    </strong>
                  )}{" "}
                  {row.report_status} · {row.receipt}
                </summary>
                <p>
                  {row.consent.future_training
                    ? row.packet === reportPacket
                      ? "Correction only · separate training review required"
                      : "Permission for future training after separate review"
                    : "Private evaluation only"}
                </p>
                {row.packet === reportPacket ? (
                  <div>
                    <p>
                      {row.fields.target} · {row.fields.issue}
                    </p>
                    {row.fields.excerpt && <blockquote>{row.fields.excerpt}</blockquote>}
                    {row.fields.decision ? (
                      <>
                        <p>
                          {drafts.get(row.fields.target)?.english} ·{" "}
                          {drafts.get(row.fields.target)?.somali}
                        </p>
                        <p>Draft review · {row.fields.decision}</p>
                        {row.fields.decision === "correct" && (
                          <p>Correction · {row.fields.correction}</p>
                        )}
                      </>
                    ) : (
                      <p>Suggestion · {row.fields.correction}</p>
                    )}
                    <p>{row.fields.notes}</p>
                    <p>
                      Unverified. Closing a report never changes the catalog or trains the model.
                    </p>
                    {row.report_status === "pending" &&
                      (["reviewed", "dismissed"] as const).map((d) => (
                        <button
                          key={d}
                          onClick={async () => {
                            setReviewError(false);
                            try {
                              const result = await fetch(
                                "/api/somali-reviews?receipt=" +
                                  encodeURIComponent(row.receipt) +
                                  "&decision=" +
                                  d,
                                { method: "PATCH" },
                              );
                              if (!result.ok) throw Error();
                              go(page);
                            } catch {
                              setReviewError(true);
                            }
                          }}
                        >
                          Mark {d}
                        </button>
                      ))}
                  </div>
                ) : row.packet === draftPacket && row.version === draftVersion ? (
                  <DraftDetails fields={row.fields} />
                ) : row.packet === originalPacket && row.version === originalVersion ? (
                  <div>
                    <p>
                      <strong>English</strong> · {row.fields.english}
                    </p>
                    <p lang="so">
                      <strong>Af Soomaali</strong> · {row.fields.somali}
                    </p>
                    <p>
                      Unverified original pair. Check authorship, privacy, meaning and held-out
                      overlap before any training use.
                    </p>
                  </div>
                ) : pack ? (
                  pack.items.map((item) => {
                    const note = row.fields[item.tag + "-note"];
                    const rated = item.answers.filter(
                      (a) => row.fields[a.code + "-meaning"] || row.fields[a.code + "-fluency"],
                    );
                    if (!note && !rated.length) return null;
                    return (
                      <div key={item.tag} className={styles.answer}>
                        <strong>{item.question}</strong>
                        {item.answers
                          .filter((a) => note || rated.includes(a))
                          .map((a) => (
                            <p key={a.code}>
                              <b>
                                {a.code} ·{" "}
                                {labels[a.code]?.join(", ") ??
                                  (a.code.startsWith("T") ? "Teacher draft" : "Blind answer")}
                              </b>{" "}
                              — {a.text}
                              <br />
                              Meaning {row.fields[a.code + "-meaning"] || "—"} · Naturalness{" "}
                              {row.fields[a.code + "-fluency"] || "—"}
                            </p>
                          ))}
                        {note && <p>Reviewer note · {note}</p>}
                      </div>
                    );
                  })
                ) : (
                  <p>Archived version. Use the original review packet.</p>
                )}
                {row.packet !== reportPacket && (
                  <button onClick={() => download(payload)}>Export private JSON</button>
                )}
              </details>
            );
          })}
          <div className={styles.line}>
            <button disabled={page === 0} onClick={() => go(page - 1)}>
              Previous
            </button>
            <button disabled={!data.more} onClick={() => go(page + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function OriginalTranslation({ t }: { t: (so: string, en: string) => string }) {
  const [english, en] = useState(""),
    [somali, so] = useState("");
  const [permission, allow] = useState(false),
    [future, train] = useState(false);
  const [saving, busy] = useState(false),
    [receipt, done] = useState("");
  const [error, fail] = useState(0);
  const [retry, remember] = useState<Review | null>(null);
  function changed() {
    remember(null);
    fail(0);
  }
  async function send() {
    if (saving || !permission) return;
    const payload: Review = retry ?? {
      schema: "qaamuus-review-1",
      synthetic: false,
      receipt: crypto.randomUUID(),
      packet: originalPacket,
      version: originalVersion,
      fields: { english: english.trim(), somali: somali.trim() },
      consent: { private_review: true, future_training: future },
    };
    busy(true);
    remember(payload);
    fail(0);
    try {
      const res = await fetch("/api/somali-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (
        (res.status === 201 && (await res.json()).receipt === payload.receipt) ||
        (retry && res.status === 409)
      ) {
        done(payload.receipt);
        en("");
        so("");
        allow(false);
        train(false);
        remember(null);
      } else fail(res.status);
    } catch {
      fail(503);
    } finally {
      busy(false);
    }
  }
  if (receipt)
    return (
      <div className={styles.card} role="status">
        <h2>{t("Waad mahadsan tahay!", "Thank you!")}</h2>
        <p>
          {t(
            "Kaydso lambarkan si aad u codsan karto in tarjumaadda la tirtiro.",
            "Keep this receipt to request withdrawal.",
          )}
        </p>
        <code>{receipt}</code>
        <p>
          <Link href="/privacy">{t("Asturnaanta", "Privacy")}</Link>
        </p>
        <button onClick={() => done("")}>{t("Ku dar mid kale", "Add another")}</button>
      </div>
    );
  return (
    <div className={styles.card}>
      <h2>{t("Qor jumlad aad adigu tarjuntay", "Contribute your own translation")}</h2>
      <p>
        {t(
          "Qor jumlad gaaban oo ku saabsan nolol maalmeedka, dabadeed u tarjun Af-Soomaali. Adigu qor labada jumladood. Ha isticmaalin AI, qoraal aad soo guurisay ama xog qofeed.",
          "Write a short everyday sentence and translate it into Somali. Write both yourself. Leave out personal details, copied text and AI output.",
        )}
      </p>
      {(
        [
          ["English", english, en],
          ["Af Soomaali", somali, so],
        ] as const
      ).map(([label, value, set]) => (
        <label key={label}>
          {label} · {value.length}/400
          <textarea
            lang={label === "English" ? "en" : "so"}
            disabled={saving}
            rows={3}
            maxLength={400}
            value={value}
            onChange={(e) => {
              changed();
              set(e.target.value);
            }}
          />
        </label>
      ))}
      <label className={styles.tick}>
        <input
          type="checkbox"
          disabled={saving}
          checked={permission}
          onChange={(e) => {
            changed();
            allow(e.target.checked);
          }}
        />
        {t(
          "Anigaa qoray labada jumladood. Waxaan oggolahay in si gaar ah loo kaydiyo oo loo qiimeeyo.",
          "I wrote both sentences and agree to private storage and review.",
        )}
      </label>
      <label className={styles.tick}>
        <input
          type="checkbox"
          disabled={saving}
          checked={future}
          onChange={(e) => {
            changed();
            train(e.target.checked);
          }}
        />
        {t(
          "Ikhtiyaari. Waxaan oggolahay in labada jumladood loo adeegsado tababarka QaamuusAI marka la hubiyo.",
          "Optional. QaamuusAI may use both sentences for model training after verification.",
        )}
      </label>
      <p>
        <Link href="/privacy">
          {t("Asturnaanta iyo ka noqoshada oggolaanshaha", "Privacy and withdrawal")}
        </Link>
      </p>
      {error !== 0 && (
        <p role="alert">
          {error === 429
            ? t("Sug 15 daqiiqo.", "Try again in 15 minutes.")
            : error === 400
              ? t(
                  "Hubi labada jumladood. Midkiiba hal sadar ku qor.",
                  "Check both sentences. Use one line each.",
                )
              : t(
                  "Dirista lama xaqiijin. Mar kale isku day.",
                  "Submission unconfirmed. Please retry.",
                )}
        </p>
      )}
      <button
        type="button"
        className={styles.primary}
        onClick={send}
        disabled={
          saving ||
          !permission ||
          [english, somali].some((s) => s.trim().length < 2 || !/[a-z]/i.test(s))
        }
      >
        {saving ? t("Waa la dirayaa…", "Sending…") : t("Dir tarjumaadda", "Submit translation")}
      </button>
    </div>
  );
}
