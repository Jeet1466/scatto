"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { VIDEO_FORMATS } from "../lib/video";

type Options = {
  format: string; intro: string; outro: string; color: string; corner: string;
  hasLogo: boolean; hasScenes: boolean; targetSeconds?: number;
};

export function RegenerateDialog({ id, onClose, onSubmit }: {
  id: string;
  onClose: () => void;
  onSubmit: (form: FormData) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [options, setOptions] = useState<Options | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/jobs/" + id + "/regenerate", { cache: "no-store", signal: controller.signal });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result) throw new Error(result?.error || "Could not load the saved video options.");
        setOptions(result);
      } catch (problem) {
        if (!controller.signal.aborted) setError((problem as Error).message);
      }
    })();
    return () => { controller.abort(); };
  }, [id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try { await onSubmit(new FormData(event.currentTarget)); }
    catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="panel regenerate-dialog" aria-labelledby="regenerate-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="panel-title"><h2 id="regenerate-title">Regenerate video</h2></div>
    <form onSubmit={submit}>
      <div className="section fields">
        <p className="muted">Create a new export from the saved capture.</p>
        {error && <p className="error" role="alert">{error}</p>}
        {!options && !error && <p role="status">Loading saved settings…</p>}
        {options && <fieldset className="fields" disabled={busy}>
          <div className="two">
            <label>Video format<select name="format" defaultValue={options.format}>
              {Object.entries(VIDEO_FORMATS).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
            </select></label>
            <label>Target duration<input name="targetDuration" defaultValue={options.targetSeconds ?? ""} placeholder="Automatic" maxLength={40} /></label>
          </div>
          {!options.hasScenes && <small className="muted">This video uses footage. Its duration is limited to the saved recording.</small>}
          <label>Video title<input name="intro" maxLength={120} defaultValue={options.intro} /></label>
          <label>Closing title<input name="outro" maxLength={120} defaultValue={options.outro} /></label>
          <div className="two">
            <label>Title color<input name="color" type="color" defaultValue={options.color} /></label>
            <label>Watermark position<select name="corner" defaultValue={options.corner}>
              <option value="top-right">Top right</option><option value="top-left">Top left</option>
              <option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option>
            </select></label>
          </div>
          <label>{options.hasLogo ? "Replace watermark" : "Add watermark"}<input type="file" name="logo" accept=".svg,.png,image/png,image/svg+xml" /></label>
          {options.hasLogo && <label className="remove-watermark"><input type="checkbox" name="removeLogo" /> Remove existing watermark</label>}
        </fieldset>}
      </div>
      <div className="form-foot regenerate-actions">
        <button type="button" className="quiet-button" disabled={busy} onClick={onClose}>Close</button>
        <button type="submit" className="primary" disabled={!options || busy}>{busy ? "Preparing export…" : "Regenerate video"}</button>
      </div>
    </form>
  </dialog>;
}
