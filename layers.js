import * as globals from './globals.js';
import { purgeLayer, disposeObjects } from './history.js';
import { t } from './i18n.js';
import { scheduleAutosave } from './project.js';
import { refreshSelection } from './transformTools.js';

export function addLayer() {
    const layer = globals.createLayer(`${t('layer.default')} ${nextLayerNumber()}`);
    globals.setCurrentLayerIndex(globals.layers.indexOf(layer));
    changed();
}

// Номер для имени нового слоя: следующий после самого большого «Слой N», чтобы имена не повторялись
function nextLayerNumber() {
    const numbers = globals.layers.map(l => parseInt(l.name.replace(/\D/g, ''), 10) || 0);
    return Math.max(0, ...numbers) + 1;
}

export function toggleLayerVisibility(index) {
    const layer = globals.layers[index];
    if (!layer) return;
    layer.visible = !layer.visible;
    layer.group.visible = layer.visible;
    refreshSelection();
    changed();
}

export function renameLayer(index, name) {
    const layer = globals.layers[index];
    const trimmed = name.trim();
    if (!layer || !trimmed) return;
    layer.name = trimmed;
    changed();
}

/** delta = +1 — выше (поверх остальных), -1 — ниже. Выбранным остаётся тот же слой. */
export function moveLayerBy(index, delta) {
    const selected = globals.currentLayer();
    if (globals.moveLayer(index, delta)) {
        globals.setCurrentLayerIndex(globals.layers.indexOf(selected));
        changed();
    }
}

export function deleteLayer(index) {
    const layer = globals.layers[index];
    if (!layer) return;

    // Убираем объекты слоя из сцены и из истории; остальные слои не затрагиваются
    purgeLayer(layer.id);
    disposeObjects([layer.group]);
    globals.removeLayerAt(index);
    refreshSelection();

    // Выбранным остаётся тот же слой, если удалили другой; иначе — ближайший соседний
    let current = globals.currentLayerIndex;
    if (index < current) current -= 1;
    globals.setCurrentLayerIndex(Math.max(0, Math.min(current, globals.layers.length - 1)));

    changed();
}

function changed() {
    // Avoid a static circular dependency: objectPanel.js imports updateLayerList
    // from this module, so resolve its updater only after this module is ready.
    updateLayerList();
    import('./objectPanel.js')
        .then(({ updateObjectList }) => updateObjectList())
        .catch(error => console.error('Hybrid Layers refresh failed:', error));
    scheduleAutosave();
}

function iconButton(className, icon, label, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", `#icon-${icon}`);
    svg.append(use);
    button.append(svg);
    button.title = label;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
    });
    return button;
}

function startRename(nameEl, index) {
    const input = document.createElement("input");
    input.type = "text";
    input.className = "layer-rename";
    input.value = globals.layers[index].name;
    input.maxLength = 40;
    let done = false;
    const finish = (save) => {
        if (done) return;
        done = true;
        if (save) renameLayer(index, input.value);
        else updateLayerList();
    };
    input.addEventListener("keydown", (e) => {
        e.stopPropagation(); // горячие клавиши (T, R, S…) не должны срабатывать при вводе имени
        if (e.key === "Enter") finish(true);
        if (e.key === "Escape") finish(false);
    });
    input.addEventListener("blur", () => finish(true));
    input.addEventListener("click", (e) => e.stopPropagation());
    nameEl.replaceWith(input);
    input.focus();
    input.select();
}

export function updateLayerList() {
    const layerList = document.getElementById("layerList");
    layerList.innerHTML = "";

    // Верхний слой показываем первым в списке
    for (let index = globals.layers.length - 1; index >= 0; index--) {
        const layer = globals.layers[index];
        const layerItem = document.createElement("div");
        layerItem.className = "layer-item";
        if (index === globals.currentLayerIndex) layerItem.classList.add("active");

        const visibility = iconButton("visibility-toggle", layer.visible ? "eye" : "eye-off",
            layer.visible ? t('layer.hide') : t('layer.show'), () => toggleLayerVisibility(index));

        const name = document.createElement("button");
        name.type = "button";
        name.className = "layer-name";
        name.textContent = layer.name;
        name.title = t('layer.renameHint');
        if (index === globals.currentLayerIndex) name.setAttribute("aria-current", "true");
        name.addEventListener("keydown", (event) => {
            if (event.key === "F2") {
                event.preventDefault();
                startRename(name, index);
            }
        });
        name.addEventListener("dblclick", (e) => {
            e.stopPropagation();
            startRename(name, index);
        });

        const controls = document.createElement("div");
        controls.className = "layer-controls";
        const up = iconButton("layer-move", "up", t('layer.up'), () => moveLayerBy(index, +1));
        const down = iconButton("layer-move", "down", t('layer.down'), () => moveLayerBy(index, -1));
        up.disabled = index === globals.layers.length - 1;
        down.disabled = index === 0;
        controls.append(up, down, iconButton("delete-layer-btn", "trash", t('layer.delete'), () => deleteLayer(index)));

        layerItem.append(visibility, name, controls);
        layerItem.addEventListener("click", () => {
            if (index === globals.currentLayerIndex) return;
            const previous = layerList.querySelector(".layer-item.active");
            previous?.classList.remove("active");
            previous?.querySelector(".layer-name")?.removeAttribute("aria-current");
            globals.setCurrentLayerIndex(index);
            layerItem.classList.add("active");
            name.setAttribute("aria-current", "true");
            updateObjectList();
        });
        layerList.appendChild(layerItem);
    }
}
