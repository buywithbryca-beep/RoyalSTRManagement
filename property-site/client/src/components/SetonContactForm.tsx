import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";
import "./SetonContactForm.css";

type PendingSubmission = { fingerprint: string; requestId: string };
export default function SetonContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "success" | "error">(
    "idle"
  );
  const [feedback, setFeedback] = useState("");
  const [smsConsent, setSmsConsent] = useState(false);
  const pending = useRef<PendingSubmission | null>(null);
  const busy = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);
  const url = import.meta.env.VITE_SUPABASE_URL;
  const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const configured = Boolean(url && publicKey);
  function show(message: string, next: "success" | "error") {
    setState(next);
    setFeedback(message);
    requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy.current || !form.reportValidity()) return;
    if (!configured) {
      show(
        "The form is temporarily unavailable. Please email us using the address alongside it.",
        "error"
      );
      return;
    }
    const fields = new FormData(form);
    const payload = {
      name: String(fields.get("name") || "").trim(),
      email: String(fields.get("email") || "")
        .trim()
        .toLowerCase(),
      phone: String(fields.get("phone") || "").trim(),
      message: String(fields.get("message") || "").trim(),
      consent: fields.get("consent") === "on",
      smsConsent: fields.get("smsConsent") === "on",
      website: String(fields.get("website") || ""),
    };
    if (!payload.name || !payload.message) {
      show("Please enter your name and a message, not just spaces.", "error");
      return;
    }
    if (
      payload.phone &&
      (!/^[+\d().\s-]+$/.test(payload.phone) ||
        payload.phone.replace(/\D/g, "").length < 7 ||
        payload.phone.replace(/\D/g, "").length > 15)
    ) {
      show(
        "Please enter a valid phone number, including your country code if outside Canada or the US.",
        "error"
      );
      return;
    }
    const fingerprint = JSON.stringify(payload);
    if (!pending.current || pending.current.fingerprint !== fingerprint) {
      pending.current = { fingerprint, requestId: crypto.randomUUID() };
    }
    busy.current = true;
    setState("sending");
    setFeedback("Sending your enquiry securely…");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(`${url}/functions/v1/seton-contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: publicKey! },
        body: JSON.stringify({
          ...payload,
          requestId: pending.current.requestId,
        }),
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.ok === true) {
        form.reset();
        setSmsConsent(false);
        pending.current = null;
        show(
          "Thank you. Your enquiry has been sent to RoyalSTR. We’ll reply to the email address you provided.",
          "success"
        );
      } else if (response.status === 429) {
        show(
          "A few enquiries have arrived together. Please try again in 15 minutes, or email us directly. Your details are still here.",
          "error"
        );
      } else if (response.status === 400 || response.status === 422) {
        show(
          "Please check your contact details, message and permission, then try again. Your details are still here.",
          "error"
        );
      } else {
        show(
          "We couldn’t confirm that your email notification was sent. Your details are still here. Please wait a minute and retry, or email us directly.",
          "error"
        );
      }
    } catch {
      show(
        "We couldn’t confirm sending. Please check your connection, wait a minute and try again, or email us directly. Your details are still here.",
        "error"
      );
    } finally {
      clearTimeout(timeout);
      busy.current = false;
      setState(previous => (previous === "sending" ? "idle" : previous));
    }
  }
  return (
    <section
      id="contact"
      className="ss-chapter ss-contact"
      aria-labelledby="ss-contact-heading"
    >
      <div className="ss-stamp">
        <span>07</span>
        <span>LET’S CONNECT</span>
        <span aria-hidden="true">+</span>
      </div>
      <div className="ss-contact-grid">
        <div className="ss-contact-copy">
          <span className="ss-kicker">A QUESTION. AN IDEA. A NEXT STEP.</span>
          <h2 id="ss-contact-heading">
            LET’S START
            <br />
            <em>A CONVERSATION</em>
          </h2>
          <p>
            Ask about Seton, the investor edition or how RoyalSTR can help with
            your property. Send us a note and we’ll be in touch.
          </p>
          <a
            className="ss-text-link ss-contact-email"
            href="mailto:tenouttaten.ca@gmail.com"
          >
            tenouttaten.ca@gmail.com{" "}
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
          <p className="ss-contact-small">
            Prefer a text back? Leave your number and choose the text permission
            below. Your email is still required so we can respond either way.
          </p>
        </div>
        <form
          onSubmit={submit}
          className="ss-contact-form"
          aria-busy={state === "sending"}
          aria-describedby="ss-contact-privacy ss-contact-status"
        >
          <fieldset disabled={state === "sending"}>
            <legend className="sr-only">Your enquiry to RoyalSTR</legend>
            <div className="ss-contact-fields">
              <label htmlFor="ss-contact-name">
                Your name *
                <input
                  id="ss-contact-name"
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={100}
                />
              </label>
              <label htmlFor="ss-contact-email">
                Email *
                <input
                  id="ss-contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </label>
              <label htmlFor="ss-contact-phone" className="ss-contact-wide">
                {smsConsent ? "Phone * (for a text reply)" : "Phone (optional)"}
                <input
                  id="ss-contact-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={40}
                  placeholder="e.g. +1 403 555 0123"
                  required={smsConsent}
                  aria-describedby="ss-contact-phone-help"
                />
                <span id="ss-contact-phone-help" className="ss-contact-help">
                  Include your country code if outside Canada or the US.
                </span>
              </label>
              <label htmlFor="ss-contact-message" className="ss-contact-wide">
                Your message *
                <textarea
                  id="ss-contact-message"
                  name="message"
                  rows={5}
                  required
                  minLength={1}
                  maxLength={3000}
                  placeholder="Tell us what you have in mind."
                />
              </label>
            </div>
            <div className="ss-contact-trap" aria-hidden="true">
              <label htmlFor="ss-contact-website">
                Leave this blank
                <input
                  id="ss-contact-website"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                />
              </label>
            </div>
            <label className="ss-contact-check" htmlFor="ss-contact-consent">
              <input
                id="ss-contact-consent"
                name="consent"
                type="checkbox"
                required
              />
              <span>
                I agree that RoyalSTR may use these details to respond to this
                enquiry. <span aria-hidden="true">*</span>
              </span>
            </label>
            <label className="ss-contact-check" htmlFor="ss-contact-sms">
              <input
                id="ss-contact-sms"
                name="smsConsent"
                type="checkbox"
                checked={smsConsent}
                onChange={event => setSmsConsent(event.target.checked)}
              />
              <span>
                You may also text me about this enquiry at the number I’ve
                provided. Optional; not a condition of sending. Message and data
                rates may apply. Tell us to stop at any time.
              </span>
            </label>
            <p id="ss-contact-privacy" className="ss-contact-small">
              Your enquiry is stored securely with our approved Supabase service
              and emailed to our team through Resend. No newsletter signup.
              Fields marked * are required.
            </p>
            <button
              className="ss-button ss-coral ss-contact-submit"
              type="submit"
              disabled={!configured || state === "sending"}
            >
              {state === "sending" ? (
                <>
                  <Loader2
                    size={18}
                    className="ss-contact-spinner"
                    aria-hidden="true"
                  />
                  Sending your enquiry…
                </>
              ) : (
                <>
                  Send your enquiry
                  <ArrowUpRight size={19} aria-hidden="true" />
                </>
              )}
            </button>
          </fieldset>
          <p
            id="ss-contact-status"
            ref={status}
            tabIndex={-1}
            className={`ss-contact-status ss-contact-status-${state}`}
            role={state === "error" ? "alert" : "status"}
            aria-live="polite"
          >
            {state === "success" && <Check size={19} aria-hidden="true" />}
            {feedback ||
              (!configured
                ? "The form is temporarily unavailable. Please email us directly."
                : "")}
          </p>
        </form>
      </div>
    </section>
  );
}
