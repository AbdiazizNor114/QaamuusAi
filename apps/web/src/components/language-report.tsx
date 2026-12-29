"use client";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { freeChatModel } from "@/lib/chat-contract";
import { issues, reportPacket, reportVersion, reportSchema } from "@/lib/language-report";
import css from "./language-report.module.css";
export function LanguageReport(props: { answer: string } | { seed: string; label: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [receipt, setReceipt] = useState("");
  const chat = "answer" in props;
  function close() {
    ref.current?.close();
    setOpen(false);
  }
  return (
    <>
      <button
        type="button"
        className={css.trigger}
        onClick={() => {
          setReceipt("");
          setNotice("");
          setOpen(true);
        }}
      >
        Report a language mistake
      </button>
      {open &&
        createPortal(
          <dialog
            className={css.box}
            aria-label="Report a language mistake"
            ref={(el) => {
              ref.current = el;
              if (el && !el.open) el.showModal();
            }}
            onCancel={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
            onClose={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={close}>
              Close
            </button>
            <h2>Report a language mistake</h2>
            {receipt ? (
              <p role="status">Pending human review. Keep your receipt for withdrawal. {receipt}</p>
            ) : (
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (busy) return;
                  const data = new FormData(e.currentTarget);
                  const excerpt = String(data.get("excerpt") ?? "").trim();
                  if (chat && (!excerpt || !props.answer.includes(excerpt))) {
                    setNotice("Copy a short, exact excerpt from this answer.");
                    return;
                  }
                  const parsed = reportSchema.safeParse({
                    schema: "qaamuus-review-1",
                    synthetic: false,
                    receipt: crypto.randomUUID(),
                    packet: reportPacket,
                    version: reportVersion,
                    consent: {
                      private_review: data.has("review"),
                      future_training: data.has("training"),
                    },
                    fields: {
                      target: chat ? freeChatModel : props.seed,
                      excerpt,
                      issue: data.get("issue"),
                      correction: data.get("correction"),
                      notes: data.get("notes"),
                    },
                  });
                  if (!parsed.success) {
                    setNotice(
                      "Check the text and consent. Remove contact details, links and private information.",
                    );
                    return;
                  }
                  setBusy(true);
                  setNotice("");
                  try {
                    const res = await fetch("/api/somali-reviews", {
                      method: "POST",
                      credentials: "omit",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(parsed.data),
                    });
                    if (res.status === 201) setReceipt(parsed.data.receipt);
                    else
                      setNotice(
                        res.status === 409
                          ? "This report is already pending."
                          : res.status === 429
                            ? "Too many reports. Try again later."
                            : "Could not submit. Check your report and try again.",
                      );
                  } catch {
                    setNotice("Could not submit. Please try again.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <p>
                  {chat ? freeChatModel : props.label} · Private admin review only. Leave out names,
                  contact details and sensitive information.
                </p>
                {chat && (
                  <>
                    <details>
                      <summary>View answer to copy from</summary>
                      <p>{props.answer}</p>
                    </details>
                    <label>
                      Answer excerpt to send
                      <input
                        name="excerpt"
                        required
                        maxLength={240}
                        placeholder="Paste just the affected words"
                      />
                    </label>
                  </>
                )}
                <label>
                  Issue
                  <select name="issue" required defaultValue="">
                    <option disabled value="">
                      Choose one
                    </option>
                    {issues.map((i) => (
                      <option key={i}>{i}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Suggested correction
                  <input name="correction" required maxLength={240} />
                </label>
                <label>
                  Notes (optional)
                  <input name="notes" maxLength={240} />
                </label>
                <label>
                  <input type="checkbox" name="review" required /> I consent to sending these fields
                  and the {chat ? "model version" : "term ID"} for private review. No conversation
                  history is sent.
                </label>
                <label>
                  <input type="checkbox" name="training" /> Optional — I own my correction and allow
                  only that correction to be considered for future training after separate review.
                </label>
                {notice && <p role="alert">{notice}</p>}
                <button type="submit" disabled={busy}>
                  Submit report
                </button>
              </form>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
