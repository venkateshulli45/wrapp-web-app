"use client";

import { useState } from "react";
import { requestOtp, verifyOtp } from "@/app/actions/store";

export function LoginPanel({ nextPath }: { nextPath: string }) {
  const [phone, setPhone] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [error, setError] = useState("");

  async function send(formData: FormData) {
    const result = await requestOtp(formData);
    if (result.error || !result.phone || !result.code) {
      setError(result.error || "Could not send a code.");
      return;
    }
    setPhone(result.phone);
    setDemoCode(result.code);
    setError("");
  }

  async function confirm(formData: FormData) {
    const result = await verifyOtp(formData);
    if (result?.error) setError(result.error);
  }

  return (
    <section className="page" style={{ maxWidth: 480 }}>
      <div className="eyebrow">WRRAP WEAR account</div>
      <h1 className="serif" style={{ fontSize: 42, marginTop: 8 }}>Welcome back.</h1>
      <p className="muted">Continue with your mobile number. SMS is not connected in this demo, so the code is shown here.</p>
      {error ? <div className="notice bad">{error}</div> : null}
      {!phone ? (
        <form action={send}>
          <div className="field">
            <label htmlFor="phone">Mobile number</label>
            <input id="phone" name="phone" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} required placeholder="10-digit mobile" />
          </div>
          <button className="btn solid" type="submit">Continue</button>
        </form>
      ) : (
        <form action={confirm}>
          <input type="hidden" name="phone" value={phone} />
          <input type="hidden" name="next" value={nextPath} />
          <div className="notice">Demo code for +91 {phone}: <b>{demoCode}</b></div>
          <div className="field">
            <label htmlFor="otp">6-digit code</label>
            <input id="otp" name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
          </div>
          <button className="btn solid" type="submit">Verify and continue</button>
        </form>
      )}
    </section>
  );
}
