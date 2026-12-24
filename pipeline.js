// ============================================================
// Tamer Pusat — Portfolio
// One request on its way through the pipeline, simulated in the browser.
// A valid request always succeeds. An invalid one stops at a random step.
// Uses `reduceMotion` from script.js and `site` from interactive.js.
// ============================================================

(function pipeline() {
  const root = document.getElementById("pipeline");
  if (!root) return;

  const turkish = document.documentElement.lang === "tr";
  const say = (tr, en) => (turkish ? tr : en);
  const NAMES = ["API", "Validation", "Transaction", "Handler", "PostgreSQL"];
  const [API, VALIDATION, TRANSACTION, HANDLER, DATABASE] = NAMES.keys();

  /* ---------- What can happen ---------- */

  const order = (productId, quantity, email = "ayse@example.com") => ({ productId, quantity, email });
  const problem = (status, title, rest) => ({ title, status, ...rest });
  const rulesPassed = say("3 kural kontrol edildi, hepsi geçti", "3 rules checked, all of them passed");
  const rolledBack = say("ROLLBACK: hiçbir şey yazılmadı", "ROLLBACK: nothing was written");

  const succeeds = (body, stock, id) => ({
    body,
    stop: DATABASE,
    log: [
      say("CreateOrderCommand oluşturuldu", "CreateOrderCommand created"),
      rulesPassed,
      "BEGIN",
      say(`stok ${stock}, istenen ${body.quantity}: yeterli`, `${stock} in stock, ${body.quantity} wanted: enough`),
      say("INSERT INTO orders: 1 satır", "INSERT INTO orders: 1 row"),
    ],
    back: { [HANDLER]: "Result.Success", [TRANSACTION]: "COMMIT" },
    states: ["201", "✓", "COMMIT", "✓", say("yazıldı", "written")],
    status: "201 Created",
    headers: [`Location: /api/orders/${id}`],
    response: { id, productId: body.productId, quantity: body.quantity },
    why: say(
      "Handler başarılı döndüğü için transaction commit edildi. Handler’ın içinde transaction kodu yok, bunu pipeline üstleniyor.",
      "The handler returned a success, so the transaction was committed. The handler contains no transaction code. The pipeline takes care of it."),
  });

  const breaksARule = (body, errors) => {
    const count = Object.keys(errors).length;
    return {
      body,
      failed: true,
      stop: VALIDATION,
      mark: "rules",
      log: [
        say("CreateOrderCommand oluşturuldu", "CreateOrderCommand created"),
        say(`${count} kural ihlali: ${Object.keys(errors).join(", ")}`, `${count} ${count === 1 ? "rule" : "rules"} broken: ${Object.keys(errors).join(", ")}`),
      ],
      back: {},
      states: ["400", say("reddetti", "refused")],
      status: "400 Bad Request",
      response: problem(400, say("Doğrulama hatası", "Validation failed"), { errors }),
      why: say(
        "Hatalı veri en başta yakalandı: transaction açılmadı, veritabanına hiç gidilmedi. Bütün ihlaller tek yanıtta döner.",
        "The mistake was caught at the door: no transaction was opened, and nobody bothered the database. All broken rules come back in one answer."),
    };
  };

  const cannotBegin = (body, reason, detail) => ({
    body,
    failed: true,
    stop: TRANSACTION,
    mark: "begin",
    log: [say("CreateOrderCommand oluşturuldu", "CreateOrderCommand created"), rulesPassed, reason],
    back: { [API]: say("exception yakalandı, 503’e çevrildi", "exception caught and turned into a 503") },
    states: ["503", "✓", say("açılamadı", "not opened")],
    status: "503 Service Unavailable",
    headers: ["Retry-After: 5"],
    response: problem(503, say("Servis şu an meşgul", "The service is busy"), { detail }),
    why: say(
      "İstek doğruydu, sorun altyapıda. Transaction açılamadığı için handler çalışmadı. Retry-After, istemciye ne zaman yeniden deneyeceğini söyler.",
      "There was nothing wrong with the request. The infrastructure had a problem, so the handler never ran. Retry-After tells the client when to come back."),
  });

  const breaksTheBusiness = (body, mark, status, code, reason, detail) => ({
    body,
    failed: true,
    stop: HANDLER,
    mark,
    log: [say("CreateOrderCommand oluşturuldu", "CreateOrderCommand created"), rulesPassed, "BEGIN", reason],
    back: { [HANDLER]: `Result.Failure(${code})`, [TRANSACTION]: rolledBack },
    states: [status.slice(0, 3), "✓", "ROLLBACK", say("reddetti", "refused"), say("yazma yok", "no write")],
    status,
    response: problem(Number(status.slice(0, 3)), code, { detail }),
    why: say(
      "Beklenen bir iş kuralı hatası olduğu için exception fırlatılmadı, handler Result.Failure döndü. Pipeline bunu görüp transaction’ı geri aldı.",
      "This is a mistake the business expects, so nothing was thrown. The handler returned Result.Failure, and the pipeline rolled the transaction back."),
  });

  const valid = [
    succeeds(order(42, 2), 12, 1057),
    succeeds(order(7, 1, "elif@example.com"), 3, 1058),
    succeeds(order(19, 5, "baris@example.com"), 40, 1059),
  ];

  const positive = say("0’dan büyük olmalı", "must be greater than 0");
  const noAddress = say("geçerli bir e-posta değil", "is not a valid email address");
  // By the step at which they stop
  const invalid = [
    [
      breaksARule(order(42, 0), { quantity: [positive] }),
      breaksARule(order(42, 2, "ayse@"), { email: [noAddress] }),
      breaksARule(order(null, -3, "ayse"), {
        productId: [say("boş olamaz", "must not be empty")], quantity: [positive], email: [noAddress],
      }),
    ],
    [
      cannotBegin(order(42, 2), say("bağlantı havuzu dolu", "the connection pool is exhausted"),
        say("Boşta veritabanı bağlantısı yok.", "There is no free database connection.")),
      cannotBegin(order(7, 1), say("PostgreSQL 3 sn içinde yanıt vermedi", "PostgreSQL did not answer within 3 s"),
        say("Veritabanına ulaşılamıyor.", "The database cannot be reached.")),
    ],
    [
      breaksTheBusiness(order(9999, 1), "missing", "404 Not Found", "Product.NotFound",
        say("9999 numaralı ürün yok", "there is no product 9999"), say("Ürün bulunamadı.", "The product does not exist.")),
      breaksTheBusiness(order(42, 50), "refused", "409 Conflict", "Product.OutOfStock",
        say("stok 12, istenen 50: yetersiz", "12 in stock, 50 wanted: not enough"), say("Stokta 12 adet var.", "Only 12 are in stock.")),
      breaksTheBusiness(order(13, 1), "refused", "422 Unprocessable Entity", "Product.Discontinued",
        say("ürün satıştan kaldırılmış", "the product is no longer sold"), say("Bu ürün artık satılmıyor.", "This product is no longer sold.")),
    ],
  ];

  // Every option gets its turn, in a random order, and never the same one twice in a row
  const shuffled = (options) => {
    let bag = [];
    let last;
    return () => {
      if (!bag.length) bag = [...options];
      const candidates = bag.filter((option) => option !== last);
      last = candidates[Math.floor(Math.random() * candidates.length)];
      bag.splice(bag.indexOf(last), 1);
      return last;
    };
  };
  const nextValid = shuffled(valid);
  const nextStop = shuffled(invalid.map(shuffled));
  const nextInvalid = () => nextStop()();

  /* ---------- Drawing ---------- */

  const find = (selector) => root.querySelector(selector);
  const steps = Array.from(root.querySelectorAll(".pipeline-track li"));
  const log = find(".pipeline-log");
  const status = find(".pipeline-status");
  const response = find(".pipeline-response");
  const why = find(".pipeline-why");
  const announcement = find("[role=status]");

  const span = (text, className = "") => {
    const el = document.createElement("span");
    el.className = className;
    el.textContent = text;
    return el;
  };

  // JSON the way people write it: short lists stay on one line, and the keys stand out
  function json(value) {
    const text = JSON.stringify(value, null, 2).replace(/\[\s+("[^\]]*")\s+\]/g, "[$1]");
    return text.split(/("\w+")(?=: )/).map((part, i) => (i % 2 ? span(part, "k") : part));
  }

  const line = (tag, text, className = "") => {
    const el = span("", `log-line ${className}`);
    el.append(span(tag, "log-tag"), span(text));
    return el;
  };

  // Everything the log will say about a scenario, in order
  function linesOf(s) {
    const result = s.failed ? "is-bad" : "is-ok";
    return {
      request: line("→ POST", `/api/orders ${JSON.stringify(s.body, null, 1).replace(/\n\s*/g, " ")}`, "is-edge"),
      forward: s.log.map((text, i) => line(NAMES[i], text, s.failed && i === s.stop ? "is-bad" : "")),
      back: Object.fromEntries(Object.entries(s.back).map(([i, text]) => [i, line(NAMES[i], text, result)])),
      answer: line("←", s.status, `is-edge ${result}`),
    };
  }

  function showResponse(target, s) {
    target.replaceChildren(...(s.headers || []).flatMap((h) => [span(h, "mut"), "\n"]), ...json(s.response));
  }

  function reset() {
    // Without this, the wires of the last request would still be running back during the next one
    root.classList.add("resetting");
    root.classList.remove("ok", "bad");
    steps.forEach((step) => {
      step.classList.remove("reached", "answered", "failed", "skipped");
      step.querySelector(".pipeline-state").textContent = "";
    });
    log.replaceChildren();
    status.textContent = "";
    response.replaceChildren(span("", "cursor"));
    why.textContent = "";
    announcement.textContent = "";
    void root.offsetWidth;
    root.classList.remove("resetting");
  }

  // Keeps the page still: every pane is as tall as its longest content will be
  function reserveSpace() {
    const everything = [...valid, ...invalid.flat()];
    const tallest = (element, fill) => {
      const probe = element.cloneNode(false);
      probe.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${element.offsetWidth}px`;
      element.after(probe);
      const height = Math.max(...everything.map((s) => { probe.replaceChildren(); fill(probe, s); return probe.offsetHeight; }));
      probe.remove();
      element.style.minHeight = `${height}px`;
    };
    tallest(log, (el, s) => {
      const { request, forward, back, answer } = linesOf(s);
      el.append(request, ...forward, ...Object.values(back), answer);
    });
    tallest(response, showResponse);
    tallest(why, (el, s) => { el.textContent = s.why; });
  }

  /* ---------- One request ---------- */

  const SUPERSEDED = Symbol("superseded");
  let current = 0;
  let shown = null;

  async function send(scenario, announce) {
    const run = ++current;
    // The only way to wait. A request that has been replaced by a newer one ends here,
    // so it can never touch the screen again.
    const pause = async (ms) => {
      if (!reduceMotion) await new Promise((resolve) => setTimeout(resolve, ms));
      if (run !== current) throw SUPERSEDED;
    };

    reset();
    shown = scenario;
    const lines = linesOf(scenario);
    const state = (i) => { steps[i].querySelector(".pipeline-state").textContent = scenario.states[i]; };

    try {
      log.append(lines.request);
      await pause(450);

      for (let i = 0; i <= scenario.stop; i++) {
        steps[i].classList.add("reached");
        await pause(280);
        log.append(lines.forward[i]);
        if (scenario.failed && i === scenario.stop) steps[i].classList.add("failed");
        if (i === TRANSACTION && i !== scenario.stop) steps[i].querySelector(".pipeline-state").textContent = "BEGIN";
        await pause(i === scenario.stop ? 650 : 340);
      }

      root.classList.add(scenario.failed ? "bad" : "ok");
      for (let i = scenario.stop + 1; i < steps.length; i++) {
        steps[i].classList.add("skipped");
        steps[i].querySelector(".pipeline-state").textContent = scenario.states[i] || say("çalışmadı", "not reached");
      }
      for (let i = scenario.stop; i >= 0; i--) {
        steps[i].classList.add("answered");
        state(i);
        if (lines.back[i]) log.append(lines.back[i]);
        await pause(lines.back[i] ? 480 : 160);
      }

      log.append(lines.answer);
      status.textContent = scenario.status;
      showResponse(response, scenario);
      why.textContent = scenario.why;
      if (announce) announcement.textContent = `${scenario.status}. ${scenario.why}`;
    } catch (reason) {
      if (reason !== SUPERSEDED) throw reason;
    }
  }

  find("[data-request=valid]").addEventListener("click", () => send(nextValid(), true));
  find("[data-request=invalid]").addEventListener("click", () => send(nextInvalid(), true));

  /* ---------- The code behind every step ---------- */

  // A line that ends with //@name is highlighted when the last request failed right there
  const CODE = [
    {
      file: "OrderEndpoints.cs",
      about: say("Endpoint yalnızca isteği MediatR’a verir ve sonucu HTTP’ye çevirir. İş kuralı içermez.",
        "The endpoint hands the request to MediatR and turns the result into HTTP. It contains no business rules."),
      code: `app.MapPost("/api/orders", async (
    CreateOrderCommand command, ISender sender, CancellationToken ct) =>
{
    var result = await sender.Send(command, ct);

    return result.IsSuccess
        ? Results.Created($"/api/orders/{result.Value.Id}", result.Value)
        : result.Error.ToProblem();
});`,
    },
    {
      file: "CreateOrderValidator.cs · ValidationBehavior.cs",
      about: say("Kurallar her use case’in kendi validator’ında durur. Behavior hepsini çalıştırır ve ihlal varsa zinciri burada keser.",
        "Every use case has its rules in a validator of its own. The behavior runs them, and ends the chain here if one is broken."),
      code: `internal sealed class CreateOrderValidator : AbstractValidator<CreateOrderCommand>
{
    public CreateOrderValidator()
    {
        RuleFor(order => order.ProductId).NotEmpty();
        RuleFor(order => order.Quantity).GreaterThan(0);
        RuleFor(order => order.Email).EmailAddress();
    }
}

// ValidationBehavior<TRequest, TResponse>
return failures.Count == 0
    ? await next(ct)
    : TResponse.Fail(new ValidationError(failures)); //@rules`,
    },
    {
      file: "TransactionBehavior.cs",
      about: say("Her komuta tek bir transaction verir. Handler başarılıysa commit eder, değilse yazılan her şey geri alınır.",
        "Gives every command one transaction. It commits if the handler succeeds. Otherwise everything is undone."),
      code: `public async Task<TResponse> Handle(
    TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken ct)
{
    await using var transaction = await unitOfWork.BeginAsync(ct); //@begin

    var response = await next(ct);

    if (response.IsSuccess)
    {
        await transaction.CommitAsync(CancellationToken.None);
    }

    // Without a commit, disposing the transaction rolls it back
    return response;
}`,
    },
    {
      file: "CreateOrderHandler.cs",
      about: say("Yalnızca use case’in kendisi: ürünü bul, iş kuralını domain’e sor, kaydet. Beklenen hatalar exception değil, Result olarak döner.",
        "The use case and nothing else: find the product, ask the domain, save. Expected failures are returned as a Result, not thrown."),
      code: `public async Task<Result<OrderReceipt>> Handle(
    CreateOrderCommand command, CancellationToken ct)
{
    var product = await products.GetForUpdateAsync(command.ProductId, ct);
    if (product is null)
    {
        return ProductErrors.NotFound; //@missing
    }

    var order = product.Order(command.Quantity, command.Email);
    if (order.IsFailure)
    {
        return order.Error; //@refused
    }

    var id = await orders.AddAsync(order.Value, ct);
    return OrderReceipt.For(id, order.Value);
}`,
    },
    {
      file: "OrderRepository.cs · Orders/Insert.sql",
      about: say("SQL kendi dosyasında durur, repository onu Dapper ile çalıştırır. Değerler parametre olarak gider, bu yüzden SQL injection’a kapalıdır.",
        "SQL lives in files of its own, and the repository runs it with Dapper. Values travel as parameters, which rules out SQL injection."),
      code: `public Task<long> AddAsync(Order order, CancellationToken ct) =>
    connection.QuerySingleAsync<long>(new CommandDefinition(
        Sql.Orders.Insert,
        new { order.ProductId, order.Quantity, order.Email },
        transaction,
        cancellationToken: ct));

-- Orders/Insert.sql
INSERT INTO orders (product_id, quantity, email)
VALUES (@ProductId, @Quantity, @Email)
RETURNING id;`,
    },
  ];

  const TOKENS = new RegExp([
    /(?<comment>(?:\/\/|--).*)/,
    /(?<string>\$?"[^"]*")/,
    /(?<keyword>\b(?:app|async|await|class|if|internal|is|new|null|public|return|sealed|using|var|long|INSERT INTO|VALUES|RETURNING)\b)/,
    /(?<type>\b[A-Z]\w*)/,
  ].map((r) => r.source).join("|"), "g");

  function highlight(text) {
    const parts = [];
    let end = 0;
    for (const match of text.matchAll(TOKENS)) {
      const [kind] = Object.entries(match.groups).find(([, value]) => value !== undefined);
      parts.push(text.slice(end, match.index), span(match[0], `code-${kind}`));
      end = match.index + match[0].length;
    }
    return [...parts, text.slice(end)];
  }

  const modal = site.createModal("code-modal");
  modal.setAttribute("aria-label", say("Adımların kodu", "The code of the steps"));
  const tabs = document.createElement("div");
  tabs.className = "code-tabs";
  const file = span("", "code-file mono");
  const about = document.createElement("p");
  const code = document.createElement("pre");
  code.className = "code-block mono";
  code.tabIndex = 0;
  modal.append(tabs, file, about, code);

  const tabButtons = NAMES.map((name, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pill-btn";
    button.textContent = name;
    button.addEventListener("click", () => showCode(i));
    return button;
  });
  tabs.append(...tabButtons);

  function showCode(i) {
    tabButtons.forEach((button, n) => button.setAttribute("aria-pressed", String(n === i)));
    file.textContent = CODE[i].file;
    about.textContent = CODE[i].about;
    code.replaceChildren(...CODE[i].code.split("\n").map((text) => {
      const [, content, mark] = text.match(/^(.*?)(?: \/\/@(\w+))?$/);
      const el = span("", "source-line");
      el.append(...highlight(content || "\u200b"));
      if (mark && mark === shown?.mark) {
        el.classList.add("is-culprit");
        el.append(span(say("  ← hata burada döndü", "  ← this is where it failed"), "culprit-note"));
      }
      return el;
    }));
    code.scrollTop = code.scrollLeft = 0;
  }

  steps.forEach((step, i) => step.querySelector("button").addEventListener("click", () => {
    showCode(i);
    modal.showModal();
    tabButtons[i].focus();
  }));

  /* ---------- Start ---------- */

  reserveSpace();
  document.fonts?.ready.then(reserveSpace);
  let resizing;
  window.addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(reserveSpace, 150); });

  // Sends one valid request by itself, when it comes into view
  const io = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    io.disconnect();
    if (current === 0) send(nextValid(), false);
  }, { threshold: 0.35 });
  io.observe(root);
})();
