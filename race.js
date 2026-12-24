// ============================================================
// Tamer Pusat — Portfolio
// Ten customers want the last item at the same moment.
// The outcome is not scripted: ten asynchronous requests really compete for one
// variable, with or without a lock around reading and writing it.
// ============================================================

(function race() {
  const root = document.getElementById("race");
  if (!root) return;

  const turkish = document.documentElement.lang === "tr";
  const say = (tr, en) => (turkish ? tr : en);
  const CUSTOMERS = 10;
  // Real requests take milliseconds. This is slow enough to watch.
  const PACE = 1.7;
  const SPAN = 2700;

  const lock = root.querySelector("[data-lock]");
  const sql = root.querySelector(".race-lock");
  const stockLabel = root.querySelector(".race-stock");
  const why = root.querySelector(".race-why");
  const list = root.querySelector(".race-rows");

  const make = (tag, className, ...content) => {
    const el = document.createElement(tag);
    el.className = className;
    el.append(...content);
    return el;
  };
  const between = (from, to) => from + Math.random() * (to - from);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms * PACE));

  const rows = Array.from({ length: CUSTOMERS }, (_, i) => {
    const track = make("span", "race-track");
    const status = make("span", "race-status");
    list.append(make("li", "", make("span", "race-name", `#${i + 1}`), track, status));
    return { track, status };
  });

  let current = 0;

  async function send() {
    const run = ++current;
    const locked = lock.checked;
    const began = performance.now();
    const database = { stock: 1 };
    let accepted = 0;
    let growing = new Set();

    rows.forEach(({ track, status }) => { track.replaceChildren(); status.textContent = ""; status.className = "race-status"; });
    stockLabel.textContent = database.stock;
    stockLabel.classList.remove("is-negative");
    why.textContent = say("On istek aynı ürün için yarışıyor…", "Ten requests are competing for the same item…");

    const elapsed = () => Math.min(100, ((performance.now() - began) / SPAN) * 100);
    const segment = (row, kind) => {
      const bar = make("i", kind);
      const from = elapsed();
      bar.style.left = `${from}%`;
      row.track.append(bar);
      const grow = () => { bar.style.width = `${Math.max(0.6, elapsed() - from)}%`; };
      grow();
      growing.add(grow);
      return () => { grow(); growing.delete(grow); };
    };
    (function draw() {
      if (run !== current) return;
      growing.forEach((grow) => grow());
      requestAnimationFrame(draw);
    })();

    // SELECT … FOR UPDATE: whoever comes next waits until the one before has committed
    let queue = Promise.resolve();
    const acquire = async () => {
      const before = queue;
      let release;
      queue = new Promise((resolve) => { release = resolve; });
      await before;
      return release;
    };

    async function request(row, delay) {
      await sleep(delay);
      if (run !== current) return;
      let release = () => {};
      if (locked) {
        const stopWaiting = segment(row, "is-waiting");
        release = await acquire();
        stopWaiting();
      }
      if (run !== current) return release();

      const stopWorking = segment(row, "is-working");
      const seen = database.stock;
      await sleep(seen > 0 ? between(280, 520) : 90);
      if (seen > 0) {
        database.stock -= 1;
        accepted += 1;
      }
      stopWorking();
      release();
      if (run !== current) return;

      row.status.textContent = seen > 0 ? "201" : "409";
      row.status.classList.add(seen > 0 ? "is-accepted" : "is-refused");
      stockLabel.textContent = String(database.stock).replace("-", "−");
      stockLabel.classList.toggle("is-negative", database.stock < 0);
    }

    // Two of them always arrive almost together. The others come whenever they come.
    const delays = [between(0, 60), between(60, 200), ...Array.from({ length: CUSTOMERS - 2 }, () => between(0, 900))]
      .sort(() => Math.random() - 0.5);
    await Promise.all(rows.map((row, i) => request(row, delays[i])));
    if (run !== current) return;
    current += 1;

    why.textContent = locked
      ? say(`Ürünü bir müşteri aldı, ${CUSTOMERS - accepted} müşteri 409 aldı, stok 0. FOR UPDATE satırı kilitler: sıradaki istek, öncekinin commit’ini bekler ve güncel stoku okur.`,
        `One customer got the item, ${CUSTOMERS - accepted} got a 409, and the stock is 0. FOR UPDATE locks the row: the next request waits for the commit before it, and reads the stock as it is now.`)
      : say(`Tek ürün ${accepted} kişiye satıldı. Bu ${accepted} istek de stoku 1 olarak okudu, çünkü ilk alanın yazmasını beklemediler. Şimdi satırı kilitleyip yeniden deneyin.`,
        `The one item was sold to ${accepted} people. These ${accepted} requests all read a stock of 1, because they did not wait for the first one to write. Now lock the row and try again.`);
  }

  const showLock = () => sql.classList.toggle("is-off", !lock.checked);
  lock.addEventListener("change", showLock);
  showLock();
  root.querySelector("[data-race]").addEventListener("click", send);

  /* ---------- One request, or ten at once ---------- */
  const views = Array.from(document.querySelectorAll("#pipeline [data-view]"));
  views.forEach((button) => button.addEventListener("click", () => {
    views.forEach((other) => {
      const chosen = other === button;
      other.setAttribute("aria-pressed", String(chosen));
      document.getElementById(other.dataset.view).hidden = !chosen;
    });
  }));
})();
