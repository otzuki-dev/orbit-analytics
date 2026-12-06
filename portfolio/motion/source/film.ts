export type Caption = { start: number; end: number; kicker: string; title: string; sub: string };

export type FilmConfig = {
  variant: "wide" | "tall";
  introEnd?: number;
  outro?: { start: number; end: number };
  captions?: Caption[];
  fadeIn?: [number, number];
  fadeOut?: [number, number];
  wipe?: { start: number; end: number; image: string; x: number; y: number };
  freezeDecor?: boolean;
};

export const FILM_MARK = `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
  <circle cx="20" cy="20" r="13" stroke="currentColor" stroke-width="1.4" opacity=".38"/>
  <ellipse cx="20" cy="20" rx="19" ry="7.5" stroke="currentColor" stroke-width="1.4" transform="rotate(-28 20 20)" opacity=".72"/>
  <circle cx="20" cy="20" r="4.2" fill="currentColor"/>
  <circle cx="34" cy="11" r="2.4" fill="currentColor"/>
</svg>`;

export const FILM_CSS = `
#film-layer, #film-layer * { box-sizing: border-box; }
#film-layer {
  position: fixed; inset: 0; z-index: 2147483000; pointer-events: none;
  color: #f8fafc; font-family: "Geist", "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
}
#film-layer .mono { font-family: "JetBrains Mono", ui-monospace, monospace; }
#film-layer .scrim {
  position: absolute; inset: 0; opacity: 0;
  background:
    linear-gradient(0deg, rgba(4, 8, 16, .88) 0%, rgba(4, 8, 16, .42) 22%, transparent 46%),
    linear-gradient(90deg, rgba(4, 8, 16, .34), transparent 42%);
}
#film-layer.wide .scrim { background: linear-gradient(0deg, rgba(4, 8, 16, .78) 0%, rgba(4, 8, 16, .28) 20%, transparent 40%); }
#film-layer .cap {
  position: absolute; left: 60px; bottom: 52px; display: flex; gap: 18px; align-items: stretch;
  width: 760px; padding: 22px 28px 22px 20px; opacity: 0;
  border: 1px solid rgba(255, 255, 255, .11); border-radius: 16px;
  background: linear-gradient(120deg, rgba(12, 18, 33, .94), rgba(10, 15, 27, .76));
  box-shadow: 0 34px 90px -24px rgba(0, 0, 0, .9), inset 0 1px 0 rgba(255, 255, 255, .05);
  backdrop-filter: blur(18px) saturate(1.1);
}
#film-layer .cap .rule {
  width: 2px; flex: 0 0 2px; border-radius: 2px; transform-origin: top;
  background: linear-gradient(180deg, #818cf8, #4edea3);
}
#film-layer .cap .kicker {
  margin: 0; font-family: "JetBrains Mono", monospace; font-size: 10px; font-weight: 500;
  letter-spacing: .24em; text-transform: uppercase; color: #a5b4fc;
}
#film-layer .cap .title {
  margin: 9px 0 0; font-size: 31px; line-height: 1.08; font-weight: 600;
  letter-spacing: -.025em; color: #fff;
}
#film-layer .cap .sub {
  margin: 8px 0 0; font-family: "Hanken Grotesk", sans-serif; font-size: 14.5px; line-height: 1.45;
  color: #a9b5c9;
}
#film-layer.wide .cap .title { white-space: nowrap; }
#film-layer .fade { position: absolute; inset: 0; background: #060a12; opacity: 0; }
#film-layer .wipe { position: absolute; inset: 0; background-size: 100% 100%; background-position: center; }

#film-layer .intro, #film-layer .outro {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  text-align: center; background: #060a12;
}
#film-layer .intro::before, #film-layer .outro::before {
  content: ""; position: absolute; inset: 0;
  background:
    radial-gradient(760px 560px at 50% 38%, rgba(129, 140, 248, .16), transparent 65%),
    radial-gradient(560px 420px at 66% 64%, rgba(78, 222, 163, .09), transparent 70%);
}
#film-layer .intro .orbitring {
  position: absolute; width: 720px; height: 720px; border-radius: 50%;
  border: 1px solid rgba(129, 140, 248, .13);
  box-shadow: 0 0 120px rgba(129, 140, 248, .06) inset;
}
#film-layer .intro .orbitring::after {
  content: ""; position: absolute; inset: 78px; border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, .045);
}
#film-layer .intro-inner, #film-layer .outro-inner { position: relative; display: flex; flex-direction: column; align-items: center; }
#film-layer .fl-mark { color: #bdc2ff; filter: drop-shadow(0 0 26px rgba(129, 140, 248, .35)); }
#film-layer .intro .fl-mark { width: 88px; height: 88px; margin-bottom: 24px; }
#film-layer .word {
  font-size: 136px; line-height: .9; font-weight: 600; letter-spacing: .18em;
  padding-left: .18em; color: #fff; text-shadow: 0 0 70px rgba(129, 140, 248, .24); opacity: 0;
}
#film-layer .introline { width: 150px; height: 1px; margin: 30px 0 24px; background: linear-gradient(90deg, transparent, #818cf8, #4edea3, transparent); transform: scaleX(0); }
#film-layer .introkicker { font-family: "JetBrains Mono", monospace; font-size: 11px; letter-spacing: .32em; text-transform: uppercase; color: #a5b4fc; opacity: 0; }
#film-layer .introtag { margin-top: 16px; font-family: "Hanken Grotesk", sans-serif; font-size: 21px; letter-spacing: .01em; color: #d5dcee; opacity: 0; }
#film-layer .introby { margin-top: 34px; font-family: "JetBrains Mono", monospace; font-size: 10px; letter-spacing: .2em; text-transform: uppercase; color: #7f8ba3; opacity: 0; }
#film-layer .introby b { color: #c7cede; font-weight: 500; }

#film-layer .outro .fl-mark { width: 62px; height: 62px; margin-bottom: 26px; }
#film-layer .outrokicker { font-family: "JetBrains Mono", monospace; font-size: 10px; letter-spacing: .28em; text-transform: uppercase; color: #a5b4fc; }
#film-layer .outro h2 { margin: 20px 0 0; font-size: 84px; line-height: 1.01; font-weight: 600; letter-spacing: -.045em; color: #fff; }
#film-layer .outro h2 span { display: block; background: linear-gradient(92deg, #bdc2ff, #818cf8 42%, #4edea3); -webkit-background-clip: text; background-clip: text; color: transparent; }
#film-layer .outroline { width: 1px; height: 54px; margin: 28px 0 24px; background: linear-gradient(180deg, transparent, rgba(255,255,255,.24), transparent); transform: scaleY(0); }
#film-layer .stats { display: flex; align-items: center; gap: 30px; }
#film-layer .stat { display: flex; align-items: baseline; gap: 8px; opacity: 0; }
#film-layer .stat b { font-family: "JetBrains Mono", monospace; font-size: 26px; font-weight: 500; color: #fff; }
#film-layer .stat span { font-family: "JetBrains Mono", monospace; font-size: 10px; letter-spacing: .18em; text-transform: uppercase; color: #8e9ab0; }
#film-layer .statsep { width: 1px; height: 20px; background: rgba(255, 255, 255, .12); }
#film-layer .outroby { margin-top: 34px; font-family: "JetBrains Mono", monospace; font-size: 10px; letter-spacing: .2em; text-transform: uppercase; color: #818da4; }
#film-layer .outroby b { color: #d5dcee; font-weight: 500; }
#film-layer .outrofoot { margin-top: 12px; font-family: "JetBrains Mono", monospace; font-size: 9px; letter-spacing: .22em; text-transform: uppercase; color: #5c6780; }

#film-layer.tall .cap {
  left: 48px; right: 48px; bottom: 84px; width: auto; padding: 26px 28px 26px 22px; border-radius: 18px;
}
#film-layer.tall .cap .kicker { font-size: 11px; letter-spacing: .26em; }
#film-layer.tall .cap .title { font-size: 42px; white-space: normal; }
#film-layer.tall .cap .sub { font-size: 18px; }
#film-layer.tall .intro .fl-mark { width: 110px; height: 110px; margin-bottom: 34px; }
#film-layer.tall .word { font-size: 168px; letter-spacing: .16em; padding-left: .16em; }
#film-layer.tall .introline { margin: 44px 0 30px; width: 200px; }
#film-layer.tall .introkicker { font-size: 13px; letter-spacing: .34em; }
#film-layer.tall .introtag { font-size: 29px; margin-top: 20px; }
#film-layer.tall .introby { font-size: 12px; margin-top: 54px; }
#film-layer.tall .intro .orbitring { width: 900px; height: 900px; }
#film-layer.tall .outro .fl-mark { width: 84px; height: 84px; margin-bottom: 34px; }
#film-layer.tall .outro h2 { font-size: 108px; margin-top: 26px; }
#film-layer.tall .outroline { height: 70px; margin: 40px 0 32px; }
#film-layer.tall .stats { gap: 26px; flex-direction: row; }
#film-layer.tall .statsep { display: block; }
#film-layer.tall .stat b { font-size: 32px; }
#film-layer.tall .stat span { font-size: 12px; }
#film-layer.tall .outroby { margin-top: 56px; font-size: 12px; }
#film-layer.tall .outrofoot { font-size: 10px; margin-top: 16px; }
`;

export function installFilm(input: { cfg: FilmConfig; css: string; mark: string }) {
  const { cfg, css, mark } = input;
  const old = document.getElementById("film-layer");
  if (old) old.remove();

  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  const layer = document.createElement("div");
  layer.id = "film-layer";
  layer.className = cfg.variant;

  const scrim = `<div class="scrim"></div>`;
  const fade = `<div class="fade"></div>`;
  const wipe = cfg.wipe ? `<div class="wipe" style="background-image:url('${cfg.wipe.image}')"></div>` : "";
  const cap = `<div class="cap"><span class="rule"></span><div><p class="kicker"></p><p class="title"></p><p class="sub"></p></div></div>`;

  const intro = cfg.introEnd
    ? `<div class="intro">
        <div class="orbitring"></div>
        <div class="intro-inner">
          <div class="fl-mark">${mark}</div>
          <div class="word">ORBIT</div>
          <div class="introline"></div>
          <div class="introkicker">Telemetry &amp; revenue analytics</div>
          <div class="introtag">Every signal, one orbit.</div>
          <div class="introby">A concept by <b>OTZUKI</b> &nbsp;·&nbsp; Demo data</div>
        </div>
      </div>`
    : "";

  const outro = cfg.outro
    ? `<div class="outro">
        <div class="orbitring" style="position:absolute;width:900px;height:900px;border-radius:50%;border:1px solid rgba(129,140,248,.10)"></div>
        <div class="outro-inner">
          <div class="fl-mark">${mark}</div>
          <div class="outrokicker">Concept &nbsp;·&nbsp; Demo data</div>
          <h2><span class="l1">Seven modules.</span><span class="l2">One orbit.</span></h2>
          <div class="outroline"></div>
          <div class="stats">
            <div class="stat"><b>7</b><span>modules</span></div>
            <div class="statsep"></div>
            <div class="stat"><b>2</b><span>themes</span></div>
            <div class="statsep"></div>
            <div class="stat"><b>0</b><span>chart libraries</span></div>
          </div>
          <div class="outroby">Interface &amp; motion by <b>OTZUKI</b></div>
          <div class="outrofoot">Not a commercial product &nbsp;·&nbsp; All data is fictional</div>
        </div>
      </div>`
    : "";

  layer.innerHTML = scrim + wipe + cap + intro + outro + fade;
  document.body.appendChild(layer);

  const $ = (sel: string) => layer.querySelector(sel) as HTMLElement | null;
  const els = {
    scrim: $(".scrim"), cap: $(".cap"), kicker: $(".cap .kicker"), title: $(".cap .title"),
    sub: $(".cap .sub"), rule: $(".cap .rule"), fade: $(".fade"), wipe: $(".wipe"),
    intro: $(".intro"), outro: $(".outro"),
  };

  const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
  const smooth = (a: number, b: number, x: number) => {
    const p = clamp01((x - a) / (b - a));
    return p * p * (3 - 2 * p);
  };
  const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
  let lastKey = "";

  (window as any).__film = (t: number) => {
    if (els.intro) {
      const inOpacity = 1 - smooth(cfg.introEnd! - 0.95, cfg.introEnd!, t);
      els.intro.style.opacity = String(inOpacity);
      els.intro.style.visibility = t >= cfg.introEnd! ? "hidden" : "visible";
      const mark = els.intro.querySelector(".fl-mark") as HTMLElement;
      mark.style.transform = `rotate(${(t * 13).toFixed(2)}deg) scale(${(0.86 + 0.14 * easeOut(t / 1.2)).toFixed(3)})`;
      mark.style.opacity = String(easeOut(t / 0.8));
      const word = els.intro.querySelector(".word") as HTMLElement;
      const wp = easeOut((t - 0.32) / 1.15);
      word.style.opacity = String(wp);
      word.style.letterSpacing = `${(0.38 - 0.2 * wp).toFixed(4)}em`;
      word.style.transform = `translateY(${((1 - wp) * 16).toFixed(2)}px)`;
      const line = els.intro.querySelector(".introline") as HTMLElement;
      line.style.transform = `scaleX(${easeOut((t - 0.95) / 0.8).toFixed(3)})`;
      (els.intro.querySelector(".introkicker") as HTMLElement).style.opacity = String(easeOut((t - 1.1) / 0.7));
      (els.intro.querySelector(".introtag") as HTMLElement).style.opacity = String(easeOut((t - 1.45) / 0.7));
      (els.intro.querySelector(".introby") as HTMLElement).style.opacity = String(easeOut((t - 1.85) / 0.7));
    }

    if (els.outro && cfg.outro) {
      const start = cfg.outro.start;
      const op = start <= 0 ? 1 : smooth(start, start + 0.45, t);
      els.outro.style.opacity = String(op);
      els.outro.style.visibility = t < start ? "hidden" : "visible";
      const line1 = els.outro.querySelector(".l1") as HTMLElement;
      const line2 = els.outro.querySelector(".l2") as HTMLElement;
      const p1 = easeOut((t - start - 0.35) / 0.8);
      const p2 = easeOut((t - start - 0.55) / 0.8);
      line1.style.opacity = String(p1);
      line1.style.transform = `translateY(${((1 - p1) * 26).toFixed(2)}px)`;
      line2.style.opacity = String(p2);
      line2.style.transform = `translateY(${((1 - p2) * 26).toFixed(2)}px)`;
      const mark = els.outro.querySelector(".fl-mark") as HTMLElement;
      const mp = easeOut((t - start - 0.15) / 0.7);
      mark.style.opacity = String(mp);
      mark.style.transform = `scale(${(0.9 + 0.1 * mp).toFixed(3)})`;
      (els.outro.querySelector(".outrokicker") as HTMLElement).style.opacity = String(easeOut((t - start - 0.3) / 0.7));
      (els.outro.querySelector(".outroline") as HTMLElement).style.transform = `scaleY(${easeOut((t - start - 0.9) / 0.6).toFixed(3)})`;
      const stats = els.outro.querySelectorAll(".stat");
      stats.forEach((el, i) => {
        const p = easeOut((t - start - 1.1 - i * 0.14) / 0.6);
        (el as HTMLElement).style.opacity = String(p);
        (el as HTMLElement).style.transform = `translateY(${((1 - p) * 12).toFixed(2)}px)`;
      });
      (els.outro.querySelector(".outroby") as HTMLElement).style.opacity = String(easeOut((t - start - 1.65) / 0.6));
      (els.outro.querySelector(".outrofoot") as HTMLElement).style.opacity = String(easeOut((t - start - 1.85) / 0.6));
    }

    let active: Caption | null = null;
    if (cfg.captions) {
      for (const c of cfg.captions) if (t >= c.start && t <= c.end) active = c;
    }
    if (active && els.cap) {
      const key = active.kicker + active.title;
      if (key !== lastKey) {
        lastKey = key;
        els.kicker!.textContent = active.kicker;
        els.title!.textContent = active.title;
        els.sub!.textContent = active.sub;
      }
      const inP = easeOut((t - active.start) / 0.55);
      const outP = clamp01((active.end - t) / 0.42);
      const op = Math.min(inP, outP);
      els.cap.style.opacity = String(op);
      els.cap.style.transform = `translateY(${((1 - inP) * 16).toFixed(2)}px)`;
      els.title!.style.clipPath = `inset(0 ${((1 - inP) * 100).toFixed(1)}% 0 0)`;
      els.sub!.style.opacity = String(easeOut((t - active.start - 0.22) / 0.45) * outP);
      els.rule!.style.transform = `scaleY(${inP.toFixed(3)})`;
      els.scrim!.style.opacity = String(op * 0.92);
    } else if (els.cap) {
      els.cap.style.opacity = "0";
      els.scrim!.style.opacity = "0";
    }

    if (els.wipe && cfg.wipe) {
      const p = clamp01((t - cfg.wipe.start) / (cfg.wipe.end - cfg.wipe.start));
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const maxR = Math.ceil(Math.max(
        Math.hypot(cfg.wipe.x, cfg.wipe.y),
        Math.hypot(innerWidth - cfg.wipe.x, cfg.wipe.y),
        Math.hypot(cfg.wipe.x, innerHeight - cfg.wipe.y),
        Math.hypot(innerWidth - cfg.wipe.x, innerHeight - cfg.wipe.y),
      ) * 1.02);
      const r = maxR * (1 - e);
      els.wipe.style.clipPath = `circle(${r.toFixed(1)}px at ${cfg.wipe.x}px ${cfg.wipe.y}px)`;
      els.wipe.style.opacity = p >= 1 ? "0" : "1";
    }

    let fo = 0;
    if (cfg.fadeIn) fo = Math.max(fo, 1 - smooth(cfg.fadeIn[0], cfg.fadeIn[1], t));
    if (cfg.fadeOut) fo = Math.max(fo, smooth(cfg.fadeOut[0], cfg.fadeOut[1], t));
    if (els.fade) els.fade.style.opacity = String(fo);

    // Deterministic decorative motion: pause CSS loops and place them by film time.
    const decorT = cfg.freezeDecor ? 0 : t;
    document.querySelectorAll<HTMLElement>('[class*="tickerRow"]').forEach((el) => {
      el.style.animationPlayState = "paused";
      el.style.animationDelay = `${(-decorT * 1.25).toFixed(3)}s`;
    });
    document.querySelectorAll<HTMLElement>(".liveDot").forEach((el) => {
      el.style.animationPlayState = "paused";
      el.style.animationDelay = `${(-decorT).toFixed(3)}s`;
    });
  };

  // Freeze the UTC clock so the video does not race its own timeline.
  (window as any).__filmClock = setInterval(() => {
    const el = document.querySelector<HTMLElement>('[title="Coordinated Universal Time"] .mono');
    if (el && el.textContent !== "14:32:18") el.textContent = "14:32:18";
  }, 80);
}

export function filmTick(t: number) {
  (window as any).__film(t);
}





