// ============================================================
// Tamer Pusat — Portfolio
// self-typing previews · stack filter
// project details · photo viewer · copy email · language switch
// Uses `reduceMotion` and `visit` from script.js. Shares `site` with the files after it.
// ============================================================

const site = {
  text: {
    en: {
      close: "Close", previous: "Previous photo", next: "Next photo", clear: "Show all",
      using: (tech, n) => `${n} ${n === 1 ? "project" : "projects"} with ${tech}`,
      show: (tech, n) => `${tech}: ${n} ${n === 1 ? "project" : "projects"}, show ${n === 1 ? "it" : "them"}`,
    },
    tr: {
      close: "Kapat", previous: "Önceki fotoğraf", next: "Sonraki fotoğraf", clear: "Tümünü göster",
      using: (tech, n) => `${tech} kullanan ${n} proje`,
      show: (tech, n) => `${tech}: ${n} projeyi göster`,
    },
  }[document.documentElement.lang === "tr" ? "tr" : "en"],

  scrollTo(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  },

  // Every option gets its turn, in a random order, and never the same one twice in a row
  shuffled(options) {
    let bag = [];
    let last;
    return () => {
      if (!bag.length) bag = [...options];
      const candidates = bag.filter((option) => option !== last);
      last = candidates[Math.floor(Math.random() * candidates.length)];
      bag.splice(bag.indexOf(last), 1);
      return last;
    };
  },

  // A dialog that closes with its button, with Escape and with a click beside it
  createModal(className) {
    const modal = document.createElement("dialog");
    modal.className = `modal ${className}`;
    document.body.append(modal);
    return site.prepareModal(modal);
  },

  prepareModal(modal) {
    const close = document.createElement("button");
    close.type = "button";
    close.className = "modal-close";
    close.setAttribute("aria-label", site.text.close);
    close.textContent = "×";
    close.addEventListener("click", () => modal.close());
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });
    modal.append(close);
    return modal;
  },
};

/* ---------- Language switch: stay where the reader is ---------- */
(function keepPlace() {
  const key = "readingPlace";
  const sections = Array.from(document.querySelectorAll("main > section"));

  document.querySelectorAll(".lang-toggle").forEach((link) =>
    link.addEventListener("click", () => {
      const y = window.scrollY;
      const index = sections.findLastIndex((s) => s.offsetTop <= y + 1);
      if (index < 0) return;
      const ratio = (y - sections[index].offsetTop) / sections[index].offsetHeight;
      visit.set(key, JSON.stringify({ index, ratio }));
    })
  );

  const saved = visit.get(key);
  if (!saved) return;
  visit.remove(key);
  const { index, ratio } = JSON.parse(saved);
  const section = sections[index];
  if (section) window.scrollTo({ top: section.offsetTop + ratio * section.offsetHeight, behavior: "instant" });
})();

/* ---------- Project details ---------- */
(function projectDetails() {
  const cards = Array.from(document.querySelectorAll(".project-card"));
  const modal = site.createModal("project-modal");
  const body = document.createElement("div");
  body.className = "project-modal-body";
  modal.append(body);
  modal.setAttribute("aria-labelledby", "projectModalTitle");

  site.projects = cards.map((card) => ({
    title: card.querySelector("h3").textContent,
    techs: Array.from(card.querySelectorAll(".badges li"), (li) => li.textContent).concat(card.dataset.tech || []),
    card,
  }));

  site.openProject = (index) => {
    const card = cards[index];
    const copy = (selector) => card.querySelector(selector)?.cloneNode(true);

    const head = copy(".project-head");
    head.querySelector("h3").id = "projectModalTitle";
    const foot = document.createElement("div");
    foot.className = "project-modal-foot";
    foot.append(...[copy(".project-meta"), copy("a.project-link")].filter(Boolean));

    body.replaceChildren(head, card.querySelector(".project-detail").content.cloneNode(true), copy(".badges"), foot);
    modal.showModal();
    modal.scrollTop = 0;
  };

  cards.forEach((card, i) => {
    card.querySelector(".project-open").addEventListener("click", () => site.openProject(i));
    // The code preview opens it as well. The button above does the same for keyboards.
    card.querySelector(".project-media").addEventListener("click", () => site.openProject(i));
  });
})();

/* ---------- The 30-second summary, also at #summary and #ozet ---------- */
(function summary() {
  const modal = site.prepareModal(document.getElementById("summary"));
  const hash = document.documentElement.lang === "tr" ? "#ozet" : "#summary";
  const address = (end) => { try { history.replaceState(null, "", location.pathname + location.search + end); } catch {} };

  site.openSummary = () => {
    modal.showModal();
    modal.scrollTop = 0;
    // So that the address can be copied and sent to somebody
    address(hash);
  };
  modal.addEventListener("close", () => address(""));
  document.querySelector("[data-summary]").addEventListener("click", site.openSummary);
  modal.querySelectorAll("[data-project]").forEach((button) => button.addEventListener("click", () => {
    modal.close();
    site.openProject(Number(button.dataset.project));
  }));
  if (/^#(ozet|summary)$/.test(location.hash)) site.openSummary();
})();

/* ---------- Stack: show the projects behind a technology ---------- */
(function stackFilter() {
  const grid = document.getElementById("projectGrid");
  const techCards = Array.from(document.querySelectorAll(".tech-card"));

  const bar = document.createElement("div");
  bar.className = "filter-bar";
  bar.hidden = true;
  const label = document.createElement("p");
  label.className = "mono";
  label.setAttribute("role", "status");
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "pill-btn";
  clear.textContent = site.text.clear;
  bar.append(label, clear);
  grid.before(bar);

  function show(tech) {
    grid.classList.toggle("filtered", Boolean(tech));
    bar.hidden = !tech;
    const matches = site.projects.filter((p) => p.techs.includes(tech));
    site.projects.forEach((p) => p.card.classList.toggle("match", matches.includes(p)));
    techCards.forEach((c) => {
      if (c.hasAttribute("aria-pressed")) c.setAttribute("aria-pressed", String(c.dataset.name === tech));
    });
    label.textContent = tech ? site.text.using(tech, matches.length) : "";
  }

  techCards.forEach((card) => {
    const tech = card.querySelector("p").textContent;
    const count = site.projects.filter((p) => p.techs.includes(tech)).length;
    if (!count) return;

    card.dataset.name = tech;
    card.classList.add("has-projects");
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-pressed", "false");
    card.setAttribute("aria-label", site.text.show(tech, count));
    const badge = document.createElement("span");
    badge.className = "tech-count mono";
    badge.textContent = count;
    badge.setAttribute("aria-hidden", "true"); // It is part of the label
    card.append(badge);

    const choose = () => {
      const again = card.getAttribute("aria-pressed") === "true";
      show(again ? null : tech);
      if (!again) site.scrollTo("projects");
    };
    card.addEventListener("click", choose);
    card.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      choose();
    });
  });

  clear.addEventListener("click", () => show(null));
})();

/* ---------- Code previews that type themselves ---------- */
(function typedPreviews() {
  if (reduceMotion) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("typing");
      io.unobserve(entry.target);
    });
  }, { threshold: 0.5 });

  document.querySelectorAll(".project-media--code code").forEach((code) => {
    // No element in these previews spans more than one line
    const lines = code.innerHTML.split("\n");
    code.replaceChildren();
    let delay = 250;
    lines.forEach((html) => {
      const line = document.createElement("span");
      line.className = "code-line";
      line.innerHTML = html || "\u200b";
      const length = line.textContent.length;
      line.style.animation = `type-line ${length * 18}ms steps(${length}) ${delay}ms both`;
      delay += length * 18 + 90;
      code.append(line);
    });
    io.observe(code);
  });
})();

/* ---------- Photo viewer ---------- */
(function photoViewer() {
  const photos = Array.from(document.querySelectorAll(".about-gallery img"));
  if (!photos.length) return;
  const modal = site.createModal("photo-modal");
  let index = 0;

  const figure = document.createElement("figure");
  const image = document.createElement("img");
  const caption = document.createElement("figcaption");
  caption.className = "mono";
  figure.append(image, caption);

  const arrow = (direction, text, className) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `photo-arrow ${className}`;
    button.setAttribute("aria-label", text);
    button.textContent = direction < 0 ? "‹" : "›";
    button.addEventListener("click", () => show(index + direction));
    return button;
  };
  modal.append(figure, arrow(-1, site.text.previous, "previous"), arrow(1, site.text.next, "next"));

  function show(i) {
    index = (i + photos.length) % photos.length;
    const photo = photos[index];
    const size = () => {
      image.style.setProperty("--ratio", photo.naturalWidth / photo.naturalHeight);
      // Small photos get blurry when they fill a big screen
      image.style.setProperty("--widest", `${photo.naturalWidth * 1.4}px`);
    };
    // Photos further down are loaded lazily, and may not have arrived yet
    if (photo.complete && photo.naturalWidth) size();
    else { photo.loading = "eager"; photo.addEventListener("load", size, { once: true }); }
    image.src = photo.src;
    image.alt = photo.alt;
    caption.textContent = `${index + 1} / ${photos.length}`;
    modal.setAttribute("aria-label", photo.alt);
  }

  photos.forEach((photo, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "photo-open";
    photo.replaceWith(button);
    button.append(photo);
    button.addEventListener("click", () => { show(i); modal.showModal(); });
  });

  modal.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
  });

  let startX = null;
  figure.addEventListener("pointerdown", (e) => { startX = e.clientX; });
  figure.addEventListener("pointerup", (e) => {
    if (startX === null) return;
    const distance = e.clientX - startX;
    startX = null;
    if (Math.abs(distance) > 45) show(index + (distance < 0 ? 1 : -1));
  });
  figure.addEventListener("pointercancel", () => { startX = null; });
  image.draggable = false;
})();

/* ---------- Copy the email address ---------- */
document.querySelectorAll("[data-copy]").forEach((button) => {
  const original = button.textContent;
  const label = button.getAttribute("aria-label");
  button.setAttribute("aria-live", "polite");
  let timer;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
    } catch {
      // Without access to the clipboard, at least select the address
      window.getSelection().selectAllChildren(button);
      return;
    }
    button.textContent = button.dataset.copied;
    button.removeAttribute("aria-label");
    button.classList.add("copied");
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.textContent = original;
      button.setAttribute("aria-label", label);
      button.classList.remove("copied");
    }, 1800);
  });
});
