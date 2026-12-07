"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDownToLine, Film, LoaderCircle, Play, Plus, Trash2, X } from "lucide-react";
import { ACTIVE_JOB_STATUSES, DELETABLE_JOB_STATUSES, GUIDED_RECORDING_STATUS, GUIDED_STYLE, VIDEO_FORMATS, type VideoFormat } from "../lib/video";
import { RegenerateDialog } from "./regenerate-dialog";
import { BrowserPanel } from "./browser-panel";

type Job = { id: string; url: string; intro?: string; style: string; format?: VideoFormat; status: string; createdAt: string; error?: string };

const titleOf = (job: Job) => job.intro?.trim() || new URL(job.url).hostname;

export default function Dashboard() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const library = useRef<HTMLDialogElement>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [style, setStyle] = useState(GUIDED_STYLE);
  const [auth, setAuth] = useState("none");
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState("");
  const [transition, setTransition] = useState<{ id: string; status: string; message: string } | null>(null);
  const [inputPending, setInputPending] = useState(false);
  const [regenerating, setRegenerating] = useState("");
  const [deleting, setDeleting] = useState("");
  const [error, setError] = useState("");
  const [pollError, setPollError] = useState("");
  const current = jobs.find(job => job.id === selected);
  const guided = style === GUIDED_STYLE;
  const interactive = current?.status === "Waiting for Login" || current?.status === GUIDED_RECORDING_STATUS;
  const active = Boolean(current && ["Queued", ...ACTIVE_JOB_STATUSES].includes(current.status));
  const format = VIDEO_FORMATS[current?.format ?? "landscape"] ?? VIDEO_FORMATS.landscape;
  const video = current ? "/api/jobs/" + current.id + "/video" : "";

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const response = await fetch("/api/jobs", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        setJobs(await response.json());
        setPollError("");
      } catch {
        if (!controller.signal.aborted) setPollError("Could not load your videos. Retrying…");
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 900);
      }
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const dialog = library.current;
    if (libraryOpen && dialog && !dialog.open) dialog.showModal();
    else if (!libraryOpen && dialog?.open) dialog.close();
  }, [libraryOpen]);

  const transitionStatus = jobs.find(job => job.id === transition?.id)?.status;
  useEffect(() => {
    if (!transition) return;
    if (transitionStatus && transitionStatus !== transition.status) {
      setTransition(null);
      return;
    }
    const timer = setTimeout(() => {
      setTransition(null);
      setError("Scatto is still waiting for the browser. Check the status or try the button again.");
    }, 15_000);
    return () => clearTimeout(timer);
  }, [transitionStatus, transition]);

  useEffect(() => { setInputPending(false); }, [current?.id, current?.status]);
  const waiting = transition?.id === current?.id ? transition?.message : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/jobs", { method: "POST", body: new FormData(event.currentTarget) });
      const job = await response.json().catch(() => null);
      if (!response.ok || !job) throw new Error(job?.error || "Scatto could not start the video. Restart Scatto and try again.");
      setJobs(previous => [job, ...previous.filter(item => item.id !== job.id)]);
      setSelected(job.id);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Could not create the video."); }
    finally { setBusy(false); }
  }

  async function act(action: "login" | "recording" | "cancel") {
    if (!current) return;
    const { id } = current;
    setActionBusy(action);
    setError("");
    try {
      const response = await fetch("/api/jobs/" + id + "/" + action, { method: "POST" });
      if (!response.ok) throw new Error("The video state has changed. Check the latest status.");
      if (action === "cancel") {
        setTransition(null);
        setJobs(previous => previous.map(job => job.id === id ? { ...job, status: "Cancelled" } : job));
      } else {
        setTransition({ id, status: current.status, message: action === "login" ? "Saving sign-in and opening the recording…" : "Saving the recording and preparing the voiceover…" });
      }
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Could not update the video."); }
    finally { setActionBusy(""); }
  }

  async function regenerate(form: FormData) {
    const response = await fetch("/api/jobs/" + regenerating + "/regenerate", { method: "POST", body: form });
    const job = await response.json().catch(() => null);
    if (!response.ok || !job) throw new Error(job?.error || "Could not start regeneration.");
    setJobs(previous => [job, ...previous.filter(item => item.id !== job.id)]);
    setSelected(job.id);
    setRegenerating("");
  }

  async function deleteVideo(job: Job) {
    if (!window.confirm("Delete “" + titleOf(job) + "” and its local files?")) return;
    setDeleting(job.id);
    setError("");
    try {
      const response = await fetch("/api/jobs/" + job.id, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || "Could not delete the video.");
      }
      setJobs(previous => previous.filter(item => item.id !== job.id));
      setSelected(previous => previous === job.id ? "" : previous);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Could not delete the video."); }
    finally { setDeleting(""); }
  }

  function newVideo() {
    setSelected("");
    setLibraryOpen(false);
    setStyle(GUIDED_STYLE);
    setAuth("none");
    setError("");
    setFormVersion(previous => previous + 1);
  }

  return <>
    {regenerating && <RegenerateDialog id={regenerating} onClose={() => setRegenerating("")} onSubmit={regenerate} />}
    <header className="shell-header"><div className="shell topbar">
      <a href="/" className="brand"><span className="brand-mark"><Play size={16} fill="currentColor" /></span>Scatto</a>
      <div className="studio-nav">
        <button type="button" className="quiet-button" onClick={newVideo}><Plus size={16} /> New video</button>
        <button type="button" className="quiet-button" aria-expanded={libraryOpen} aria-haspopup="dialog" aria-controls="library" onClick={() => setLibraryOpen(open => !open)}><Film size={16} /> Library</button>
      </div>
    </div></header>
    <main className="shell">
      <div className="hero compact-hero"><h1>{interactive ? "Recording workspace" : "Create a video"}</h1></div>
      {error && <p className="error dashboard-error" role="alert">{error}</p>}
      {pollError && <p className="error dashboard-error" role="status">{pollError}</p>}
      {interactive && current && <section className="panel interactive-workspace">
        <div className="panel-title interactive-heading">
          <div><h2>{current.status === "Waiting for Login" ? "Sign in to your app" : "Record your walkthrough"}</h2>{current.status === GUIDED_RECORDING_STATUS && <p className="muted">Record for up to five minutes.</p>}</div>
          <div className="interactive-actions">
            <button className="quiet-button" disabled={Boolean(actionBusy)} onClick={() => act("cancel")}>Cancel video</button>
            <button className="primary" disabled={Boolean(actionBusy || waiting || inputPending)} onClick={() => act(current.status === "Waiting for Login" ? "login" : "recording")}>
              {actionBusy === "login" || (waiting && current.status === "Waiting for Login") ? "Saving sign-in…" :
                actionBusy === "recording" || waiting ? "Finishing recording…" :
                current.status === "Waiting for Login" ? "Done signing in" : "Finish recording"}
            </button>
          </div>
        </div>
        {waiting ? <p className="action" role="status">{waiting}</p> :
          <BrowserPanel key={current.id + current.status} id={current.id} onInputPending={setInputPending} />}
      </section>}
      <div className="workspace simple-workspace" style={interactive ? { marginTop: 24 } : undefined}>
        <form key={formVersion} className="panel form" onSubmit={submit}>
          <div className="panel-title"><h2>Video setup</h2></div>
          <div className="section fields">
            <label>App URL<input name="url" type="url" placeholder="https://your-app.com" required maxLength={2048} /></label>
            <label>How to capture<select name="style" value={style} onChange={e => setStyle(e.target.value)}>
              <option value={GUIDED_STYLE}>Record my steps</option>
              <option value="Feature Walkthrough">AI walkthrough</option>
              <option value="Marketing Promo">AI marketing promo</option>
            </select></label>
            <label>Video format<select name="format">{Object.entries(VIDEO_FORMATS).map(([id, format]) => <option key={id} value={id}>{format.label}</option>)}</select></label>
            <label>Sign-in<select name="auth" value={auth} onChange={e => setAuth(e.target.value)}>
              <option value="none">No sign-in needed</option>
              <option value="manual">Sign in inside Scatto</option>
              <option value="auto">Use email and password</option>
            </select></label>
            <div className="two" style={auth === "auto" ? undefined : { display: "none" }}><label>Email<input name="email" type="email" autoComplete="off" required={auth === "auto"} disabled={auth !== "auto"} /></label><label>Password<input name="password" type="password" autoComplete="new-password" required={auth === "auto"} disabled={auth !== "auto"} /></label></div>
            <label>Target duration <span className="muted">(optional)</span><input name="targetDuration" placeholder="e.g. 1:00 or 60 seconds" maxLength={40} /><small className="muted">Guided scenes are timed to this length.</small></label>
            <label>Video title <span className="muted">(optional)</span><input name="intro" maxLength={120} placeholder="Appointment Booking" /></label>
            <label>{guided ? "Narration direction (optional)" : "What should the video show?"}<textarea name="description" rows={3} maxLength={2500} required={!guided} placeholder={guided ? "Explain how to book an appointment. Mention that notes are optional." : "Open the Dashboard, then show the booking form."} /></label>
            {guided && <p className="muted">Scatto edits real browser snapshots and animates your actions for the final video. With Gemini configured, control labels, headings, and your direction are sent to Gemini.</p>}
            <details className="video-options"><summary>Video options</summary><div className="fields">

              <div className="two"><label>Title color<input name="color" type="color" defaultValue="#145DA0" /></label><label>Closing title<input name="outro" maxLength={120} placeholder="Thanks for watching" /></label></div>
              <div className="two"><label>Watermark<input type="file" name="logo" accept=".svg,.png,image/png,image/svg+xml" /></label>
                <label>Watermark position<select name="corner"><option value="top-right">Top right</option><option value="top-left">Top left</option><option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option></select></label></div>
            </div></details>
          </div>
          <div className="form-foot">
            {active && <p className="muted">Finish or cancel the selected job before starting another here.</p>}
            <button disabled={busy || active} className="primary" type="submit">{busy && <LoaderCircle className="animate-spin" size={17} />} {guided ? "Start walkthrough" : "Generate video"}</button>
          </div>
        </form>
        <section className="panel">
          <div className="panel-title"><Film size={18} /><h2>{current ? titleOf(current) : "Preview"}</h2>{current && <span className="status" data-status={current.status} role="status">{current.status}</span>}</div>
          {current?.status === "Completed" && current.id !== deleting && <div className="preview" style={{ aspectRatio: format.width + " / " + format.height, maxWidth: format.height > format.width ? 320 : undefined }}><video key={current.id} controls playsInline preload="metadata" src={video} /></div>}
          <div className="action">
            {active && !interactive && <button className="quiet-button" disabled={Boolean(actionBusy)} onClick={() => act("cancel")}>Cancel video</button>}
            {current?.status === "Completed" && <div className="export-actions">
              <a className="primary" href={video + "?download=1"}><ArrowDownToLine size={17} /> Download MP4</a>
              <button type="button" className="quiet-button" onClick={() => setRegenerating(current.id)}>Regenerate</button>
            </div>}
            {current?.status === "Failed" && <p className="error" role="alert">{current.error}</p>}
            {!current && <p className="muted">Your video will appear here.</p>}
          </div>
        </section>
      </div>
      <dialog ref={library} className="panel library-drawer" id="library" aria-labelledby="library-title"
        onCancel={event => { event.preventDefault(); setLibraryOpen(false); }}
        onClick={event => {
          if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) {
            setLibraryOpen(false);
          }
        }}>
        <div className="panel-title"><Film size={18} /><h2 id="library-title">Video library</h2><button className="quiet-button library-close" type="button" aria-label="Close library" onClick={() => setLibraryOpen(false)}><X size={18} /></button></div>
        {jobs.length ? <ul className="jobs">{jobs.map(job => <li key={job.id}>
          <button type="button" onClick={() => { setSelected(job.id); setLibraryOpen(false); setError(""); }} aria-pressed={current?.id === job.id}>
            <span className="job-icon"><Film size={17} /></span>
                        <span className="job-details"><strong>{titleOf(job)}</strong><small>{job.style} · {VIDEO_FORMATS[job.format ?? "landscape"].label}</small></span>
            <span className="job-status status" data-status={job.status}>{job.status}</span>
          </button>
          {DELETABLE_JOB_STATUSES.includes(job.status) && <button type="button" className="delete-video" title="Delete video" aria-label={"Delete " + titleOf(job)} disabled={Boolean(deleting)} onClick={() => deleteVideo(job)}><Trash2 size={17} /></button>}
        </li>)}</ul> : <p className="empty-library">No videos yet.</p>}
      </dialog>
    </main>
  </>;
}
