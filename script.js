// ============================================================
// Tamer Pusat — Portfolio
// intro terminal · scroll progress · active nav · spotlight
// hero parallax · scroll reveals
// ============================================================

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// True in the copy of the site that selftest.js opens in a frame
const underTest = window.name === "selftest" && window.parent !== window;

// What this visit remembers. Browsers that block cookies refuse it, and the site has to work there too.
const visit = {
  get(key) { try { return sessionStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { sessionStorage.setItem(key, value); } catch {} },
  remove(key) { try { sessionStorage.removeItem(key); } catch {} },
};

/* ---------- Intro terminal (typewriter) ---------- */
(function intro() {
  const overlay = document.getElementById("intro");
  const out = document.getElementById("introLines");
  if (!overlay || !out) return;

  const dismiss = () => {
    overlay.classList.add("done");
    visit.set("introSeen", "1");
    document.body.style.overflow = "";
    setTimeout(() => overlay.remove(), 600);
  };

  // Skip for reduced motion or repeat visits in the same session
  if (reduceMotion || getComputedStyle(overlay).display === "none") {
    overlay.remove();
    return;
  }

  document.body.style.overflow = "hidden";

  const lines = [
    { text: "> Initializing portfolio...", pause: 60 },
    { text: "Loading projects...", pause: 50 },
    { text: "Loading experience...", pause: 50 },
    { text: "Loading skills...", pause: 50 },
    { text: "Ready ✓", pass: true, pause: 120 },
  ];

  let committed = "";
  let li = 0, ci = 0;
  let timer = null;
  let finished = false;

  const render = (typed) =>
    (out.innerHTML = committed + typed + '<span class="cursor"></span>');

  function step() {
    if (li >= lines.length) { timer = setTimeout(end, 250); return; }
    const line = lines[li];
    if (ci <= line.text.length) {
      render(line.text.slice(0, ci));
      // Two letters at a time: the whole intro takes about a second and a half
      ci = ci === line.text.length ? ci + 1 : Math.min(ci + 2, line.text.length);
      timer = setTimeout(step, 12);
    } else {
      const html = line.pass ? '<span class="pass">' + line.text + "</span>" : line.text;
      committed += html + "\n";
      li++; ci = 0;
      timer = setTimeout(step, line.pause);
    }
  }

  function end() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    dismiss();
  }

  overlay.addEventListener("click", end, { once: true });
  window.addEventListener("keydown", end, { once: true });
  timer = setTimeout(step, 100);
})();

/* ---------- Scroll progress + navbar shrink ---------- */
const nav = document.getElementById("nav");
const progress = document.getElementById("scrollProgress");
let ticking = false;

function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const st = window.scrollY;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.width = (h > 0 ? (st / h) * 100 : 0) + "%";
    if (nav) nav.classList.toggle("shrunk", st > 40);
    updateActiveNav();
    ticking = false;
  });
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------- Mobile navigation ---------- */
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");

navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(open));
});
const closeMenu = () => {
  navLinks.classList.remove("open");
  navToggle.setAttribute("aria-expanded", "false");
};
navLinks.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeMenu));
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !navLinks.classList.contains("open")) return;
  closeMenu();
  navToggle.focus();
});

/* ---------- Active section in nav (scroll-position based) ---------- */
const navSections = Array.from(document.querySelectorAll(".nav-links a[data-nav]"))
  .map((link) => ({ link, sec: document.getElementById(link.getAttribute("href").slice(1)) }))
  .filter((x) => x.sec);

const allSections = Array.from(document.querySelectorAll("main > section"));

function updateActiveNav() {
  const y = window.scrollY + window.innerHeight * 0.35;
  let here = null;
  for (const sec of allSections) {
    if (sec.offsetTop <= y) here = sec;
  }
  // Sections without a link of their own, such as the photos, highlight nothing
  navSections.forEach(({ link, sec }) => {
    const on = sec === here;
    link.classList.toggle("active", on);
    if (on) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

/* ---------- Spotlight: cursor-follow glow on cards ---------- */
if (!reduceMotion && window.matchMedia("(pointer: fine)").matches) {
  document.querySelectorAll(".spotlight-grid").forEach((grid) => {
    grid.addEventListener(
      "pointermove",
      (e) => {
        const card = e.target.closest(".spot");
        if (!card || !grid.contains(card)) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", e.clientX - r.left + "px");
        card.style.setProperty("--my", e.clientY - r.top + "px");
      },
      { passive: true }
    );
  });
}

/* ---------- Hero background parallax ---------- */
const heroBg = document.getElementById("heroBg");
const hero = document.querySelector(".hero");
if (heroBg && hero && !reduceMotion && window.matchMedia("(pointer: fine)").matches) {
  hero.addEventListener(
    "mousemove",
    (e) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 26;
      const y = (e.clientY / window.innerHeight - 0.5) * 26;
      heroBg.style.transform = `translate(${x}px, ${y}px)`;
    },
    { passive: true }
  );
  hero.addEventListener("mouseleave", () => (heroBg.style.transform = ""));
}

/* ---------- Scroll reveals ---------- */
const revealEls = document.querySelectorAll(".reveal");
if (reduceMotion || !("IntersectionObserver" in window)) {
  revealEls.forEach((el) => el.classList.add("visible"));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0, rootMargin: "0px 0px -4% 0px" }
  );
  revealEls.forEach((el) => io.observe(el));
}

/* ---------- Footer year ---------- */
document.getElementById("year").textContent = new Date().getFullYear();


// Scroll-cue chaining: each cue advances to the next cue (landed near the viewport bottom)
(function () {
  function initCueChain() {
    var cues = Array.prototype.slice.call(
      document.querySelectorAll(".scroll-hint, .scroll-next")
    );
    cues.forEach(function (cue, i) {
      cue.addEventListener("click", function (e) {
        e.preventDefault();
        var next = cues[i + 1];
        if (next) {
          next.scrollIntoView({ behavior: "smooth", block: "end" });
        } else {
          var href = cue.getAttribute("href");
          var el = href && href.charAt(0) === "#" ? document.querySelector(href) : null;
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", initCueChain);
  else initCueChain();
})();

// Tells the script in the head that everything above has worked. If this comes too late, the page has
// already been shown without waiting. Then only the buttons are missing.
window.siteStarted = true;
if (!document.documentElement.classList.contains("js")) document.documentElement.classList.add("js", "late");
