import { voice } from "./narration";
import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
export const levels = {
  "4-7": "4–7 · Guided",
  "8-11": "8–11 · Independent",
  "12-15": "12–15 · Strategy",
  "16+": "16+ · Detailed",
  "8-15": "8–15 · Original",
};
export const assistance = {
  pictures: "Picture hints",
  audio: "Spoken instructions",
  independent: "Read on my own",
};
export function Listen({ text, auto = false }) {
  const stop = useRef(null);
  const [state, set] = useState("idle");
  const start = useCallback(() => {
    set("playing");
    stop.current = voice(text, (reason) => set(reason || "idle"));
  }, [text]);
  useEffect(() => {
    if (auto) start();
    return () => {
      stop.current?.();
      set("idle");
    };
  }, [start, auto]);
  const on = state === "playing";
  return (
    <>
      <button
        type="button"
        className="sub"
        aria-pressed={on}
        onClick={() => (on ? stop.current?.() : start())}
      >
        {on ? <VolumeX size={18} /> : <Volume2 size={18} />}
        {on ? "Mute" : state === "retry" ? "Tap to play" : "Read aloud"}
      </button>
      {state === "unavailable" && (
        <small role="status">
          Audio unavailable. Check your device’s English voice settings.
        </small>
      )}
    </>
  );
}
export function Password({ value, onChange, creating = false }) {
  const [show, reveal] = useState(false);
  const good =
    Array.from(value).length >= 6 &&
    new TextEncoder().encode(value).length <= 72;
  return (
    <div className="passField">
      <label htmlFor="password">
        {creating ? "Password (6+ characters)" : "Password"}
      </label>
      <div>
        <input
          required
          id="password"
          name="password"
          type={show ? "text" : "password"}
          autoComplete={creating ? "new-password" : "current-password"}
          data-testid={
            creating ? "parent-reg-password" : "parent-login-password"
          }
          minLength={creating ? 6 : undefined}
          value={value}
          onChange={onChange}
        />
        <button className="sub" type="button" onClick={() => reveal(!show)}>
          {show ? "Hide" : "Show"} password
        </button>
      </div>
      {creating && (
        <small role="status">
          {good
            ? "✓ Length looks good."
            : new TextEncoder().encode(value).length > 72
              ? "Shorten your password to 72 bytes."
              : "Use at least 6 characters."}{" "}
          Choose a long, unique passphrase. Save it in your password manager.
          There is no email reset.
        </small>
      )}
    </div>
  );
}
export function Step({
  title,
  step,
  count,
  back,
  next,
  children,
  button = "Continue",
  busy,
  error,
  audio,
  subtitle,
  skip,
}) {
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step, title]);
  return (
    <form
      className="box journey"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) next();
      }}
    >
      <div className="head">
        <span className="tag">
          Step {step} of {count}
        </span>
        <Listen text={title + " " + (subtitle || "")} auto={audio} />
      </div>
      <progress max={count} value={step} aria-label="Progress" />
      <h1 tabIndex={-1} ref={heading}>
        {title}
      </h1>
      {subtitle && <p>{subtitle}</p>}
      {children}
      {error && (
        <p role="alert" className="memo loss">
          {error}
        </p>
      )}
      <button className="act" disabled={busy}>
        {busy ? "Saving…" : button}
      </button>
      <div className="head">
        <button type="button" className="sub" disabled={busy} onClick={back}>
          ← Back
        </button>
        {skip && (
          <button type="button" className="sub" onClick={skip}>
            Skip
          </button>
        )}
      </div>
    </form>
  );
}
