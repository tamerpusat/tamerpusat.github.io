// ============================================================
// Tamer Pusat — Portfolio
// The terminal: in the footer, and everywhere with Ctrl+K.
// Everything it says about projects, stack and experience is read
// from the page, so there is nothing to keep up to date here.
// ============================================================

(function terminal() {
  const turkish = document.documentElement.lang === "tr";
  const PROMPT = "tamer@portfolio:~$";
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const textOf = (el) => el.textContent.trim().replace(/\s+/g, " ");

  const text = turkish
    ? {
        placeholder: "help yazıp Enter'a basın",
        input: "Komut",
        title: "Terminal",
        welcome: "Merhaba! Ne yapabileceğinizi görmek için help yazın.",
        unknown: (c) => `komut bulunamadı: ${c}`,
        tryHelp: "Komutların listesi:",
        openHint: "Detaylar için: open 1",
        noProject: (n) => `Böyle bir proje yok. 1 ile ${n} arasında bir sayı yazın.`,
        cv: "CV yeni sekmede açılıyor.",
        hire: "İzin verildi ✓  Hemen yazın:",
        denied: "Bunun için yetkiniz yok. Şunu deneyin:",
        summary: "30 saniyelik özet", about: "ben kimim", projects: "projeler", open: "projenin detayları", stack: "kullandığım araçlar",
        experience: "nerede çalıştım", contact: "bana ulaşın", cvHelp: "CV'yi aç", lang: "switch to English",
        test: "siteyi test et", testing: "Testler başlıyor…", clear: "ekranı temizle", exit: "terminali kapat",
      }
    : {
        placeholder: "type help and press Enter",
        input: "Command",
        title: "Terminal",
        welcome: "Hello! Type help to see what you can do here.",
        unknown: (c) => `command not found: ${c}`,
        tryHelp: "List of commands:",
        openHint: "For the details: open 1",
        noProject: (n) => `There is no such project. Type a number from 1 to ${n}.`,
        cv: "Opening the CV in a new tab.",
        hire: "Permission granted ✓  Write to:",
        denied: "You are not allowed to do that. Try:",
        summary: "me in 30 seconds", about: "who I am", projects: "what I have built", open: "details of a project", stack: "tools I build with",
        experience: "where I have worked", contact: "how to reach me", cvHelp: "open my CV", lang: "Türkçeye geç",
        test: "test this site", testing: "Starting the tests…", clear: "clear the screen", exit: "close the terminal",
      };

  const aliases = {
    yardim: "help", "?": "help", ls: "projects", projeler: "projects", ozet: "summary", hakkimda: "about", whoami: "about",
    teknolojiler: "stack", deneyim: "experience", iletisim: "contact", email: "contact", mail: "contact",
    temizle: "clear", cls: "clear", kapat: "exit", quit: "exit", ac: "open", testler: "test", tests: "test", dil: "lang", tr: "lang", en: "lang",
  };

  // "İletişim" and "iletisim" are the same command
  const plain = (s) => s.toLocaleLowerCase(turkish ? "tr" : "en").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const span = (content, className = "") => {
    const el = document.createElement("span");
    el.className = className;
    el.textContent = content;
    return el;
  };
  const link = (href, content) => {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = content;
    if (!href.startsWith("mailto:")) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  };

  function createTerminal(root, { modal } = {}) {
    const screen = root.querySelector("pre");
    const out = root.querySelector("code");
    screen.tabIndex = 0;
    screen.setAttribute("role", "log");
    screen.setAttribute("aria-label", text.title);

    const print = (...parts) => {
      const line = span("", "term-line");
      line.append(...parts);
      out.append(line);
    };
    const command = (name, label = name, className = "term-key") => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `term-command ${className}`;
      button.textContent = label;
      button.addEventListener("click", () => run(name));
      return button;
    };

    const commands = {
      help() {
        for (const [name, about] of [
          ["summary", text.summary], ["about", text.about], ["projects", text.projects], ["stack", text.stack], ["experience", text.experience],
          ["contact", text.contact], ["cv", text.cvHelp], ["test", text.test], ["lang", text.lang], ["clear", text.clear],
        ]) print(command(name), span(about));
        print(command("open 1"), span(text.open));
        if (modal) print(command("exit"), span(text.exit));
      },
      summary() {
        modal?.close();
        site.openSummary();
      },
      about() {
        print(span(textOf(document.querySelector(".footer-by strong")), "k"));
        print(all(".hero-roles span:not(.role-dot)").map(textOf).join(" · "));
        print(textOf(document.querySelector(".hero-desc")));
      },
      projects() {
        site.projects.forEach((p, i) => print(span(String(i + 1), "k term-number"), command(`open ${i + 1}`, p.title, "")));
        print(span(text.openHint, "term-muted"));
      },
      open(number) {
        const index = Number(number) - 1;
        if (!site.projects[index]) return print(text.noProject(site.projects.length));
        print(span(`${site.projects[index].title} ✓`, "pass"));
        modal?.close();
        site.openProject(index);
      },
      stack() {
        print(all(".tech-card > p").map(textOf).join(" · "));
        print(span(textOf(document.querySelector(".stack-note")), "term-muted"));
      },
      experience() {
        all(".tl-node").forEach((node) => {
          const part = (name) => textOf(node.querySelector(name));
          print(span(part(".tl-year"), "term-key"), span(`${part(".tl-title")} — ${part(".tl-sub")}`));
        });
      },
      contact() {
        all(".contact-card").forEach((card) => {
          const address = card.href.replace(/^mailto:|^https:\/\/(www\.)?|\/$/g, "");
          print(link(card.href, address));
        });
      },
      cv() {
        const { href } = document.querySelector('.hero a[href^="cv/"]');
        print(text.cv + " ", link(href, "CV"));
        window.open(href, "_blank", "noopener");
      },
      test() {
        print(span(text.testing, "pass"));
        modal?.close();
        site.runTests();
      },
      lang() {
        document.querySelector(".lang-toggle").click();
      },
      clear() {
        out.replaceChildren();
      },
      exit() {
        modal?.close();
      },
      sudo(...rest) {
        if (/^(hire|ise)/.test(plain(rest.join(" ")))) {
          print(span(text.hire + " ", "pass"), link("mailto:contact@tamerpusat.com", "contact@tamerpusat.com"));
        } else {
          print(text.denied + " ", command("sudo hire tamer"));
        }
      },
    };

    const history = [];
    let position = 0;

    function run(typed) {
      const words = typed.trim().split(/\s+/);
      const name = plain(words[0]);
      const known = aliases[name] || name;
      if (!name) return;
      if (typed !== history.at(-1)) history.push(typed);
      position = history.length;

      print(span(PROMPT, "prompt"), ` ${typed}`);
      if (Object.hasOwn(commands, known)) commands[known](...words.slice(1));
      else print(text.unknown(words[0]) + ". ", text.tryHelp + " ", command("help"));
      screen.scrollTop = screen.scrollHeight;
    }

    // ---------- Input ----------
    const form = document.createElement("form");
    form.className = "term-form mono";
    const prompt = span(PROMPT, "prompt");
    prompt.setAttribute("aria-hidden", "true");
    const input = document.createElement("input");
    Object.assign(input, { type: "text", autocomplete: "off", spellcheck: false, placeholder: text.placeholder, enterKeyHint: "send" });
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("aria-label", text.input);
    form.append(prompt, input);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const typed = input.value;
      input.value = "";
      run(typed);
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        position = Math.min(history.length, Math.max(0, position + (e.key === "ArrowUp" ? -1 : 1)));
        input.value = history[position] || "";
      } else if (e.key === "Tab" && !e.shiftKey && input.value) {
        // Tab only completes what has been started, so nobody gets stuck in the input
        const match = Object.keys(commands).find((c) => c.startsWith(plain(input.value)) && c !== input.value);
        if (match) { e.preventDefault(); input.value = match; }
      }
    });

    const chips = document.createElement("div");
    chips.className = "term-chips";
    chips.append(...["help", "projects", "stack", "contact"].map((name) => command(name, name, "pill-btn")));

    screen.after(form, chips);
    root.addEventListener("click", (e) => {
      if (!e.target.closest("button, a") && window.getSelection().isCollapsed) input.focus({ preventScroll: true });
    });

    return { input, print };
  }

  // ---------- In the footer ----------
  createTerminal(document.getElementById("footerTerminal"));

  // ---------- Everywhere, with Ctrl+K ----------
  const modal = site.createModal("term-modal");
  modal.setAttribute("aria-label", text.title);
  const bar = document.querySelector("#footerTerminal .term-bar").cloneNode(true);
  const screen = document.createElement("pre");
  screen.className = "mono";
  screen.append(document.createElement("code"));
  modal.append(bar, screen);
  const palette = createTerminal(modal, { modal });
  palette.print(text.welcome);

  const toggle = () => {
    if (modal.open) return modal.close();
    if (document.querySelector("dialog[open]")) return;
    modal.showModal();
    palette.input.focus();
  };
  document.getElementById("termOpen").addEventListener("click", toggle);
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      toggle();
    }
  });
})();
