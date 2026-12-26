// Диагностика событий боковых кнопок графического пера.
// Модуль только наблюдает за событиями и не меняет работу инструментов.
export function setupPenButtonDebug() {
  const toggle = document.getElementById("penDebugToggle");
  if (!toggle || toggle.dataset.initialized === "true") return;
  toggle.dataset.initialized = "true";

  const panel = document.createElement("section");
  panel.id = "penDebugPanel";
  panel.hidden = true;

  const header = document.createElement("div");
  header.className = "pen-debug-header";

  const title = document.createElement("strong");
  title.textContent = "Диагностика пера — кнопки";

  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Закрыть";
  close.addEventListener("click", () => {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  });
  header.append(title, close);

  const hint = document.createElement("p");
  hint.textContent =
    "Проверка боковых кнопок: очисти журнал, не касаясь поверхности планшета, " +
    "нажми и отпусти ТОЛЬКО верхнюю кнопку, затем отдельно ТОЛЬКО нижнюю. " +
    "Не нажимай наконечником. После двух проверок скачай журнал.";

  const actions = document.createElement("div");
  actions.className = "pen-debug-actions";

  const clear = document.createElement("button");
  clear.type = "button";
  clear.textContent = "Очистить журнал";

  const download = document.createElement("button");
  download.type = "button";
  download.textContent = "Скачать журнал";

  const status = document.createElement("span");
  status.textContent = "Ожидание событий…";

  const log = document.createElement("ol");
  log.className = "pen-debug-log";
  log.setAttribute("aria-live", "polite");

  clear.addEventListener("click", () => {
    log.replaceChildren();
    status.textContent = "Журнал очищен — можно начинать тест";
  });

  download.addEventListener("click", () => {
    const lines = [...log.querySelectorAll("li")].reverse().map(item => item.textContent);
    const report = [
      "Catarse — диагностика боковых кнопок пера (v2)",
      `Дата выгрузки: ${new Date().toLocaleString()}`,
      `User-Agent: ${navigator.userAgent}`,
      `Платформа: ${navigator.platform || "не определена"}`,
      "Расшифровка buttons: 1=наконечник/основная кнопка, 2=вторичная кнопка, 4=средняя, 8/16=доп. кнопки, 32=доп. кнопка пера (если браузер её так сообщает).",
      `Событий: ${lines.length}`,
      "",
      ...(lines.length ? lines : ["Событий пока нет."])
    ].join("\n");
    const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `catarse-pen-buttons-v2-${new Date().toISOString().replace(/[:.]/g, "-")}.txt`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  actions.append(clear, download, status);
  panel.append(header, hint, actions, log);
  document.body.append(panel);

  toggle.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
  });

  const eventTypes = [
    "pointerdown", "pointermove", "pointerup", "pointercancel",
    "mousedown", "mouseup"
  ];

  function decodeButtons(value) {
    const bits = [
      [1, "tip/primary"],
      [2, "secondary/barrel?"],
      [4, "middle"],
      [8, "back"],
      [16, "forward"],
      [32, "pen-extra/eraser?"]
    ];
    const active = bits.filter(([mask]) => (value & mask) !== 0).map(([, name]) => name);
    return active.length ? active.join(",") : "none";
  }

  const penButtons = new Map();

  function record(event) {
    // Не засоряем журнал движением мыши; pointer/mouse down/up оставляем для сопоставления.
    if (event.type === "pointermove" && event.pointerType !== "pen") return;

    const isPen = event.pointerType === "pen";
    const before = isPen ? (penButtons.get(event.pointerId) ?? 0) : null;
    if (isPen) {
      if (event.type === "pointerup" || event.type === "pointercancel") {
        penButtons.delete(event.pointerId);
      } else {
        penButtons.set(event.pointerId, event.buttons ?? 0);
      }
      // Для pointermove пишем только изменение маски кнопок, включая раздельные биты 2 и 32.
      if (event.type === "pointermove" &&
          before !== null && before === event.buttons) return;
    }

    const buttons = Number.isFinite(event.buttons) ? event.buttons : null;
    const fields = [
      `type=${event.type}`,
      `pointerType=${event.pointerType || "mouse/fallback"}`,
      `pointerId=${event.pointerId ?? "—"}`,
      `button=${event.button ?? "—"}`,
      `buttons=${buttons ?? "—"}`,
      `decoded=${buttons === null ? "—" : decodeButtons(buttons)}`,
      `pressure=${event.pressure ?? "—"}`,
      `tiltX=${event.tiltX ?? "—"}`,
      `tiltY=${event.tiltY ?? "—"}`,
      `isPrimary=${event.isPrimary ?? "—"}`,
      `target=${event.target?.id || event.target?.tagName || "—"}`
    ];
    const item = document.createElement("li");
    item.textContent = `${new Date().toLocaleTimeString()}.${String(new Date().getMilliseconds()).padStart(3, "0")} | ${fields.join(" | ")}`;
    log.prepend(item);

    while (log.children.length > 100) log.lastElementChild.remove();
    status.textContent = `Событий в журнале: ${log.children.length}`;
  }

  for (const type of eventTypes) {
    window.addEventListener(type, record, { capture: true, passive: true });
  }
}
