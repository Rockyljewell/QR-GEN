// Home hero: the scanner itself.
// With a camera it shows the real <qrgen-scanner> element. Without one it draws sample codes
// and decodes each of them with scanImage(), so every result on screen is a real decode.
import type { Barcode } from "qrgen-sdk";
import type { QRGenScannerElement } from "qrgen-sdk/elements";

type Sdk = typeof import("qrgen-sdk");

const root = document.querySelector<HTMLElement>("[data-hero]");
if (root) init(root);

function init(root: HTMLElement): void {
  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const frame = $("[data-hero-frame]");
  const stage = $("[data-hero-stage]");
  const sweep = $("[data-hero-sweep]");
  const scanner = $<QRGenScannerElement>("[data-home-scanner]");
  const samples = [...root.querySelectorAll<HTMLElement>("[data-hero-sample]")];
  const sourceEl = $("[data-hero-source]");
  const metaEl = $("[data-hero-meta]");
  const noteEl = $("[data-hero-note]");
  const stateEl = $("[data-hero-state]");
  const liveEl = $("[data-hero-live]");
  const cameraBtn = $<HTMLButtonElement>("[data-hero-camera]");
  const pauseBtn = $<HTMLButtonElement>("[data-hero-pause]");
  const nextBtn = $<HTMLButtonElement>("[data-hero-next]");
  const fields = new Map([...root.querySelectorAll<HTMLElement>("[data-f]")].map((el) => [el.dataset.f!, el]));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const NOTE = noteEl.textContent ?? "";

  let index = 0;
  let run = 0; // bumped to cancel whatever sample sequence is in flight
  let paused = reduceMotion.matches; // no auto-advance when motion is reduced
  let live = false; // camera on
  let wantCamera = false; // the visitor asked for the camera (or had already allowed it)
  let inView = true;
  let sweeping: Animation | null = null;
  let hitTimer: ReturnType<typeof setTimeout> | undefined;
  let shown = ""; // the camera result currently in the readout

  // ---- SDK, loaded after the page has settled ----
  let sdkPromise: Promise<Sdk> | null = null;
  const loadSdk = () => (sdkPromise ??= import("qrgen-sdk"));
  let warm: Promise<unknown> | null = null;
  // The first decode also downloads and compiles the engine. Do that once, untimed, so the
  // decode time on screen is the decode and not the download.
  const warmUp = (sdk: Sdk, canvas: HTMLCanvasElement) => (warm ??= sdk.scanImage(canvas, { symbologies: "all" }).catch(() => undefined));

  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const animate = () => !reduceMotion.matches;

  // ---- Readout ----
  function setState(text: string, hit = false): void {
    stateEl.textContent = text;
    stateEl.classList.toggle("is-hit", hit);
  }
  /** Type `text` into a field. The full text is in the DOM from the start; only its visibility changes. */
  async function type(name: string, text: string, my: number): Promise<void> {
    const el = fields.get(name)!;
    const typed = document.createElement("span");
    const rest = document.createElement("span");
    rest.className = "u";
    rest.textContent = text;
    el.replaceChildren(typed, rest);
    if (!animate()) {
      typed.textContent = text;
      rest.textContent = "";
      return;
    }
    const step = Math.max(1, Math.ceil(text.length / 26));
    for (let i = 0; i < text.length; i += step) {
      if (my !== run) break;
      typed.textContent = text.slice(0, i + step);
      rest.textContent = text.slice(i + step);
      await wait(16);
    }
    typed.textContent = text;
    rest.textContent = "";
  }
  function clearReadout(): void {
    for (const el of fields.values()) el.textContent = "—";
  }
  function printable(data: string): string {
    const flat = data.replace(/[\u0000-\u001f\u007f]+/g, " · ").trim();
    return flat.length > 120 ? `${flat.slice(0, 120)}… (${data.length} characters)` : flat;
  }
  function describe(sdk: Sdk, b: Barcode): string {
    const p = sdk.parseContent(b.data, { symbology: b.symbology });
    switch (p.type) {
      case "url":
        return "URL";
      case "product":
        return `Product number · GTIN-14 ${p.gtin} · check digit ${p.checksumValid ? "valid" : "invalid"}`;
      case "gs1":
      case "gs1-digital-link":
        return `GS1 · ${p.gs1.elements.map((e) => `${e.title} ${e.date ?? e.value}`).join(" · ")}`;
      case "aamva": {
        const id = sdk.parseAAMVA(b.data);
        return id ? `Driver license (AAMVA) · ${id.fullName} · born ${id.dateOfBirth} · expires ${id.expiryDate}` : "Driver license (AAMVA)";
      }
      case "wifi":
        return `Wi-Fi network · ${p.ssid}`;
      case "email":
        return "Email address";
      case "phone":
        return "Phone number";
      case "sms":
        return "Text message";
      case "geo":
        return "Location";
      case "contact":
        return "Contact card";
      case "event":
        return "Calendar event";
      case "payment":
        return "Payment request";
      default:
        return "Plain text";
    }
  }
  /** Mark a successful decode: the brackets and the state label take the accent. */
  function hit(): void {
    setState("Decoded", true);
    frame.classList.add("is-hit");
    clearTimeout(hitTimer);
    // A drawn sample stays marked until the next one; a camera goes back to reading.
    if (live)
      hitTimer = setTimeout(() => {
        frame.classList.remove("is-hit");
        if (live) setState("Reading");
      }, 900);
  }
  async function report(sdk: Sdk, b: Barcode, time: string, source: string, my: number): Promise<void> {
    hit();
    // Never leave part of the previous result on screen while the new one is typed.
    clearReadout();
    for (const [name, text] of [
      ["symbology", b.symbologyName],
      ["data", printable(b.data)],
      ["parsed", describe(sdk, b)],
      ["time", time],
      ["source", source],
    ] as const) {
      if (my !== run) return;
      await type(name, text, my);
    }
  }

  // ---- Drawn samples ----
  interface Raster {
    canvas: HTMLCanvasElement;
    /** Quiet zone added around the drawing, in canvas pixels. */
    padX: number;
    padY: number;
  }
  const rasters = new Map<number, Promise<Raster>>();
  /** Rasterize the sample's own SVG on white with a quiet zone, so what is decoded is what is on screen. */
  function raster(i: number): Promise<Raster> {
    let hit = rasters.get(i);
    if (!hit) {
      hit = (async () => {
        const svg = samples[i]!.querySelector<SVGSVGElement>("svg.code")!;
        const { width, height } = svg.viewBox.baseVal;
        const scale = Math.max(2, Math.min(8, Math.floor(480 / Math.max(width, height))));
        const padX = 10 * scale;
        const padY = 4 * scale;
        const copy = svg.cloneNode(true) as SVGSVGElement;
        copy.setAttribute("width", String(width * scale));
        copy.setAttribute("height", String(height * scale));
        const img = new Image();
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = width * scale + 2 * padX;
        canvas.height = height * scale + 2 * padY;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, padX, padY, width * scale, height * scale);
        return { canvas, padX, padY };
      })();
      rasters.set(i, hit);
    }
    return hit;
  }
  /** Draw the quadrilateral the decoder reported around the code. */
  function outline(i: number, b: Barcode | null, r?: Raster): void {
    for (const s of samples) s.querySelector("polygon")!.setAttribute("points", "");
    if (!b || !r) return;
    const w = r.canvas.width - 2 * r.padX;
    const h = r.canvas.height - 2 * r.padY;
    const q = b.location;
    let pts = [q.topLeft, q.topRight, q.bottomRight, q.bottomLeft].map((p) => ({ x: p.x - r.padX, y: p.y - r.padY }));
    // Linear codes are located as a line through the bars; give the outline the height of the bars.
    if (Math.hypot(q.bottomLeft.x - q.topLeft.x, q.bottomLeft.y - q.topLeft.y) < 12) {
      pts = [
        { x: pts[0]!.x, y: 0 },
        { x: pts[1]!.x, y: 0 },
        { x: pts[2]!.x, y: h },
        { x: pts[3]!.x, y: h },
      ];
    }
    const pct = (v: number, of: number) => Math.max(0, Math.min(100, (v / of) * 100)).toFixed(2);
    samples[i]!.querySelector("polygon")!.setAttribute("points", pts.map((p) => `${pct(p.x, w)},${pct(p.y, h)}`).join(" "));
  }
  function stopSweep(): void {
    sweeping?.cancel();
    sweeping = null;
    sweep.style.opacity = "0";
  }
  function sweepOnce(): Promise<void> {
    stopSweep();
    if (!animate()) return Promise.resolve();
    sweep.style.opacity = "1";
    sweeping = sweep.animate([{ transform: "translateY(0)" }, { transform: "translateY(100%)" }], { duration: 1200, easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "forwards" });
    return sweeping.finished.then(
      () => undefined,
      () => undefined,
    );
  }
  function sweepForever(): void {
    stopSweep();
    if (!animate()) return;
    sweep.style.opacity = "1";
    sweeping = sweep.animate([{ transform: "translateY(0)" }, { transform: "translateY(100%)" }], { duration: 1600, easing: "cubic-bezier(0.45, 0, 0.55, 1)", direction: "alternate", iterations: Infinity });
  }

  function showSampleChrome(i: number): void {
    samples.forEach((s, j) => (s.hidden = j !== i));
    sourceEl.textContent = `Drawn sample ${i + 1} of ${samples.length}`;
    metaEl.textContent = `${samples[i]!.dataset.name} · ${samples[i]!.dataset.modules} modules`;
  }

  /** Show one sample, sweep the scan line across it and decode it. Resolves true if it ran to the end. */
  async function playSample(i: number): Promise<boolean> {
    const my = ++run;
    showSampleChrome(i);
    outline(i, null);
    frame.classList.remove("is-hit");
    clearTimeout(hitTimer);
    setState("Reading");
    clearReadout();
    const swept = sweepOnce();
    try {
      const [sdk, r] = await Promise.all([loadSdk(), raster(i)]);
      await warmUp(sdk, r.canvas);
      if (my !== run) return false;
      const t0 = performance.now();
      const found = await sdk.scanImage(r.canvas, { symbologies: "all" });
      const ms = performance.now() - t0;
      await swept;
      if (my !== run) return false;
      sweep.style.opacity = "0";
      const b = found[0];
      if (!b) {
        setState("Nothing found");
        clearReadout();
        return true;
      }
      outline(i, b, r);
      await report(sdk, b, `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`, `Drawn sample ${i + 1} of ${samples.length}, decoded on this device`, my);
      return my === run;
    } catch (err) {
      if (my !== run) return false;
      stopSweep();
      setState("Engine unavailable");
      noteEl.textContent = `The decoder could not start: ${err instanceof Error ? err.message : String(err)}`;
      return false;
    }
  }
  async function loop(): Promise<void> {
    for (;;) {
      const finished = await playSample(index);
      if (!finished) return;
      const my = run;
      if (paused) return;
      await wait(3400);
      if (my !== run || paused || live || !inView || document.hidden) return;
      index = (index + 1) % samples.length;
    }
  }
  function startLoop(): void {
    if (live || !inView || document.hidden) return;
    void loop();
  }

  // ---- Camera ----
  function syncControls(): void {
    cameraBtn.textContent = live ? "Stop camera" : "Use my camera";
    pauseBtn.hidden = live || reduceMotion.matches;
    nextBtn.hidden = live;
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(paused));
  }
  let elementsLoaded: Promise<unknown> | null = null;
  async function startCamera(): Promise<void> {
    if (live) return;
    live = true;
    shown = "";
    const my = ++run;
    stopSweep();
    outline(index, null);
    frame.classList.remove("is-hit");
    stage.hidden = true;
    scanner.hidden = false;
    sourceEl.textContent = "Live camera";
    metaEl.textContent = "Starting the camera";
    noteEl.textContent = NOTE;
    setState("Starting");
    syncControls();
    try {
      await (elementsLoaded ??= import("qrgen-sdk/elements"));
      await scanner.start();
      if (my !== run) return;
      const v = scanner.scanner?.video;
      metaEl.textContent = v?.videoWidth ? `Camera · ${v.videoWidth} × ${v.videoHeight}` : "Camera";
      setState("Reading");
      sweepForever();
    } catch (err) {
      cameraFailed(err instanceof Error ? err.message : String(err));
    }
  }
  function stopCamera(resumeLoop = true): void {
    if (!live) return;
    live = false;
    run++;
    stopSweep();
    try {
      scanner.stop();
    } catch {
      // never started
    }
    scanner.hidden = true;
    stage.hidden = false;
    frame.classList.remove("is-hit");
    syncControls();
    showSampleChrome(index);
    if (resumeLoop) startLoop();
  }
  function cameraFailed(message: string): void {
    if (!live) return;
    wantCamera = false;
    stopCamera();
    noteEl.textContent = `No camera (${message.replace(/[.\s]+$/, "")}). Still decoding the drawn samples.`;
  }
  scanner.addEventListener("error", (e) => cameraFailed((e as unknown as CustomEvent<{ message: string }>).detail.message));
  scanner.addEventListener("scan", (e) => {
    if (!live) return;
    const b = (e as CustomEvent<{ barcode: Barcode }>).detail.barcode;
    // A code held in view is reported again every few seconds. Mark the decode, but only
    // retype the readout when the code is a different one.
    const key = `${b.symbology}\n${b.data}`;
    if (key === shown) return hit();
    shown = key;
    const my = ++run;
    const ms = scanner.scanner?.stats.decodeMs;
    void loadSdk().then((sdk) => {
      if (my !== run) return;
      liveEl.textContent = `Decoded ${b.symbologyName}: ${printable(b.data)}`;
      void report(sdk, b, ms ? `${ms.toFixed(1)} ms per frame` : "—", "Camera, decoded on this device", my);
    });
  });

  cameraBtn.addEventListener("click", () => {
    if (live) {
      wantCamera = false;
      stopCamera();
    } else {
      wantCamera = true;
      void startCamera();
    }
  });
  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    syncControls();
    if (paused) return;
    index = (index + 1) % samples.length;
    startLoop();
  });
  nextBtn.addEventListener("click", () => {
    index = (index + 1) % samples.length;
    void loop();
  });
  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) {
      paused = true;
      if (!live) stopSweep();
    }
    syncControls();
  });

  // Nothing runs while the hero is off screen or the tab is hidden, and the camera is released.
  function visibilityChanged(): void {
    const visible = inView && !document.hidden;
    if (!visible) {
      if (live) stopCamera(false);
      else {
        run++;
        stopSweep();
      }
    } else if (wantCamera) void startCamera();
    else if (!paused) startLoop();
  }
  new IntersectionObserver(
    (entries) => {
      const next = entries[entries.length - 1]!.isIntersecting;
      if (next === inView) return;
      inView = next;
      visibilityChanged();
    },
    { threshold: 0.05 },
  ).observe(frame);
  document.addEventListener("visibilitychange", visibilityChanged);

  syncControls();

  // First run: after load and an idle moment, so decoding never competes with first paint.
  const idle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 400));
  const boot = () =>
    idle(async () => {
      // "Camera if allowed": only when this origin already has permission. Never prompt on load.
      try {
        const status = await navigator.permissions.query({ name: "camera" as PermissionName });
        if (status.state === "granted" && inView && !document.hidden) {
          wantCamera = true;
          void startCamera();
          return;
        }
      } catch {
        // Permissions API or the "camera" name is not supported: fall through to the samples.
      }
      void loop();
    });
  if (document.readyState === "complete") boot();
  else addEventListener("load", boot, { once: true });
}
