"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";

type Action = { type: "click" | "scroll"; x: number; y: number; delta?: number } | { type: "text"; text: string } | { type: "key"; key: string };
const namedKeys = new Set(["Tab", "Enter", "Escape", "Backspace", "Delete", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);

function position(element: HTMLElement, event: { clientX: number; clientY: number }) {
  const bounds = element.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height };
}

export function BrowserPanel({ id, onInputPending }: { id: string; onInputPending?: (pending: boolean) => void }) {
  const endpoint = "/api/jobs/" + id + "/browser";
  const [frame, setFrame] = useState("");
  const [error, setError] = useState("");
  const [showEntry, setShowEntry] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  const pending = useRef(0);
  const chain = useRef(Promise.resolve());
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const scope = new AbortController();
    controller.current = scope;
    let url = "";
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        if (pending.current) return;
        const response = await fetch(endpoint, { signal: scope.signal, cache: "no-store" });
        if (!response.ok) return;
        const blob = await response.blob();
        if (scope.signal.aborted) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        setFrame(url);
      } catch {
        if (!scope.signal.aborted) setError("Browser connection interrupted.");
      } finally {
        if (!scope.signal.aborted) timer = setTimeout(refresh, 250);
      }
    }
    void refresh();
    return () => { scope.abort(); clearTimeout(timer); if (url) URL.revokeObjectURL(url); };
  }, [endpoint, onInputPending]);

  const send = useCallback((action: Action) => {
    const signal = controller.current?.signal;
    if (!signal || signal.aborted) return;
    pending.current++;
    onInputPending?.(true);
    chain.current = chain.current.then(async () => {
      for (let attempt = 0; !signal.aborted && attempt < 20; attempt++) {
        const response = await fetch(endpoint, { method: "POST", body: JSON.stringify(action), signal });
        if (response.ok) { setError(""); return; }
        if (response.status !== 409 && response.status !== 503) throw new Error("Browser input unavailable.");
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (!signal.aborted) throw new Error("Browser is busy. Try the last action again.");
    }).catch(problem => { if (!signal.aborted) setError(problem.message); }).finally(() => {
      pending.current--;
      if (!signal.aborted && !pending.current) onInputPending?.(false);
    });
  }, [endpoint, onInputPending]);

  useEffect(() => {
    const screen = view.current;
    if (!screen) return;
    let last = 0;
    function scroll(event: WheelEvent) {
      event.preventDefault();
      if (performance.now() - last < 120 || !screen) return;
      last = performance.now();
      send({ type: "scroll", ...position(screen, event), delta: Math.max(-1500, Math.min(event.deltaY, 1500)) });
    }
    screen.addEventListener("wheel", scroll, { passive: false });
    return () => screen.removeEventListener("wheel", scroll);
  }, [send]);

  function click(event: MouseEvent<HTMLDivElement>) {
    event.currentTarget.focus();
    send({ type: "click", ...position(event.currentTarget, event) });
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    const { key, ctrlKey, metaKey, altKey, shiftKey } = event;
    if ((ctrlKey || metaKey) && key.toLowerCase() === "v") return;
    if ((ctrlKey || metaKey) && key.toLowerCase() === "a") {
      event.preventDefault();
      send({ type: "key", key: "Control+a" });
    } else if (namedKeys.has(key) && !altKey && !ctrlKey && !metaKey) {
      event.preventDefault();
      send({ type: "key", key: key === "Tab" && shiftKey ? "Shift+Tab" : key });
    } else if (key.length === 1 && !ctrlKey && !metaKey && !altKey) {
      event.preventDefault();
      send({ type: "text", text: key });
    }
  }

  function submitText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("text");
    if (typeof text === "string" && text) send({ type: "text", text });
    event.currentTarget.reset();
    view.current?.focus();
  }

  return <div className="browser-panel">
    <div className="browser-chrome" aria-hidden="true"><span /><span /><span /></div>
    <div ref={view} className="browser-screen" tabIndex={0} aria-label="Interactive browser. Click inside to type."
      onClick={click} onKeyDown={key}
      onPaste={event => { event.preventDefault(); send({ type: "text", text: event.clipboardData.getData("text").slice(0, 1000) }); }}>
      {frame ? <img src={frame} alt="Current browser screen" draggable={false} /> : <p>Connecting to browser…</p>}
    </div>
    <div className="browser-tools">
      <button type="button" onClick={() => send({ type: "scroll", x: .5, y: .5, delta: -500 })}>Scroll up</button>
      <button type="button" onClick={() => send({ type: "scroll", x: .5, y: .5, delta: 500 })}>Scroll down</button>
      <button type="button" onClick={() => setShowEntry(!showEntry)}>{showEntry ? "Hide text entry" : "Enter text"}</button>
    </div>
    {showEntry && <form className="browser-entry" onSubmit={submitText}>
      <input name="text" type="password" aria-label="Text to send to the focused field" placeholder="Text for the selected field" autoComplete="off" maxLength={1000} required />
      <button type="submit">Send</button>
    </form>}
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}
