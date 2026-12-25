// ============================================================
// Tamer Pusat — Portfolio
// The site tests itself. Every scenario opens a fresh copy of the page in a
// frame, points and clicks like a person would, and checks what the page shows.
//
// This file runs on both sides. In the frame it is the hand that clicks. On the
// page around it, it is the runner that decides what comes next and reports.
// The two only exchange messages, because the frame is sandboxed: it can neither
// scroll the visitor's page nor take the keyboard away from it.
// ============================================================

(function selftest() {
  let turkish = document.documentElement.lang === "tr";
  const say = (tr, en) => (turkish ? tr : en);
  const all = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
  const one = (selector) => document.querySelector(selector);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ---------- What a step can do and check ---------- */

  const tell = (message) => window.parent.postMessage({ from: "selftest", ...message }, "*");

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  // Waits for something to become true, like an explicit wait in Selenium
  async function until(condition, message, timeout = 4000) {
    const end = performance.now() + timeout;
    while (!condition()) {
      check(performance.now() < end, typeof message === "function" ? message() : message);
      await wait(50);
    }
  }

  const centerOf = (el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  };
  const isOnTop = (el) => {
    const { x, y } = centerOf(el);
    const hit = document.elementFromPoint(x, y);
    return Boolean(hit) && el.contains(hit);
  };

  async function moveTo(el) {
    if (!isOnTop(el)) el.scrollIntoView({ block: "center", behavior: reduceMotion ? "instant" : "smooth" });
    // It has to be in view, and scrolling and sliding in have to come to rest first
    let before = centerOf(el);
    for (let still = 0, i = 0; (still < 3 || !isOnTop(el)) && i < 80; i++) {
      await wait(50);
      const now = centerOf(el);
      still = Math.abs(now.x - before.x) + Math.abs(now.y - before.y) < 0.5 ? still + 1 : 0;
      before = now;
    }
    tell({ type: "pointer", ...before });
    await wait(reduceMotion ? 60 : 480);
  }

  async function click(el) {
    await moveTo(el);
    check(isOnTop(el), say("Öğenin üstü kapalı, tıklanamıyor", "Something covers the element, so it cannot be clicked"));
    tell({ type: "pointer", ...centerOf(el), click: true });
    el.click();
    await wait(150);
  }

  async function type(input, text) {
    await moveTo(input);
    for (const letter of text) {
      input.value += letter;
      await wait(55);
    }
    await wait(150);
    input.form.requestSubmit();
  }

  const press = (key, options = {}) =>
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options }));

  /* ---------- The scenarios ---------- */

  const GIVEN = ["Diyelim ki", "Given"];
  const WHEN = ["Eğer ki", "When"];
  const THEN = ["O zaman", "Then"];
  const AND = ["Ve", "And"];

  const opened = [GIVEN, "site açık", "the site is open", () => {
    check(one("h1").checkVisibility?.() ?? true, say("Başlık görünmüyor", "The title is not visible"));
    check(/Tamer\s*Pusat/.test(one("h1").textContent), say("Başlıkta isim yok", "The title does not contain the name"));
  }];

  const pipelineStatus = () => one(".pipeline-status").textContent;
  const pipelineLog = () => one(".pipeline-log").textContent;
  const technologies = (card) => all(".badges li", card).map((li) => li.textContent).concat(card.dataset.tech || []);

  const SCENARIOS = [
    {
      name: ["Terminal bütün projeleri listeler", "The terminal lists every project"],
      steps: [
        opened,
        [WHEN, "Ctrl+K’ya basılır", "Ctrl+K is pressed", async () => {
          press("k", { ctrlKey: true });
          await until(() => one(".term-modal").open, say("Terminal açılmadı", "The terminal did not open"));
          await wait(350);
        }],
        [AND, "“projects” yazılır", "“projects” is typed", () => type(one(".term-modal input"), "projects")],
        [THEN, "sitedeki her proje listelenir", "every project of the site is listed", async () => {
          await wait(300);
          const shown = one(".term-modal code").textContent;
          const titles = all(".project-card h3").map((h) => h.textContent);
          const missing = titles.filter((title) => !shown.includes(title));
          check(!missing.length, say(
            `Beklenen: ${titles.length} proje. Listelenen: ${titles.length - missing.length}. Eksik: ${missing.join(", ")}`,
            `Expected ${titles.length} projects, but found ${titles.length - missing.length}. Missing: ${missing.join(", ")}`));
        }],
      ],
    },
    {
      name: ["Proje detayı açılır ve kapanır", "Project details open and close"],
      steps: [
        opened,
        [WHEN, "ilk projenin detayına tıklanır", "the details of the first project are clicked", () => click(one(".project-open"))],
        [THEN, "pencerede o proje anlatılır", "the window is about that project", async () => {
          await until(() => one(".project-modal").open, say("Pencere açılmadı", "The window did not open"));
          const expected = one(".project-card h3").textContent;
          const actual = one("#projectModalTitle").textContent;
          check(actual === expected, say(`Beklenen: ${expected}. Görünen: ${actual}`, `Expected ${expected}, but found ${actual}`));
          check(all(".project-modal dd").length === 3, say("Detaylar eksik", "Some of the details are missing"));
          await wait(700);
        }],
        [WHEN, "kapatma düğmesine tıklanır", "the close button is clicked", () => click(one(".project-modal .modal-close"))],
        [THEN, "pencere kapanır", "the window closes", () =>
          until(() => !one(".project-modal").open, say("Beklenen: kapalı pencere. Pencere hâlâ açık", "Expected the window to close, but it is still open"), 1500)],
      ],
    },
    {
      name: ["Hatalı istek veritabanına yazmaz", "A failing request never writes to the database"],
      needs: "#pipeline",
      steps: [
        opened,
        [WHEN, "hatalı bir istek gönderilir", "a failing request is sent", async () => {
          await click(one("[data-request=invalid]"));
          await until(() => /^[45]/.test(pipelineStatus()), () => say(`Beklenen: 4xx ya da 5xx. Gelen: ${pipelineStatus()}`, `Expected 4xx or 5xx, but got ${pipelineStatus()}`), 9000);
        }],
        [THEN, "PostgreSQL adımı çalışmaz", "the PostgreSQL step is not reached", () => {
          check(!one(".pipeline-track li:last-child").classList.contains("reached"), say("PostgreSQL adımı çalıştı", "The PostgreSQL step was reached"));
          check(!pipelineLog().includes("COMMIT"), say("Log’da COMMIT var", "The log contains a COMMIT"));
        }],
        [WHEN, "geçerli bir istek gönderilir", "a valid request is sent", async () => {
          await click(one("[data-request=valid]"));
          await until(pipelineStatus, say("Yanıt gelmedi", "There was no response"), 9000);
        }],
        [THEN, "201 döner ve commit edilir", "it is answered with 201 and committed", () => {
          check(pipelineStatus() === "201 Created", say(`Beklenen: 201 Created. Gelen: ${pipelineStatus()}`, `Expected 201 Created, but got ${pipelineStatus()}`));
          check(pipelineLog().includes("COMMIT"), say("Log’da COMMIT yok", "The log contains no COMMIT"));
        }],
      ],
    },
    {
      name: ["Teknoloji, kullanıldığı projeleri gösterir", "A technology shows the projects that use it"],
      steps: [
        opened,
        [WHEN, ".NET kartına tıklanır", "the .NET card is clicked", () => click(one('.tech-card[data-name=".NET"]'))],
        [THEN, "yalnızca .NET projeleri öne çıkar", "only .NET projects stand out", async () => {
          await until(() => one(".project-grid.filtered"), say("Projeler filtrelenmedi", "The projects were not filtered"));
          await wait(1000);
          for (const card of all(".project-card")) {
            const title = card.querySelector("h3").textContent;
            const uses = technologies(card).includes(".NET");
            check(card.classList.contains("match") === uses, uses
              ? say(`${title} .NET kullanıyor ama öne çıkmadı`, `${title} uses .NET, but does not stand out`)
              : say(`${title} .NET kullanmıyor ama öne çıktı`, `${title} stands out, but does not use .NET`));
          }
        }],
        [WHEN, "filtre kaldırılır", "the filter is removed", () => click(one(".filter-bar button"))],
        [THEN, "bütün projeler yeniden görünür", "all projects are back", () => check(!one(".project-grid.filtered"), say("Filtre hâlâ açık", "The filter is still on"))],
      ],
    },
    {
      name: ["Dil düğmesi öteki dile götürür", "The language button leads to the other language"],
      steps: [
        opened,
        [WHEN, "dil düğmesine tıklanır", "the language button is clicked",
          () => click(all(".lang-toggle").find((el) => el.offsetWidth)), { navigates: true }],
        [THEN, "sayfa öteki dilde açılır", "the page opens in the other language", () => {
          const expected = turkish ? "en" : "tr";
          const actual = document.documentElement.lang;
          check(actual === expected, say(`Beklenen dil: ${expected}. Açılan: ${actual}`, `Expected the language ${expected}, but got ${actual}`));
        }],
      ],
    },
    {
      name: ["Sayfa herkes için kullanılabilir", "Everybody can use the page"],
      steps: [
        opened,
        [THEN, "her görselin bir açıklaması var", "every image has a description", () => {
          const silent = all("img").filter((img) => !img.alt && !img.closest("dialog"));
          silent[0]?.scrollIntoView({ block: "center", behavior: "instant" });
          const names = silent.map((img) => img.getAttribute("src").split("/").pop()).join(", ");
          check(!silent.length, say(`Açıklaması olmayan görsel: ${names}`, `Without a description: ${names}`));
        }],
        [AND, "her düğmenin ve bağlantının bir adı var", "every button and link has a name", () => {
          const nameless = all("a, button").filter((el) => !el.textContent.trim() && !el.getAttribute("aria-label") && !el.querySelector("img[alt]"));
          check(!nameless.length, say(`Adsız öğe sayısı: ${nameless.length}`, `Elements without a name: ${nameless.length}`));
        }],
        [AND, "sayfa yana doğru taşmıyor", "nothing sticks out sideways", () => {
          const extra = document.documentElement.scrollWidth - window.innerWidth;
          check(extra <= 0, say(`Sayfa ${extra} piksel taşıyor`, `The page is ${extra} pixels too wide`));
        }],
      ],
    },
  ].filter(({ needs }) => !needs || one(needs)); // Parts of the page can be switched off

  // Real defects, put into the copy on purpose to see whether the scenarios notice them
  const FAULTS = {
    lostProject: {
      name: ["terminal son projeyi atlıyor", "the terminal forgets the last project"],
      apply: () => site.projects.pop(),
    },
    deadButton: {
      name: ["detay penceresinin kapatma düğmesi çalışmıyor", "the close button of the details does nothing"],
      apply: () => one(".project-modal .modal-close").addEventListener("click", (e) => e.stopImmediatePropagation(), true),
    },
    wrongMatch: {
      name: [".NET filtresi yanlış bir projeyi de gösteriyor", "the .NET filter shows a wrong project as well"],
      apply: () => site.projects.find((p) => !p.techs.includes(".NET")).techs.push(".NET"),
    },
    sameLanguage: {
      name: ["dil düğmesi aynı sayfaya dönüyor", "the language button leads back to the same page"],
      apply: () => all(".lang-toggle").forEach((a) => { a.href = window.location.href; }),
    },
    silentPhoto: {
      name: ["bir fotoğrafın açıklaması silinmiş", "a photo has lost its description"],
      apply: () => all(".about-gallery img")[2].removeAttribute("alt"),
    },
  };

  /* ---------- In the frame ---------- */

  if (underTest) {
    document.documentElement.classList.add("under-test");
    // Browsers let a frame scroll the page around it and take its keyboard focus. The visitor should notice neither.
    Element.prototype.scrollIntoView = function ({ block = "start", behavior = "auto" } = {}) {
      const { top, height } = this.getBoundingClientRect();
      const space = block === "center" ? (window.innerHeight - height) / 2
        : block === "end" ? window.innerHeight - height
        : parseFloat(getComputedStyle(this).scrollMarginTop);
      window.scrollTo({ top: window.scrollY + top - space, behavior });
    };
    HTMLElement.prototype.focus = () => {};

    let prepared = false;
    window.addEventListener("message", async ({ source, data }) => {
      if (source !== window.parent || data?.type !== "step") return;
      turkish = data.turkish;
      if (data.fault && !prepared) FAULTS[data.fault].apply();
      prepared = true;
      let error = null;
      try {
        await SCENARIOS[data.scenario].steps[data.step][3]();
      } catch (e) {
        error = e.message;
      }
      tell({ type: "result", error });
    });
    tell({ type: "ready" });
    return;
  }

  /* ---------- On the page ---------- */

  const root = document.getElementById("runner");
  if (!root) return;
  const list = root.querySelector(".runner-list");
  const stage = root.querySelector(".runner-screen");
  const body = root.querySelector(".runner-body");
  const cursor = root.querySelector(".runner-cursor");
  const address = root.querySelector(".runner-address");
  const clock = root.querySelector(".runner-time");
  const result = root.querySelector(".runner-result");
  const startButtons = all("[data-run]", root);
  const stopButton = root.querySelector("[data-stop]");

  const make = (tag, className, ...content) => {
    const el = document.createElement(tag);
    el.className = className;
    el.append(...content);
    return el;
  };

  const rows = SCENARIOS.map((scenario) => {
    const time = make("span", "scenario-time");
    const summary = make("summary", "", make("span", "mark"), make("span", "scenario-name", say(...scenario.name)), time);
    const steps = scenario.steps.map(([keyword, tr, en]) =>
      make("li", "", make("span", "mark"), make("span", "", make("span", "k", `${say(...keyword)} `), say(tr, en))));
    const details = make("details", "", summary, make("ol", "", ...steps));
    list.append(make("li", "scenario", details));
    return { details, steps, time };
  });

  /* The copy of the site: as wide as a desktop or a phone, and scaled to the space there is */
  let frame = null;
  let scale = 1;
  function fit() {
    const width = stage.clientWidth;
    const virtual = width < 480 ? 390 : 1180;
    scale = width / virtual;
    if (!frame) return;
    frame.style.width = `${virtual}px`;
    frame.style.height = `${stage.clientHeight / scale}px`;
    frame.style.transform = `scale(${scale})`;
  }
  new ResizeObserver(fit).observe(stage);

  /* Messages from the frame, handed to whoever waits for them */
  const waiting = new Map();
  window.addEventListener("message", ({ source, data }) => {
    if (!frame || source !== frame.contentWindow || data?.from !== "selftest") return;
    if (data.type === "pointer") {
      cursor.style.translate = `${data.x * scale}px ${data.y * scale}px`;
      cursor.classList.add("is-visible");
      cursor.classList.toggle("is-clicking", Boolean(data.click));
      return;
    }
    waiting.get(data.type)?.(data);
  });

  // The frame pauses when nobody can see it, so the run has to pause as well
  let visible = false;
  let onVisible = () => {};
  const isWatched = () => visible && !document.hidden;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (isWatched()) onVisible(); }, { threshold: 0.2 }).observe(stage);
  document.addEventListener("visibilitychange", () => { if (isWatched()) onVisible(); });
  const watched = () => (isWatched() ? Promise.resolve() : new Promise((resolve) => { onVisible = resolve; }));

  const STOPPED = Symbol("stopped");
  let current = 0;

  async function runAll(fault) {
    const run = ++current;
    const guard = (promise) => promise.then((value) => { if (run !== current) throw STOPPED; return value; });

    // Resolves with the next message of this type, or with null if none arrives in time
    const next = (type, timeout) => guard(new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), timeout);
      waiting.set(type, (data) => { clearTimeout(timer); waiting.delete(type); resolve(data); });
    }));

    const open = async () => {
      frame?.remove();
      cursor.classList.remove("is-visible", "is-clicking");
      frame = document.createElement("iframe");
      frame.name = "selftest";
      frame.title = say("Sitenin test edilen kopyası", "The copy of the site that is being tested");
      frame.tabIndex = -1;
      // Opened from a folder, a frame with an origin of its own could not even load its stylesheet
      const local = window.location.protocol === "file:";
      frame.setAttribute("sandbox", `allow-scripts allow-forms${local ? " allow-same-origin" : ""}`);
      const ready = next("ready", 15000);
      frame.src = turkish ? "tr.html" : "index.html";
      stage.prepend(frame);
      fit();
      address.textContent = `tamerpusat.com/${turkish ? "tr.html" : ""}`;
      if (!(await ready)) throw new Error(say("Sitenin kopyası bu tarayıcıda açılamadı.", "The copy of the site could not be opened in this browser."));
      await guard(wait(450));
    };

    root.classList.add("is-running");
    root.classList.remove("has-passed", "has-failed");
    if (body.hidden) {
      body.hidden = false;
      root.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "instant" : "smooth" });
    }
    result.textContent = "";
    stopButton.hidden = false;
    rows.forEach(({ details, steps, time }) => {
      details.className = "";
      details.open = false;
      time.textContent = "";
      steps.forEach((li) => { li.className = ""; li.querySelector(".step-error")?.remove(); });
    });

    const began = performance.now();
    const seconds = (since) => `${((performance.now() - since) / 1000).toLocaleString(turkish ? "tr" : "en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${say("sn", "s")}`;
    const ticking = setInterval(() => { clock.textContent = seconds(began); }, 100);
    let failures = 0;
    let done = 0;

    try {
      for (const [s, scenario] of SCENARIOS.entries()) {
        const { details, steps, time } = rows[s];
        await guard(watched());
        const scenarioBegan = performance.now();
        details.open = true;
        details.className = "is-active";
        list.scrollTo({ top: details.offsetTop - 12, behavior: reduceMotion ? "instant" : "smooth" });
        await open();

        let failed = false;
        for (const [i, [, , , , { navigates } = {}]] of scenario.steps.entries()) {
          if (failed) { steps[i].className = "is-skipped"; continue; }
          await guard(watched());
          steps[i].className = "is-active";

          const arrived = navigates ? next("ready", 15000) : null;
          const answer = next("result", 25000);
          frame.contentWindow.postMessage({ type: "step", scenario: s, step: i, fault, turkish }, "*");
          const outcome = answer.then((message) => (message ? message.error : say("Zaman aşımı", "Timed out")));
          // A page that is being left cannot report any more. The arrival of the next one is its answer.
          const error = await (navigates
            ? Promise.race([
                arrived.then((message) => (message ? null : say("Yeni sayfa açılmadı", "The new page did not open"))),
                outcome.then((problem) => problem || new Promise(() => {})),
              ])
            : outcome);
          await guard(wait(220));

          failed = Boolean(error);
          steps[i].className = failed ? "is-failed" : "is-passed";
          if (failed) steps[i].lastChild.append(make("span", "step-error", error));
          else done += 1;
        }

        failures += failed;
        details.className = failed ? "is-failed" : "is-passed";
        time.textContent = seconds(scenarioBegan);
        if (failed) list.scrollTo({ top: details.offsetTop - 12, behavior: "smooth" });
        await guard(wait(failed ? 1300 : 350));
        details.open = failed;
      }

      const passed = SCENARIOS.length - failures;
      root.classList.add(failures ? "has-failed" : "has-passed");
      const total = say(`${SCENARIOS.length} senaryo, ${done} adım, ${seconds(began)}.`, `${SCENARIOS.length} scenarios, ${done} steps, ${seconds(began)}.`);
      const verdict = failures
        ? say(`${passed} geçti, ${failures} kaldı.`, `${passed} passed, ${failures} failed.`)
        : say("Hepsi geçti ✓", "All of them passed ✓");
      const story = !fault ? "" : failures
        ? say(` Bilerek konan hata: ${say(...FAULTS[fault].name)}. Testler yakaladı.`, ` The defect put in on purpose: ${say(...FAULTS[fault].name)}. The tests caught it.`)
        : say(` Bilerek konan hata: ${say(...FAULTS[fault].name)}. Testler bunu kaçırdı!`, ` The defect put in on purpose: ${say(...FAULTS[fault].name)}. The tests missed it!`);
      result.textContent = `${verdict} ${total}${story}`;
    } catch (reason) {
      if (reason === STOPPED) return;
      result.textContent = reason.message;
      root.classList.add("has-failed");
    } finally {
      clearInterval(ticking);
      if (run === current) finish();
    }
  }

  function finish() {
    root.classList.remove("is-running");
    cursor.classList.remove("is-visible");
    stopButton.hidden = true;
  }

  stopButton.addEventListener("click", () => {
    current += 1;
    finish();
    all(".is-active", list).forEach((el) => el.classList.remove("is-active"));
    result.textContent = say("Durduruldu.", "Stopped.");
    startButtons[0].focus({ preventScroll: true });
  });

  const nextFault = site.shuffled(Object.keys(FAULTS));
  startButtons.forEach((button) => button.addEventListener("click", () =>
    runAll(button.dataset.run === "broken" ? nextFault() : null)));

  // For the terminal
  site.runTests = () => {
    site.scrollTo("tests");
    if (!root.classList.contains("is-running")) runAll(null);
  };
})();
