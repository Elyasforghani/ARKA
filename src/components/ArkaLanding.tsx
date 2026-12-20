"use client";

import { useEffect, useRef, useState } from "react";
import landDotsRaw from "@/data/landDots.json";
import {
  ARKA_CLIENTS,
  ARKA_LINKS,
  ARKA_MACHINES,
  ARKA_STATS,
  GLOBE_CONFIG,
  ORDER_STEPS,
  SPECIALIST_CONTACTS,
  type MachineCard,
} from "@/data/arkaContent";
import { buildGlobeGeometry, drawGlobe } from "@/lib/globeRenderer";
import { drawMachineScene } from "@/lib/machineSceneRenderer";

declare global {
  interface Window {
    __recTime?: (t: number) => number;
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function formatStatValue(val: number, decimals: number, suffix: string): string {
  const num =
    decimals > 0
      ? val.toFixed(decimals)
      : Math.round(val)
          .toString()
          .replace(/\B(?=(\d{3})+(?!\d))/g, "\u2009");
  return `${num}${suffix}`;
}

function runGlitchReveal(el: HTMLElement, delayMs: number): Animation {
  const anim = el.animate(
    [
      {
        offset: 0,
        opacity: 0,
        clipPath: "inset(0 100% 0 0)",
        transform: "translateX(-0.05em)",
        textShadow:
          "-0.12em 0 0 rgba(47,99,255,0.8), 0.07em 0 0 rgba(17,17,17,0.25)",
      },
      {
        offset: 0.3,
        opacity: 1,
        clipPath: "inset(0 38% 0 0)",
        transform: "translateX(0.035em)",
        textShadow:
          "0.09em 0 0 rgba(47,99,255,0.65), -0.05em 0 0 rgba(17,17,17,0.3)",
      },
      {
        offset: 0.55,
        opacity: 0.8,
        clipPath: "inset(0)",
        transform: "translateX(-0.018em)",
        textShadow:
          "-0.045em 0 0 rgba(47,99,255,0.55), 0.025em 0 0 rgba(17,17,17,0.2)",
      },
      {
        offset: 0.78,
        opacity: 1,
        clipPath: "inset(0)",
        transform: "translateX(0.008em)",
        textShadow: "0.015em 0 0 rgba(47,99,255,0.35), none",
      },
      {
        offset: 1,
        opacity: 1,
        clipPath: "inset(0)",
        transform: "none",
        textShadow: "none",
      },
    ],
    {
      duration: 900,
      delay: delayMs,
      easing: "steps(14, end)",
      fill: "backwards",
    }
  );
  anim.onfinish = () => el.classList.remove("ent");
  return anim;
}

function runFadeUp(
  el: HTMLElement,
  distancePx: number,
  durationMs: number,
  delayMs: number
): Animation {
  const anim = el.animate(
    [
      { opacity: 0, transform: `translateY(${distancePx}px)` },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: durationMs,
      delay: delayMs,
      easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
      fill: "backwards",
    }
  );
  anim.onfinish = () => el.classList.remove("ent");
  return anim;
}

function MachineIcon({ type }: { type: MachineCard["icon"] }) {
  const common = {
    className: "card-icon",
    viewBox: "0 0 40 40",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (type) {
    case "briquette":
      return (
        <svg {...common}>
          <circle cx="13" cy="20" r="8" />
          <circle cx="27" cy="20" r="8" />
          <circle cx="13" cy="20" r="2.2" />
          <circle cx="27" cy="20" r="2.2" />
          <path d="M16 6h8l-2 6h-4z" />
          <ellipse cx="20" cy="33" rx="4.5" ry="2.5" />
        </svg>
      );
    case "granulator":
      return (
        <svg {...common}>
          <rect x="6" y="10" width="28" height="16" rx="2" />
          <circle cx="14" cy="18" r="3" />
          <circle cx="26" cy="18" r="3" />
          <path d="M10 31h20M14 26l-2 5M26 26l2 5" />
          <circle cx="15" cy="35" r="1.4" />
          <circle cx="20" cy="35" r="1.4" />
          <circle cx="25" cy="35" r="1.4" />
        </svg>
      );
    case "hydraulic":
      return (
        <svg {...common}>
          <path d="M10 6h20v5H10z" />
          <path d="M18 11v8M22 11v8" />
          <rect x="12" y="19" width="16" height="4" />
          <rect x="13" y="25" width="14" height="5" rx="1" />
          <path d="M7 34h26M10 11v23M30 11v23" />
        </svg>
      );
    case "mobile":
      return (
        <svg {...common}>
          <path d="M4 26h28l4-8v8" />
          <rect x="8" y="12" width="16" height="10" rx="1" />
          <path d="M24 16h7l3 4" />
          <circle cx="11" cy="29" r="3.2" />
          <circle cx="21" cy="29" r="3.2" />
          <circle cx="31" cy="29" r="3.2" />
        </svg>
      );
    case "turnkey":
      return (
        <svg {...common}>
          <path d="M10 7h14l6 6v20H10z" />
          <path d="M24 7v6h6" />
          <path d="M15 23l3.5 3.5L26 19" />
          <path d="M15 15h5" />
        </svg>
      );
  }
}

export default function ArkaLanding() {
  const [globePaused, setGlobePaused] = useState(false);
  const globePausedRef = useRef(false);

  const hwrapRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const hfRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLAnchorElement>(null);
  const navRef = useRef<HTMLUListElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const overlineRef = useRef<HTMLParagraphElement>(null);
  const hlLinesRef = useRef<(HTMLSpanElement | null)[]>([]);
  const ledeRef = useRef<HTMLParagraphElement>(null);
  const btnsRef = useRef<HTMLDivElement>(null);
  const globeCanvasRef = useRef<HTMLCanvasElement>(null);
  const hzRef = useRef<HTMLDivElement>(null);

  const phRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const bigLinesRef = useRef<(HTMLSpanElement | null)[]>([]);
  const statItemsRef = useRef<(HTMLLIElement | null)[]>([]);
  const statNumsRef = useRef<(HTMLSpanElement | null)[]>([]);

  const trackRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const sceneCanvasRef = useRef<HTMLCanvasElement>(null);
  const giantRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const spdRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    globePausedRef.current = globePaused;
  }, [globePaused]);

  useEffect(() => {
    const docEl = document.documentElement;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // Register --hl custom property for animated hairlines
    try {
      const cssAny = CSS as unknown as {
        registerProperty?: (def: {
          name: string;
          syntax: string;
          inherits: boolean;
          initialValue: string;
        }) => void;
      };
      cssAny.registerProperty?.({
        name: "--hl",
        syntax: "<number>",
        inherits: false,
        initialValue: "1",
      });
    } catch {
      // Already registered or unsupported
    }

    const geo = buildGlobeGeometry(
      landDotsRaw as number[],
      GLOBE_CONFIG.pins,
      GLOBE_CONFIG.arcs
    );

    const monoFont =
      getComputedStyle(docEl).getPropertyValue("--f-mono").trim() ||
      "ui-monospace, monospace";

    // Layout state updated on resize
    let vw = 1440;
    let vh = 900;
    let uc = 1;
    let uv = 1;
    let u = 1;
    let isPort = false;
    let isLand = false;
    let isHp = false;
    let isSticky = true;
    const A = 2.4;
    let B = 2.0;
    let stripWidth = 2200;
    let lettersWidth = 2400;

    function updateLayout() {
      vw = docEl.clientWidth || 1440;
      vh = docEl.clientHeight || 900;
      isPort = vw <= vh;
      isLand = !isPort && vh < 500;
      isHp = isPort || isLand || vw < 768;
      isSticky = !isPort && !isLand;

      docEl.classList.toggle("m-port", isPort);
      docEl.classList.toggle("m-land", isLand);
      docEl.classList.toggle("m-hp", isHp);
      docEl.classList.toggle("sticky", isSticky);

      uc = isLand
        ? Math.min(vw / 1440, Math.max(vh / 900, 0.6))
        : Math.min(vw / 1440, vh / 900);
      const us = vw / 1440;
      u = isLand
        ? vh / 430
        : isHp
        ? Math.min(vw / 430, 1.4)
        : Math.min(vw / 1440, vh / 960);

      docEl.style.setProperty("--uc", `${uc}px`);
      docEl.style.setProperty("--us", `${us}px`);
      docEl.style.setProperty("--u", `${u}px`);

      // Hero frame centering
      const hf = hfRef.current;
      const hero = heroRef.current;
      const hwrap = hwrapRef.current;
      let heroH = vh;
      if (hf) {
        if (isPort) {
          hf.style.top = "0px";
        } else {
          const topPx = Math.max(0, (vh - 900 * uc) / 2);
          hf.style.top = `${topPx}px`;
        }
      }
      if (isLand && hero && copyRef.current) {
        const copyBottom =
          copyRef.current.offsetTop + copyRef.current.offsetHeight;
        heroH = Math.max(vh, 900 * uc, copyBottom + 28);
        hero.style.height = `${heroH}px`;
      } else if (hero && !isPort) {
        hero.style.height = "";
      }

      if (hwrap) {
        if (isSticky) {
          hwrap.style.height = "165vh";
        } else {
          const measuredHero = hero ? hero.getBoundingClientRect().height : heroH;
          hwrap.style.height = `${Math.max(1.65 * vh, measuredHero + 0.12 * vh)}px`;
        }
      }

      uv = Math.max(vw / 1440, heroH / 900);
      docEl.style.setProperty("--uv", `${uv}px`);

      // Resize globe canvas with DPR capped at 2
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const gc = globeCanvasRef.current;
      if (gc) {
        const gRect = gc.getBoundingClientRect();
        const gw = Math.max(1, Math.round(gRect.width));
        const gh = Math.max(1, Math.round(gRect.height));
        gc.width = Math.round(gw * dpr);
        gc.height = Math.round(gh * dpr);
      }

      // Resize services machine canvas
      const sc = sceneCanvasRef.current;
      if (sc) {
        const sRect = sc.getBoundingClientRect();
        const sw = Math.max(1, Math.round(sRect.width));
        const sh = Math.max(1, Math.round(sRect.height));
        sc.width = Math.round(sw * dpr);
        sc.height = Math.round(sh * dpr);
      }

      // Measure strip and giant letters widths
      if (stripRef.current) {
        stripWidth = stripRef.current.scrollWidth || 2200;
      }
      if (giantRef.current) {
        lettersWidth = giantRef.current.scrollWidth || 2400;
      }

      B = ((stripWidth + 0.45 * vw) / vw) * 1.1;
      if (trackRef.current) {
        trackRef.current.style.height = `${(1 + A + B) * vh}px`;
      }
    }

    updateLayout();
    window.addEventListener("resize", updateLayout);

    // Hero entrance timeline
    let entranceDone = reducedMotion;
    const animations: Animation[] = [];
    if (!reducedMotion) {
      if (logoRef.current) {
        animations.push(runFadeUp(logoRef.current, 8, 700, 0));
      }
      if (navRef.current) {
        const links = navRef.current.querySelectorAll("a");
        links.forEach((a, idx) => {
          animations.push(runFadeUp(a as HTMLElement, 8, 700, 70 + idx * 70));
        });
      }
      if (overlineRef.current) {
        animations.push(runFadeUp(overlineRef.current, 10, 700, 150));
      }
      hlLinesRef.current.forEach((ln, idx) => {
        if (!ln) return;
        const a = runGlitchReveal(ln, 260 + idx * 130);
        if (idx === hlLinesRef.current.length - 1) {
          a.onfinish = () => {
            ln.classList.remove("ent");
            entranceDone = true;
          };
        }
        animations.push(a);
      });
      if (ledeRef.current) {
        animations.push(runFadeUp(ledeRef.current, 14, 800, 900));
      }
      if (btnsRef.current) {
        animations.push(runFadeUp(btnsRef.current, 14, 800, 1040));
      }
    } else {
      // Show final stats immediately
      statNumsRef.current.forEach((el, idx) => {
        if (!el) return;
        const st = ARKA_STATS[idx];
        el.textContent =
          st.staticText ??
          formatStatValue(st.target ?? 0, st.decimals ?? 0, st.suffix ?? "");
      });
    }

    // IntersectionObservers for Stats section
    const observers: IntersectionObserver[] = [];
    const ioOpts: IntersectionObserverInit = {
      threshold: 0,
      rootMargin: "0px 0px -15% 0px",
    };

    if (!reducedMotion) {
      // Photo + intro
      if (phRef.current) {
        const obs = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            phRef.current?.classList.add("in");
            if (introRef.current) {
              runFadeUp(introRef.current, 14, 900, 250);
            }
            obs.disconnect();
          }
        }, ioOpts);
        obs.observe(phRef.current);
        observers.push(obs);
      }

      // 4-line headline
      const firstBig = bigLinesRef.current[0];
      if (firstBig) {
        const obs = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            bigLinesRef.current.forEach((ln, idx) => {
              if (ln) runGlitchReveal(ln, idx * 130);
            });
            obs.disconnect();
          }
        }, ioOpts);
        obs.observe(firstBig);
        observers.push(obs);
      }

      // Individual stats (also immediately settle if user jumps past them)
      const revealStat = (li: HTMLLIElement, idx: number, instant = false) => {
        if (li.dataset.revealed === "1") return;
        li.dataset.revealed = "1";
        const numEl = statNumsRef.current[idx];
        const st = ARKA_STATS[idx];
        if (instant) {
          li.classList.remove("ent");
          if (numEl) {
            numEl.textContent =
              st.staticText ??
              formatStatValue(st.target ?? 0, st.decimals ?? 0, st.suffix ?? "");
          }
          return;
        }
        runFadeUp(li, 12, 700, 0);
        if (numEl) {
          runGlitchReveal(numEl, 60);
          if (st.target !== undefined) {
            const start = performance.now();
            const dur = 1600;
            const tick = (now: number) => {
              const k = clamp01((now - start) / dur);
              const eased = 1 - Math.pow(1 - k, 3);
              numEl.textContent = formatStatValue(
                st.target! * eased,
                st.decimals ?? 0,
                st.suffix ?? ""
              );
              if (k < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }
        }
        if (idx > 0) {
          li.animate([{ "--hl": 0 }, { "--hl": 1 }], {
            duration: 900,
            delay: 60,
            easing: "cubic-bezier(0.7, 0, 0.2, 1)",
            fill: "forwards",
          });
        }
      };

      statItemsRef.current.forEach((li, idx) => {
        if (!li) return;
        const obs = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            revealStat(li, idx);
            obs.disconnect();
          }
        }, ioOpts);
        obs.observe(li);
        observers.push(obs);
      });

      // Fallback: if anchor-jumping skips past any stat/photo/headline, reveal them cleanly
      const onFastScrollCheck = () => {
        if (phRef.current && !phRef.current.classList.contains("in")) {
          if (phRef.current.getBoundingClientRect().top < vh * 0.9) {
            phRef.current.classList.add("in");
            introRef.current?.classList.remove("ent");
          }
        }
        const firstB = bigLinesRef.current[0];
        if (firstB && firstB.classList.contains("ent") && firstB.getBoundingClientRect().top < vh * 0.9) {
          bigLinesRef.current.forEach((ln) => ln?.classList.remove("ent"));
        }
        statItemsRef.current.forEach((li, idx) => {
          if (li && li.dataset.revealed !== "1" && li.getBoundingClientRect().bottom < 0) {
            revealStat(li, idx, true);
          }
        });
      };
      window.addEventListener("scroll", onFastScrollCheck, { passive: true });
      observers.push({ disconnect: () => window.removeEventListener("scroll", onFastScrollCheck) } as IntersectionObserver);
    } else {
      phRef.current?.classList.add("in");
    }

    // Main unified rAF loop
    let rafId = 0;
    const loadTime = performance.now();
    let lastFrameTime = loadTime;
    let globeClockSec = 0;
    let lastScrollY = window.scrollY;
    let smoothSpeed = 0;
    let curQ = 0;
    let recMode = new URLSearchParams(window.location.search).get("rec") === "1";

    function renderFrame(now: number, forcedScrollY?: number, forcedQ?: number) {
      const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const elapsedSec = (now - loadTime) / 1000;
      if (!reducedMotion && !globePausedRef.current) {
        globeClockSec += dt;
      }

      const scrollY = forcedScrollY ?? window.scrollY;
      const hwrapH = hwrapRef.current
        ? hwrapRef.current.getBoundingClientRect().height
        : 1.65 * vh;

      // 1. Horizon glow edge e
      const e = (hwrapH - scrollY) / vh - 0.47;
      const drawnEdge =
        e > 0.12 ? e : -0.03 + 0.15 * Math.exp((e - 0.12) / 0.15);
      const hzOpacity = 1 - easeInOutQuad(clamp01((-0.12 - e) / 0.4));

      const hz = hzRef.current;
      if (hz) {
        if (hzOpacity < 0.002 || e > 1.04) {
          hz.style.display = "none";
        } else {
          hz.style.display = "block";
          hz.style.opacity = hzOpacity.toFixed(4);
          const Rx = Math.max(0.75 * vw, 0.9 * vh);
          const Ry = 0.72 * vh;
          const cy = drawnEdge * vh - Ry;
          hz.style.background = `radial-gradient(${Rx.toFixed(1)}px ${Ry.toFixed(
            1
          )}px at 50% ${cy.toFixed(1)}px, rgba(255,255,255,0) 0px, rgba(238,242,255,0) ${(
            0.985 * Rx
          ).toFixed(1)}px, rgba(214,224,255,0.6) ${Rx.toFixed(
            1
          )}px, #9fb2ff ${(1.06 * Rx).toFixed(1)}px, #5a80ff ${(
            1.14 * Rx
          ).toFixed(1)}px, #2f63ff ${(1.236 * Rx).toFixed(1)}px, #5a80ff ${(
            1.32 * Rx
          ).toFixed(1)}px, #a9bcff ${(1.42 * Rx).toFixed(1)}px, #dfe6ff ${(
            1.53 * Rx
          ).toFixed(1)}px, #ffffff ${(1.65 * Rx).toFixed(1)}px)`;
        }
      }

      // Hero visibility & scroll glitch-out
      const hero = heroRef.current;
      if (hero) {
        if (isSticky && e < -0.06) {
          hero.style.visibility = "hidden";
        } else {
          hero.style.visibility = "visible";
        }
      }

      const k = clamp01((0.95 - e) / 0.42);
      if (copyRef.current) {
        if (e < 1.05 && k > 0) {
          copyRef.current.style.opacity = String(1 - k);
          copyRef.current.style.transform = `translateY(${-5 * k}vh)`;
        } else {
          copyRef.current.style.opacity = "";
          copyRef.current.style.transform = "";
        }
      }

      if (entranceDone) {
        const j =
          k > 0 && k < 1
            ? (((Math.floor(k * 16) * 9301 + 49297) % 233280) / 233280 - 0.5)
            : 0;
        hlLinesRef.current.forEach((ln, idx) => {
          if (!ln) return;
          if (k > 0) {
            const o = j * 0.09 * (idx % 2 === 0 ? 1 : -1);
            ln.style.transform = `translateX(${o}em)`;
            ln.style.textShadow = `${(-1.6 * o).toFixed(
              4
            )}em 0 0 rgba(47,99,255,${(0.7 * k + 0.15).toFixed(
              2
            )}), ${(0.8 * o).toFixed(4)}em 0 0 rgba(17,17,17,0.25)`;
            ln.style.clipPath = `inset(0 ${(k * k * 100).toFixed(2)}% 0 0)`;
          } else {
            ln.style.transform = "";
            ln.style.textShadow = "";
            ln.style.clipPath = "";
          }
        });
      }

      const navFade = 1 - clamp01((0.85 - e) / 0.4);
      if (logoRef.current && (entranceDone || k > 0)) {
        logoRef.current.style.opacity = navFade < 0.999 ? String(navFade) : "";
      }
      if (navRef.current && (entranceDone || k > 0)) {
        navRef.current.style.opacity = navFade < 0.999 ? String(navFade) : "";
      }

      // 2. Globe canvas
      const gc = globeCanvasRef.current;
      if (gc && e >= -0.1) {
        const gCtx = gc.getContext("2d");
        if (gCtx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cw = gc.width / dpr;
          const ch = gc.height / dpr;
          gCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const introAlpha = reducedMotion
            ? 1
            : 1 - Math.pow(1 - clamp01(elapsedSec / 1.1), 3);
          const scrollDim = 0.45 + 0.55 * clamp01(e / 0.7);
          gc.style.opacity = String(scrollDim);

          let cx: number;
          let cy: number;
          let R: number;
          let drawUv: number;
          let labelSize: number;

          if (isPort) {
            const up = (1.25 * cw) / 800;
            const ox = cw - 1440 * up;
            const oy = 16 - 130 * up;
            cx = ox + 1166 * up;
            cy = oy + 530 * up;
            R = 400 * up;
            drawUv = up;
            labelSize = Math.max(9.5, 12.5 * up);
          } else {
            const ox = cw - 1440 * uv;
            const oy = Math.min(0, (ch - 900 * uv) / 2);
            cx = ox + 1166 * uv;
            cy = oy + 530 * uv;
            R = 400 * uv;
            drawUv = uv;
            labelSize = Math.max(10, 12.5 * uv);
          }

          const viewLonDeg =
            GLOBE_CONFIG.startLonDeg -
            globeClockSec * GLOBE_CONFIG.rotationSpeedDegPerSec;

          drawGlobe(gCtx, geo, {
            width: cw,
            height: ch,
            cx,
            cy,
            radius: R,
            uv: drawUv,
            viewLonDeg,
            tiltDeg: GLOBE_CONFIG.tiltDeg,
            elapsedSec: reducedMotion ? 10 : elapsedSec,
            introAlpha,
            labelSizePx: labelSize,
            reducedMotion,
            fontFamily: monoFont,
          });
        }
      }

      // 3. Services / Machines scrubbed scene
      const track = trackRef.current;
      const sc = sceneCanvasRef.current;
      const scene = sceneRef.current;
      if (track && sc && scene) {
        const trackTop = track.offsetTop;
        const targetQ =
          forcedQ !== undefined
            ? forcedQ
            : clamp01((scrollY - trackTop) / Math.max(1, A * vh));
        curQ += (targetQ - curQ) * 0.2;
        if (Math.abs(targetQ - curQ) < 0.0005) curQ = targetQ;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const sw = sc.width / dpr;
        const sh = sc.height / dpr;
        const sCtx = sc.getContext("2d");
        if (sCtx) {
          sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const bandY = drawMachineScene(sCtx, sw, sh, curQ, isHp);
          scene.style.setProperty("--edge-px", `${bandY}px`);
        }

        const settled = targetQ >= 0.94 ? 1 : 0;
        scene.style.setProperty("--ph", String(settled));

        // Horizontal strip & giant letters
        const r = clamp01(
          (scrollY - trackTop - A * vh) / Math.max(1, B * vh)
        );
        const stripX = vw - r * (stripWidth + 0.45 * vw);
        const giantX = vw - r * (lettersWidth + vw);
        if (stripRef.current) {
          stripRef.current.style.transform = `translate3d(${stripX.toFixed(
            1
          )}px, 0, 0)`;
        }
        if (giantRef.current) {
          giantRef.current.style.transform = `translate3d(${giantX.toFixed(
            1
          )}px, 0, 0)`;
        }

        // Per-card cobalt-to-white text sweep
        cardRefs.current.forEach((card) => {
          if (!card) return;
          const left = card.getBoundingClientRect().left;
          const sNorm = Math.max(
            -0.4,
            Math.min(1.6, (0.98 - left / Math.max(1, vw)) / 0.3)
          );
          card.style.setProperty("--s", `${(sNorm * 100).toFixed(1)}%`);
        });

        // Smoothed readout (NN T/H)
        const instant = Math.min(
          99,
          (Math.abs(scrollY - lastScrollY) / dt) / 32
        );
        smoothSpeed += (instant - smoothSpeed) * 0.1;
        lastScrollY = scrollY;
        if (spdRef.current) {
          const val = Math.round(smoothSpeed).toString().padStart(2, "0");
          spdRef.current.textContent = `${val} T/H`;
        }
      }

      if (!recMode) {
        rafId = requestAnimationFrame((n) => renderFrame(n));
      }
    }

    // Recorder hook (?rec=1)
    window.__recTime = (t: number) => {
      recMode = true;
      const track = trackRef.current;
      const trackTop = track ? track.offsetTop : 0;
      const totalDist = (A + B) * vh;
      const uT = clamp01((t - 0.44) / (10.56 - 0.44));
      const eased = easeInOutQuad(uT);
      const y = trackTop + eased * totalDist;
      const q = clamp01((y - trackTop) / Math.max(1, A * vh));
      curQ = q;
      renderFrame(performance.now(), y, q);
      return q;
    };

    if (recMode) {
      renderFrame(performance.now(), 0, 0);
    } else {
      rafId = requestAnimationFrame((n) => renderFrame(n));
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateLayout);
      observers.forEach((o) => o.disconnect());
      animations.forEach((a) => a.cancel());
      delete window.__recTime;
    };
  }, []);

  return (
    <main>
      {/* SECTION 1: GLOBE HERO */}
      <div className="hwrap" ref={hwrapRef}>
        <section className="hero" id="top" ref={heroRef}>
          <div className="hf" ref={hfRef}>
            <a href="#top" className="logo ent" ref={logoRef} aria-label="Arka Machine Home">
              <svg viewBox="0 0 118 30" fill="currentColor" aria-hidden="true">
                {/* Heavy geometric A */}
                <path d="M0 30L10.8 0h9.4L31 30h-9.2l-1.9-5.8h-9L9 30H0zm12.9-12.5h5L15.4 9.2l-2.5 8.3z" />
                {/* Heavy geometric R */}
                <path d="M33.5 0h16.2c6.2 0 10.1 3.5 10.1 9.2 0 4-2 7-5.5 8.2L60.8 30h-9.5l-5.3-11.2h-3.8V30h-8.7V0zm8.7 12h6.1c2.1 0 3.3-1 3.3-2.8s-1.2-2.7-3.3-2.7h-6.1V12z" />
                {/* Heavy geometric K */}
                <path d="M64.2 0h8.7v11.6L82.5 0h10.2L81.4 13.4 93.4 30H82.8l-7.6-11.2-2.3 2.5V30h-8.7V0z" />
                {/* Heavy geometric A */}
                <path d="M90.5 30L101.3 0h9.4l10.8 30h-9.2l-1.9-5.8h-9l-1.9 5.8h-9zm12.9-12.5h5l-2.5-8.3-2.5 8.3z" />
              </svg>
            </a>

            <ul className="vnav" ref={navRef}>
              <li>
                <a href="#about" className="ent">
                  ABOUT
                </a>
              </li>
              <li>
                <a href="#machines" className="ent">
                  MACHINES
                </a>
              </li>
              <li>
                <a href="#contact" className="ent">
                  CONTACT
                </a>
              </li>
            </ul>

            <div className="copy" ref={copyRef}>
              <p className="overline ent" ref={overlineRef}>
                KNOWLEDGE-BASED ENGINEERING
              </p>
              <h1 className="hl" aria-label="Every ton of the line">
                {["EVERY TON", "OF THE", "LINE"].map((line, i) => (
                  <span
                    className="ln ent"
                    key={line}
                    ref={(el) => {
                      hlLinesRef.current[i] = el;
                    }}
                  >
                    {line}
                  </span>
                ))}
              </h1>
              <p className="lede ent" ref={ledeRef}>
                High-pressure briquetting, roller granulation and turnkey steel
                &amp; mining lines, engineered and commissioned as one team.
              </p>
              <div className="btns ent" ref={btnsRef}>
                <a href="#contact" className="btn btn-primary">
                  GET A QUOTE
                </a>
                <a href="#machines" className="btn btn-outline">
                  OUR MACHINES
                </a>
              </div>
            </div>
          </div>

          <div className="gwrap">
            <canvas
              id="globe"
              ref={globeCanvasRef}
              aria-label="Rotating 3D globe showing Arka Machine regional industrial network linking Tehran, Istanbul, and Muscat"
              role="img"
            />
          </div>

          <button
            type="button"
            className="globe-toggle"
            onClick={() => setGlobePaused((p) => !p)}
            aria-label={globePaused ? "Play globe rotation" : "Pause globe rotation"}
          >
            {globePaused ? "Play Globe" : "Pause Globe"}
          </button>
        </section>
      </div>

      {/* CURVED COBALT HORIZON GLOW */}
      <div className="hz" ref={hzRef} aria-hidden="true" />

      {/* SECTION 2: PINNED STATS */}
      <section className="stats" id="about">
        <div className="stats-flex">
          <div className="pin">
            <div className="ph" ref={phRef}>
              <i role="img" aria-label="Top-down aerial view of steel and mineral briquetting industrial plant yard" />
            </div>
            <h2 className="big" aria-label="Engineered for steel. Built to outlast.">
              {["ENGINEERED", "FOR STEEL.", "BUILT TO", "OUTLAST."].map(
                (line, i) => (
                  <span
                    className="ln ent"
                    key={line}
                    ref={(el) => {
                      bigLinesRef.current[i] = el;
                    }}
                  >
                    {line}
                  </span>
                )
              )}
            </h2>
          </div>

          <div className="col">
            <div className="intro ent" ref={introRef}>
              <p>
                With design, fabrication, R&amp;D and commissioning under one
                roof, your briquetting and granulation line performs from day
                one.
              </p>
              <p>
                Trusted by Khuzestan Steel, Mobarakeh Steel and Golgohar, we
                transform industrial dust, mill scale and mineral fines into
                high-value feedstock.
              </p>
              <div className="intro-links">
                <a href="#machines">Our machines</a>
                <a href="#contact">Contact team</a>
              </div>
            </div>

            <ul className="nums">
              {ARKA_STATS.map((st, idx) => (
                <li
                  key={st.id}
                  className="ent"
                  ref={(el) => {
                    statItemsRef.current[idx] = el;
                  }}
                >
                  <span
                    className="n"
                    ref={(el) => {
                      statNumsRef.current[idx] = el;
                    }}
                  >
                    {st.initialText}
                  </span>
                  <span className="c">{st.caption}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="clients-bar">
          <span className="clients-label">Trusted by industry leaders</span>
          <ul className="clients-list">
            {ARKA_CLIENTS.map((client) => (
              <li key={client}>{client}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* SECTION 3: SCRUBBED MACHINES SCROLL SCENE */}
      <section className="track" id="machines" ref={trackRef}>
        <div className="scene" ref={sceneRef}>
          <canvas
            className="scene-canvas"
            ref={sceneCanvasRef}
            aria-label="Scroll-scrubbed illustration of the Arka ARHPB-05 high-pressure briquetting line compressing ore fines into pillow briquettes"
            role="img"
          />

          <div className="giant" ref={giantRef} aria-hidden="true">
            OUR MACHINES
          </div>

          <div className="spd" ref={spdRef} aria-hidden="true">
            00 T/H
          </div>

          <div className="band">
            <div className="strip" ref={stripRef}>
              <div className="lead">
                <h2>
                  EVERYTHING YOUR
                  <br />
                  PLANT NEEDS.
                  <br />
                  <span className="acc">UNDER ONE GROUP.</span>
                </h2>
                <div className="lead-copy">
                  <p>
                    From high-pressure roller presses to dry compaction
                    granulators and turnkey steel-plant lines, we engineer every
                    machine for continuous heavy duty.
                  </p>
                  <p>
                    One accountable engineering partner means rapid delivery,
                    in-house prototyping and 24/7 plant support across every
                    shift.
                  </p>
                </div>
              </div>

              {ARKA_MACHINES.map((card, idx) => (
                <article
                  key={card.id}
                  className="card"
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                >
                  <MachineIcon type={card.icon} />
                  <div className="card-code">{card.code}</div>
                  <h3>
                    <span>{card.titleLines[0]}</span>
                    <span>{card.titleLines[1]}</span>
                  </h3>
                  <p>{card.body}</p>
                </article>
              ))}
            </div>

            <a href="#contact" className="pill">
              Request Catalog &amp; Specs
            </a>
          </div>
        </div>
      </section>

      {/* SECTION 4: ORDER WORKFLOW & DIRECT SPECIALIST CONTACT */}
      <footer className="contact" id="contact">
        <div className="contact-inner">
          <div className="process-row" aria-label="Five-step ordering process">
            {ORDER_STEPS.map((step) => (
              <div className="process-step" key={step.num}>
                <span className="process-num">{step.num}</span>
                <span className="process-label">{step.label}</span>
              </div>
            ))}
          </div>

          <div className="contact-grid">
            <div className="contact-head">
              <h2>
                START YOUR
                <br />
                <span>PRODUCTION LINE.</span>
              </h2>
              <p>
                Speak directly with Arka Machine engineering leads for
                feasibility, material testing, site visits and custom machine
                quotations.
              </p>
              <div className="contact-actions">
                <a
                  href={ARKA_LINKS.englishSite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  ARKA ENGLISH SITE
                </a>
                <a
                  href={ARKA_LINKS.mainSite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                  style={{ borderColor: "rgba(255,255,255,0.45)", color: "#fff" }}
                >
                  {ARKA_LINKS.catalogNote}
                </a>
              </div>
            </div>

            <div className="specialists">
              {SPECIALIST_CONTACTS.map((sp) => (
                <a href={sp.telHref} className="spec-card" key={sp.name}>
                  <span className="spec-disc">{sp.discipline}</span>
                  <span className="spec-name">{sp.name}</span>
                  <span className="spec-phone">{sp.phone}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="footer-bottom">
            <span>© 2026 Arka Machine Industrial Equipment</span>
            <a href="#top">Back to top ↑</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
