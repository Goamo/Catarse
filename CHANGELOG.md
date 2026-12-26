## 1.5.0-alpha.8 — Scene Outliner foundation
- Added a dedicated Scene Outliner for the current layer, listing individual 3D primitives and complete drawing strokes.
- Added logical groups that preserve each member as an independently editable scene object; selecting a group selects its members for a shared transform.
- Added group/ungroup, rename, visibility and lock controls for objects and groups, plus object/group deletion.
- Group membership, names, visibility and lock state are stored in project frames and restored when reopening a project.
- Added keyboard-assisted multi-selection from the Outliner (Ctrl/Shift) and localized labels for all four interface languages.
- Logical grouping is intentionally separate from Three.js parent transforms, avoiding accidental reparenting of 2D strokes and 3D geometry.

## 1.5.0-alpha.7 — Selection Isolation
- Исправлено выделение: raycast теперь возвращает отдельную фигуру или отдельный штрих, а не родительскую группу слоя.
- Добавлены регрессионные тесты на иерархию сцены и изоляцию объектов.

# Changelog

## 1.5.0-alpha.5 — pointer cancellation reliability

- Interrupted drawing gestures now roll back the unfinished stroke on `pointercancel` instead of committing a partial stroke to project history.
- Drawing cancellation is scoped to the pointer that started the operation, so a cancellation from another pointer cannot discard it.
- Unexpected pointer-capture loss now clears the matching drawing/touch/selection interaction state and preserves transform rollback behavior.
- Window focus loss now cancels unfinished drawing and rig interactions instead of committing partial work.
- Added regression coverage for pointer termination and pointer identity.


## 1.5.0-alpha.4 — 2D object interactions

- Enabled the existing move, rotate and scale tools in 2D mode.
- Added selection and transform support for both primitive objects and complete drawing strokes.
- Added stroke selection bounds that work with grouped line/stamp geometry.
- Added direct body dragging for selected objects in 2D move mode.
- Restricted 2D transforms to the drawing plane: move/scale on X/Y and rotation around Z; depth and out-of-plane numeric controls are disabled.
- Kept 3D selection and transform paths intact.

## 1.5.0-alpha.0 — release preparation

- Prepared a public alpha release package with synchronized project and lockfile versions.
- Replaced the Python-only `npm start` command with a small Node.js static development server; no npm dependencies are required.
- Added a cross-platform JavaScript syntax-check command and included it in GitHub Actions.
- Reworked the README to document the current alpha status, setup, tests, known limitations and project structure.
- Added third-party license notices and clarified that automated tests do not replace real-device QA.
- Updated the service-worker cache namespace for the 1.5 Alpha release.
- No new editor features or interaction behavior are claimed as part of this release-preparation pass.

## 1.2.49 — библиотека SVG-иконок и палитра фигур
- Добавлены авторские SVG-пиктограммы для всех 16 поддерживаемых примитивов.
- Выбор фигур оформлен как адаптивная всплывающая палитра с увеличенными сенсорными целями.
- Добавлена кнопка закрытия палитры; выбор фигуры сохраняет прежний вызов insertPrimitive и закрывает меню.
- Основная логика создания геометрии и взаимодействия со сценой не изменялась.

## 1.2.48 — единая адаптивная компоновка Mobile-first

- Введена согласованная компоновка для узких экранов: верхняя командная панель, нижняя панель рисования и отдельная горизонтально прокручиваемая панель 3D-настроек.
- Подписи 3D-инструментов остаются горизонтальными и не сжимаются в вертикальные колонки.
- Увеличены сенсорные области основных кнопок; настройки кисти остаются доступны в нижней панели.
- Панели слоёв, трансформаций и таймлайна получили ограничения по доступной высоте с учётом безопасных областей экрана.
- Для альбомной ориентации предусмотрено уплотнение расположения без уменьшения доступных функций.
- Поведение инструментов, рисования, Smart Anchor и переключения 2D/3D не изменялось.

## 1.2.46 — устранение конфликтующих подсказок 3D-панели

- Отключены все старые CSS-псевдоподсказки внутри 3D-панели.
- Оставлен один фиксированный слой подсказок из tooltip.js.
- Удаление нативных title выполняется для всех потомков панели.
- Кнопка выбора глубины отображается только иконкой; текст доступен через локализованную подсказку и aria-label.
- Исправлена маркировка Face Plane для единой системы подсказок.

## 1.2.45 — единый слой подсказок 3D-панели
- Удалены конкурирующие CSS-псевдоподсказки у элементов панели.
- Добавлена одна подсказка в `body` с fixed-позиционированием относительно viewport.
- Положение выбирается автоматически: сверху, если хватает места, иначе снизу; координата по горизонтали ограничивается экраном.
- Нативные `title` у элементов панели и их дочерних узлов удаляются, включая динамически добавленные.
- Поддержаны наведение, клавиатурный фокус и краткое отображение по касанию.

# Changelog

## 1.2.44
- Unified all 3D dock labels under the localized custom tooltip system.
- Removed native browser title popups from the 3D dock to prevent duplicate labels.
- Disabled legacy title-based pseudo-tooltips that could overlap custom labels.
- Kept the existing 3D control actions and input fields unchanged.


- Rebuilt the 3D toolbar as one compact dock with consistent spacing, surface, borders and active states.
- Replaced overlapping native/browser and CSS title popups with one localized tooltip layer.
- Kept Screen selection and numeric depth input native; made depth-pick an icon action without changing its handler.
- Improved touch sizing and wrapping on narrow screens; retained keyboard focus indicators.
- Preserved control IDs and all 3D, camera, plane, coordinate, Snap, drawing and Smart Anchor behavior.

## Проверка
- `npm test`: 134/134 успешно.
- `node --check i18n.js`: успешно.
- Browser-based Firefox visual QA was not available in this environment.

---

# Catarse 1.2.42 — Wii-style 3D Toolbar

- Reworked the 3D drawing-plane controls into a compact icon-first toolbar.
- Added dedicated monitor, depth-axis, work-plane, plane-orientation and magnet SVG icons.
- Kept the Screen mode selector and numeric depth input as native controls.
- Added localized short tooltips for Russian, English, Simplified Chinese and German.
- Preserved existing control IDs and event handlers; no camera, plane, coordinate, Snap, drawing or Smart Anchor algorithms were changed.

## Проверка
- `npm test`: 134/134 успешно.
- Browser-based Firefox visual QA was not available in this environment.

---

# Catarse 1.2.41 — Workspace Visual Polish

- Исправлено сжатие подписей панели 3D-плоскости: кнопки сохраняют ширину и не переносят слова по буквам.
- Панель настроек плоскости остаётся отдельной от плашки режима.
- Сетка 2D/3D фигур получила более равномерные интервалы и увеличенные зоны нажатия.
- Геометрия кнопок левой панели унифицирована.
- Логика редактора и обработчики инструментов не изменялись.

## Проверка
- `npm test`: 134/134 успешно.

---

# Changelog

## 1.2.40 — Wii Workspace Icons
- Extended icon-first controls across the existing workspace: drawing, view, project, export, timeline, transforms and layer-panel actions.
- Kept complex menus, layer names, object names, coordinates and advanced settings readable.
- Added localized hover/focus tooltip cards using the existing four-language translation keys.
- Preserved the existing panel layout, mode badge colors, drawing behavior, 2D/3D controls and Smart Anchor behavior.

# Changelog

## 1.2.39 — Wii-style icon-first interface
- Extended the brush icon approach to the main workspace: project, export, view, drawing-plane, timeline and transform actions now use compact icons.
- Added localized hover/focus tooltips using the existing four-language title translations.
- Kept control IDs and event wiring unchanged; the existing mode badge color rules were not modified.
- Touch users can reveal the same tooltip by focusing/tapping a control; visible labels remain available to assistive technology.
- Drawing, 3D, camera, Smart Anchor and transform logic unchanged.


## 1.2.38 — Brush icon picker
- Added distinct vector icons for round, square, spray, watercolor and oil brushes.
- Brush names now appear in Wii-style hover/focus labels on pointer devices.
- Touch devices show compact captions beside the icons because they do not have hover.
- Kept translated labels and accessible names for Russian, English, Simplified Chinese and German.
- No drawing behavior or mode-indicator colors changed.

## 1.2.37 — Catarse identity and non-overlapping controls

- Restored the original blue command, green drawing and yellow camera colors.
- Replaced the oversized charcoal rail with a compact light tool dock.
- Separated 3D plane controls from the toolbar flex layout and positioned them below the header.
- Moved the drawing-mode badge clear of the tool rail and 3D controls.
- Kept application behavior and existing control wiring unchanged.

## 1.2.35 — Wii Classic × Creative Studio interface

- Reorganized the existing controls into a compact left tool rail, a focused top command bar, a contextual transform dock and a right-side layer panel.
- Added a restrained sky-blue workspace shell, soft translucent surfaces and rounded panel geometry while retaining the original blue command, green active-tool and yellow camera colors.
- Added responsive layouts: desktop side rail, tablet-friendly floating panels and a compact touch toolbar on narrow screens.
- Kept existing control IDs and JavaScript event wiring; this release changes presentation and layout, not drawing, selection, transform or 3D interaction logic.
- Preserved the four interface languages and existing project data format.

## 1.2.34 — RU / EN / 简体中文 / Deutsch

- Added complete Simplified Chinese and German interface dictionaries.
- Limited the active language picker to Russian, English, Simplified Chinese and German; other languages are deferred.
- Kept browser-language detection, saved language preference and English fallback.

# Changelog

## 1.2.39 — Wii-style icon-first interface
- Extended the brush icon approach to the main workspace: project, export, view, drawing-plane, timeline and transform actions now use compact icons.
- Added localized hover/focus tooltips using the existing four-language title translations.
- Kept control IDs and event wiring unchanged; the existing mode badge color rules were not modified.
- Touch users can reveal the same tooltip by focusing/tapping a control; visible labels remain available to assistive technology.
- Drawing, 3D, camera, Smart Anchor and transform logic unchanged.


## 1.2.37 — Restored Catarse identity and panel spacing
- Restored the original Catarse blue command, green active drawing and yellow camera state colors.
- Replaced the oversized charcoal tool rail with a compact light tool dock.
- Moved 3D drawing-plane controls into a dedicated dock below the header, clear of the drawing-mode badge.
- Repositioned the mode badge and adjusted narrow-screen behavior to prevent overlap.
- Kept control IDs, event wiring, canvas and drawing/3D interaction logic unchanged.

## 1.2.34 — Eight-language localization foundation
- Added a persistent language selector for Russian, English, Simplified Chinese, German, Spanish, Japanese, French and Hindi.
- Added browser-language detection, saved preference and English fallback.
- Added eight JSON locale packs and included them in the offline cache.
- Added language-pack consistency tests.
- Translation status: Russian and English retain their existing full dictionaries; the six additional packs currently use English fallback text and are ready for staged translation.

# Catarse 1.2.34 — Balanced Unlit Gizmos

- Based on the supplied working 1.2.33 archive.
- Transform gizmo faces use unlit materials, independent of scene lighting.
- Added restrained, semi-transparent silhouette edges for slightly better readability.
- Kept geometry, invisible hit targets, camera, selection and transform logic unchanged.

# Catarse 1.2.34 — Unlit Transform Controls

- Transform gizmos (Move, Rotate, Scale) now use `MeshBasicMaterial` for every visible handle.
- Gizmo appearance no longer responds to scene lights, material roughness/metalness lighting, or renderer tone mapping.
- Preserved axis colors, hover color changes, geometry, invisible hit targets, depth behavior, and transform interaction logic.
- No changes to object selection, camera controls, Raycaster, or Transform Core.
- Regression coverage verifies all visible gizmo meshes use unlit, non-tone-mapped materials.
- Automated tests: 132/132 passed.

# Catarse 1.2.33

- Move arrow grips moved closer to the object: radial offset reduced from 2.12 to 1.62 units (about 24%).
- Arrow geometry, material, hit targets, axis behavior, Rotate and Scale unchanged.
- Added regression test for symmetric, closer placement.

# Catarse 1.2.32

- Move полностью переработан по визуальному образцу прежних направленных ручек Rotate: шесть объёмных стрелок, по две на каждую ось.
- Убраны кольца, центральный узел, осевые стержни и плоскостные площадки из Move.
- Каждая стрелка имеет отдельную невидимую зону захвата; обе стороны оси запускают одно и то же перемещение.
- Rotate и Scale оставлены без изменений.
- Проверка: 130/130 тестов.

# Catarse 1.2.31 — Minimal Arrow Plane Handles

- Плоскостные ручки Move заменены на пары компактных Minimal Arrow, ориентированных перпендикулярно друг другу.
- Удалены отдельные квадратные площадки-копии и их декоративные опоры.
- Сохранены плоскостные зоны захвата и назначение перемещения по двум направлениям.
- Осевые стрелки Move, кольца Rotate и Scale не изменялись.

# Catarse 1.2.30 — Rotate Rings Only

- Удалены стрелочные наконечники из Rotate: они относятся исключительно к манипулятору Move.
- Rotate возвращён к трём непрерывным кольцам без дополнительных наконечников и рукояток.
- Поперечный профиль колец сделан овальным, с мягкими скруглёнными переходами и сдержанным сатиновым материалом.
- Сохранены ориентация осей, расширенные невидимые зоны захвата, подсветка Active и механика вращения.
- Move и Scale не изменялись.
- Тесты обновлены: проверяется отсутствие стрелок в Rotate и геометрия трёх колец.

# Catarse 1.2.29 — Minimal Arrow Rotate

- Rotate получил компактные объёмные наконечники в форме широкой мягкой стрелки по выбранному референсу.
- Силуэт имеет короткий широкий корпус, широкую головку и скруглённые переходы; острые копьевидные конусы и дополнительные кнопки удалены.
- Все шесть направленных наконечников используют одну геометрию и единый сатиновый материал.
- Сохранены кольца, зоны захвата, ориентация осей, Active-подсветка и механика вращения.
- Move и Scale не изменялись.
- Обновлены тесты геометрии Rotate.

# Catarse 1.2.28 — Soft Ergonomic Rotate

- Rotate получил компактные округлые наконечники-поды вместо классических стрелок.
- Форма вдохновлена эргономикой Wii Remote: вытянутый мягкий корпус и небольшой тактильный акцент.
- Кольца получили сдержанный сатиновый материал; тёмная контурная оболочка Rotate убрана.
- Механика вращения и зоны захвата сохранены; Move и Scale не изменялись.
- Добавлены проверки геометрии новых наконечников.

# Changelog

## 1.2.39 — Wii-style icon-first interface
- Extended the brush icon approach to the main workspace: project, export, view, drawing-plane, timeline and transform actions now use compact icons.
- Added localized hover/focus tooltips using the existing four-language title translations.
- Kept control IDs and event wiring unchanged; the existing mode badge color rules were not modified.
- Touch users can reveal the same tooltip by focusing/tapping a control; visible labels remain available to assistive technology.
- Drawing, 3D, camera, Smart Anchor and transform logic unchanged.


## 1.2.26 — Sims-inspired Move Arrowheads
- Наконечники Move переработаны по визуальному принципу The Sims 4 High-Poly Gizmos: острая вершина, плавный конический профиль и расширенная округлая юбка у основания.
- Профиль наконечника сглажен сплайном и построен с повышенной радиальной детализацией.
- Основания стрелок заменены на округлые профилированные муфты.
- Сохранены бело-серебристая базовая палитра, тёмная обводка, активная цветовая подсветка и зоны захвата.
- Добавлены тесты новой геометрии наконечников и оснований.

## 1.2.25 — Sculpted Arrows & Dark Outlines
- Стрелки Move заменены на более плавные наконечники с округлым плечом и мягким профилем High-Poly.
- Для видимых элементов Move, Rotate и Scale добавлена тонкая тёмная контурная оболочка, подчёркивающая силуэт на светлой сетке.
- Контур остаётся нейтральным при активации оси; основная поверхность продолжает менять цвет по системе Neutral Gizmo.
- Соединительные элементы Scale переведены с тонкой линии на объёмный цилиндрический элемент с контуром.
- Зоны захвата и Transform Core сохранены; добавлены тесты контуров и новой геометрии наконечников.

## 1.2.24 — Neutral Gizmo System
- Все манипуляторы Move, Rotate и Scale переведены на нейтральную бело-серебристую базовую палитру.
- Цвет оси появляется только на элементе, с которым пользователь взаимодействует; при наведении и захвате используется единый активный акцент.
- Добавлена подсветка активного элемента и возврат к исходному нейтральному виду после завершения или отмены операции.
- Сохранены геометрия, зоны захвата, расчёты Transform Core и числовая обратная связь.
- Добавлены проверки нейтрального состояния, активации оси и восстановления материалов.


## 1.2.23 — Move Gizmo Refinement
- Добавлен центральный узел манипулятора с компактной сферической сердцевиной и воротником.
- Утолщены и уточнены осевые элементы; добавлены основания стрелок.
- Плоскостные маркеры переработаны в цельные площадки с внутренней вставкой и соединительными опорами.
- Подсветка при наведении теперь усиливает emissive-акцент, слегка увеличивает активную группу и корректно восстанавливает исходные параметры материалов.
- Логика Transform Core, координатные расчёты и захват указателя не менялись.
- Полный набор автоматических тестов: 123 теста.

## 1.2.22 — Move Gizmo Visual Redesign
- Заменены стандартные ArrowHelper на объёмные осевые маркеры с более мягкой цветовой палитрой.
- Добавлены объёмные плоскостные маркеры и увеличенные зоны захвата сохранены.
- Добавлена подсветка активной оси при наведении.
- Добавлена контекстная числовая обратная связь во время преобразования.
- Transform Core и алгоритмы перетаскивания не изменялись.


## 1.2.21 — Transform Gizmo Interaction

- Расширены невидимые зоны захвата осей перемещения, колец вращения и маркеров масштабирования; они работают не только с касанием/пером, но и с мышью.
- Сохранён приоритет точного попадания по видимому элементу, расширенные зоны используются как допуск при небольшом промахе.
- Усилена читаемость манипуляторов: более заметные стрелки, кольца и маркеры масштабирования.
- При начале трансформации указатель явно захватывается canvas, поэтому движение продолжается за пределами видимой ручки до отпускания кнопки.
- Добавлены тесты наличия hit-зон для всех осей и режимов; полный набор: 121 тест.

## 1.2.20 — Procedural Geometry Stack UI

- Added a procedural stack panel for selected 3D primitives.
- Added Transform Geometry operations with editable translation, rotation and scale.
- Added enable/disable, reorder and remove controls for stack operations.
- Stack edits evaluate from the original primitive geometry, refresh the visible mesh and schedule project autosave.
- Added undo/redo support for stack edits and independent Geometry Instances when duplicating a primitive.
- Added Russian and English interface strings.

## 1.2.19 — First Geometry Modifier

- Добавлена штатная операция `transform` в Geometry Operation Registry.
- Поддерживаются локальные перенос, вращение Euler XYZ (радианы) и положительный масштаб.
- Корректно обновляются позиции, нормали и касательные; топология, группы, UV и остальные атрибуты сохраняются.
- Операция работает с Geometry Data payload и не изменяет исходный asset или параметры стека.
- Нулевой и отрицательный масштаб пока отклоняются: отражение требует отдельной обработки winding и tangent handedness.
- Добавлены тесты вычисления и применения трансформации к Three.js Mesh.

## 1.2.18 — Geometry Data Adapter

- Добавлен адаптер `BufferGeometry` ↔ JSON-совместимый Geometry Data payload.
- Переносятся атрибуты вершин (включая типы массивов и normalized), индекс, группы материалов и drawRange.
- Перед восстановлением проверяются формат, размерности атрибутов, конечность чисел и диапазоны индексов.
- Geometry Bindings получил отдельный путь вычисления процедурного стека на снимке исходной геометрии и безопасного применения результата к Mesh.
- Добавлен сброс к исходной геометрии; повторное вычисление не накапливает изменения поверх уже применённого результата.
- Адаптер добавлен в офлайн-кеш. Реальные модификаторы и UI стека пока не добавлены.

## 1.2.17 — Geometry Operations Foundation

- Добавлен независимый от Three.js реестр процедурных операций с проверкой определений и типов входной/выходной геометрии.
- Добавлен последовательный исполнитель Geometry Stack: операции получают результат предыдущего шага, отключённые шаги пропускаются.
- Неизвестная операция, несовместимый тип или ошибка вычисления останавливают стек и возвращают диагностическую запись вместо ложного успешного результата.
- Вычислитель подключён к Geometry Bindings; вычисление пока возвращает отдельный payload и не изменяет исходный Three.js-меш.
- Конкретные алгоритмы (Boolean, Bevel, Subdivision и другие) намеренно не добавлены на этом этапе: сначала фиксируется контракт расширения.
- Новый модуль включён в офлайн-кеш; добавлены тесты реестра, порядка выполнения, валидации и интеграции.

## 1.2.16 — Geometry Core: Primitive Integration

- Подключены существующие Three.js-примитивы к Geometry Core через независимый адаптер `geometryBindings.js`.
- Каждый примитив получает Geometry Asset и Geometry Instance; экземпляры могут ссылаться на общий asset и иметь независимые процедурные стеки.
- Идентификаторы Geometry Asset / Instance и описания операций сохраняются в JSON-проектах и восстанавливаются при загрузке.
- Формат остаётся обратно совместимым: поле `geometry` необязательно, старые проекты продолжают загружаться.
- Новый модуль добавлен в офлайн-кеш. Полный набор: 89 тестов.
- Процедурные операции пока хранятся как данные и не изменяют Three.js-меш: вычислитель операций и UI стека — отдельные следующие этапы.

## 1.2.15 — Geometry Foundation (начальный каркас)

- Добавлен независимый от Three.js модуль `geometryCore.js` с базовой моделью Geometry Asset и Geometry Instance.
- Несколько экземпляров могут ссылаться на один Geometry Asset, сохраняя собственные процедурные стеки операций.
- Добавлены операции управления стеком: добавление, изменение параметров, включение/отключение, перестановка и удаление.
- Добавлены revision-счётчики для отслеживания изменений исходной геометрии и экземпляров.
- Новый модуль пока изолирован от пользовательского интерфейса и формата проектов: интеграция будет отдельным следующим шагом.
- Добавлены тесты модели данных; полный набор: 86 тестов.

## 1.2.14 — Smart Anchor по умолчанию в 3D

- Smart Anchor автоматически включается при входе в режим 3D и отключается при возврате в 2D; отдельная кнопка на панели больше не требуется.
- Наведение на существующий 3D-штрих подсвечивает до трёх ближайших кандидатов. Щелчок выбирает кандидата, `Tab` переключает кандидатов, `Enter` закрепляет точку, `Esc` отменяет выбор или снимает якорь.
- При закреплённом якоре новые штрихи начинаются из сохранённой мировой XYZ-точки и заканчиваются свободно; якорь можно использовать для нескольких штрихов.
- Если рядом нет существующей линии, обычное рисование на пустом месте продолжается без блокировки. Режим трансформации и ластик не перехватываются Smart Anchor.
- Наведение и выбор не изменяют исходную геометрию.

## 1.2.12 — 2026-11-27

- Экранная плоскость стала режимом рисования по умолчанию: движение курсора совпадает с видимым направлением штриха и не превращается незаметно в движение по глубине.
- Удержание пробела перед началом штриха включает отдельный жест глубины: горизонтальное движение идёт вправо/влево относительно камеры, вертикальное — в сцену/к зрителю. Режим фиксируется на весь штрих.
- XY, XZ и YZ остаются доступными как фиксированные мировые плоскости; экранная сетка поворачивается вместе с видом.
- Кнопка «Вид» отключается для экранной плоскости, поскольку она уже ориентирована по камере.

## 1.2.11 — 2026-11-27

- Обычное 3D-рисование больше не ищет соседние штрихи и не подменяет глубину автоматически.
- Сетка отвечает только за отображение: выбранная плоскость и её координата работают независимо от её видимости.
- Координату рабочей плоскости можно менять числом при скрытой сетке; доступна рамка-предпросмотр плоскости.
- Добавлена отдельная команда «Взять глубину с линии»: следующий щелчок по существующему штриху копирует его координату по нормали выбранной плоскости.
- Привязка к узлам остаётся отдельной функцией и включается кнопкой «Привязка» или удержанием Ctrl.

## 1.2.10 — 2026-11-25

- При скрытой сетке 3D-кисть берёт глубину со штриха рядом с указателем или продолжает в рабочей плоскости. Режим «Авто» выбирает плоскость по ракурсу.
- Ctrl и «Привязка» соединяют штрихи с существующими линиями. На пустом месте действует привязка к узлам.
- Поле точной координаты доступно при включённой сетке.

## 1.2.9 — 2026-11-24

- Ctrl временно привязывает начало и конец 3D-штриха к узлам сетки. Привязка работает и при скрытой сетке.
- Рабочая плоскость, её координата и кнопка «Привязка» сохраняют выбранную видимость сетки.

## 1.2.8 — 2026-11-24

- «Задать направление» включает управление сценой и показывает синюю точку рядом со значком выбранной камеры или света.
- В 3D кисть рисует на фиксированной рабочей плоскости XY, XZ или YZ. Можно задать координату плоскости, посмотреть на неё прямо и привязать концы штрихов к узлам сетки.
- По умолчанию 3D-кисть рисует в XY на Z = 0. Поворот рабочего вида сохраняет координаты плоскости.

## 1.2.7 — 2026-11-23

- В новом проекте есть активная камера и направленный свет.
- Если в сцене нет камеры, ручное сохранение проекта и экспорт PNG, ZIP и MP4 предлагают добавить камеру. Черновик продолжает сохраняться автоматически.

## 1.2.6 — 2026-11-23

- Исправлена блокировка рисования и перемещения фигур сразу после запуска. Холст теперь корректно определяет, когда перетаскивается камера, свет или точка направления.
- Escape в панели «Слои и сцена» сначала завершает управление камерой и светом. При выходе из режима скрывается подсказка о точке направления.
- Обновлён кеш офлайн-режима и добавлен тест на начальное состояние перетаскивания.

## 1.2.5 — 2026-11-22

- Исправлен выход из режима управления камерой и светом при выборе кисти, ластика, примитива и инструментов трансформации.
- `Escape`, переключение 2D/3D и включение Orbit также корректно завершают режим управления сценой.
- Исправлена безопасная обработка `pointerdown` в toolbar: проверка `closest()` не падает на нестандартной цели события.
- Обновлён ключ Service Worker cache для исключения подхвата JS/CSS от предыдущей сборки на том же localhost-порту.
- Сохранены визуальные подсказки размещения (зелёная/красная зона), гибридное управление камерой/светом и расширенный зум.

# Changelog

## 1.2.39 — Wii-style icon-first interface
- Extended the brush icon approach to the main workspace: project, export, view, drawing-plane, timeline and transform actions now use compact icons.
- Added localized hover/focus tooltips using the existing four-language title translations.
- Kept control IDs and event wiring unchanged; the existing mode badge color rules were not modified.
- Touch users can reveal the same tooltip by focusing/tapping a control; visible labels remain available to assistive technology.
- Drawing, 3D, camera, Smart Anchor and transform logic unchanged.


## 1.2.4 — подсказка размещения объектов

**Добавлено**
- Во время перемещения фигур отображается цветная область размещения: зелёная при отсутствии обнаруженных проблем, красная при возможном пересечении с другими объектами или проникновении ниже пола сцены.
- В 2D наложения оцениваются по пересечению габаритов на плоскости рисунка; в 3D проверяются объёмные и плоские объекты. Штрихи также учитываются как возможные препятствия.
- Подсказка дополнена коротким текстовым статусом. Она не блокирует намеренное наложение объектов.

**Ограничения**
- Проверка пересечений ориентировочная и использует ограничивающие прямоугольные объёмы. Для круга, звезды, тора и других сложных форм возможны предупреждения без фактического пересечения контуров.
- Проверка пола выполняется в 3D при включённой сцене с полом и тенями.
- Направление камеры и света по-прежнему задаётся перетаскиванием визуальной точки-цели; точные координаты и углы остаются в дополнительных настройках.

## 1.2.3 — расширенный масштаб холста

**Изменено**
- Диапазон приближения увеличен: минимальная дистанция камеры уменьшена с 0.15 до 0.0001, максимальная увеличена с 15 до 10000.
- Плоскости отсечения камеры адаптируются к дистанции просмотра: при сильном приближении геометрия не должна исчезать из-за фиксированного near plane.
- Масштабирование по-прежнему привязано к точке под курсором или центру жеста, поэтому можно приближаться к конкретной детали.
- Версия Service Worker-кеша обновлена, чтобы браузер не использовал старую логику масштаба.

**Примечание**
- Диапазон не бесконечный: нижняя граница оставлена для устойчивости вычислений WebGL и глубины изображения.

## 1.2.2 — гибридное управление камерой и светом

**Добавлено**
- Перемещение камеры и света прямым перетаскиванием цветного значка — без необходимости использовать XYZ-оси.
- Отдельный режим задания направления: выбранный объект получает визуальную линию и перетаскиваемую точку-цель. Перемещение точки меняет направление камеры или света.
- Контекстные настройки: для камеры — ширина кадра и предпросмотр; для света — яркость, цвет и ширина луча.
- Точные координаты и углы перенесены в раскрываемый раздел; XYZ-манипулятор можно включить отдельно.
- Поворот камеры и света через точку направления поддерживает отмену/повтор и сохраняется как действие истории.

**Совместимость**
- Существующий манипулятор осей и числовые поля сохранены как дополнительные инструменты.
- Обновлена версия кеша Service Worker для загрузки новой оболочки и стилей.

## 1.2.1 — режим управления камерами и светом

**Добавлено**
- Отдельный режим взаимодействия с камерами и источниками света: при включении все их значки сразу появляются на холсте и визуально выделяются.
- В режиме взаимодействия щелчки по холсту не рисуют и не выбирают обычные примитивы; выбор и перемещение камеры/света выполняются через их значки и манипулятор.
- Навигация по виду и жесты двумя пальцами сохранены; числовые поля панели остаются доступными.
- Добавлена подсказка о временно отключённых рисовании и выборе фигур.

## 1.2.0 — перо и планшет

**Добавлено (планшет и жесты)**
- Жесты двумя пальцами: сдвиг, масштаб и поворот холста (поворот включается после ~8°). Работает в 2D и в 3D; точка под пальцами остаётся на месте. Колесо мыши и щипок на тачпаде масштабируют холст.
- Тап двумя пальцами — отменить, тремя — повторить.
- Кнопка 🎯 и клавиша `Home` возвращают исходный вид. При переключении 2D/3D вид сбрасывается.
- Планшетный интерфейс: на сенсорных экранах кнопки не меньше 48 px, панель слоёв сворачивается (📑), панели переносятся на узких экранах, учтены вырез камеры и скруглённые углы, портретная и альбомная ориентации.
- Установка как приложения (PWA): иконка, полноэкранный режим, работа без интернета (`manifest.webmanifest`, `sw.js`).
- Тесты: математика жестов, офлайн-кеш (все файлы программы перечислены в `sw.js`, иконки нужного размера).

**Добавлено (перо)**
- Давление пера: толщина штриха зависит от нажима, при очень лёгком нажиме линия ещё и бледнее. Работает для всех кистей, сохраняется в проекте (старые файлы открываются как раньше).
- Сглаживание линии пера, обработка coalesced events (быстрая линия больше не ломается).
- Защита от ладони: пока перо рядом с экраном, касания пальцем игнорируются; слишком большое пятно касания тоже считается ладонью. Если перо коснулось во время «штриха» пальца, штрих пальца отменяется.
- Обратный конец пера и боковая кнопка стирают. Настройка «Рисовать пальцем» в меню настроек кисти.

**Исправлено**
- Второй палец или парящее перо больше не добавляют точки в чужой штрих.

## 1.1.0

**Исправлено**
- Undo/redo разрушал сцену (пропадали свет, плоскость и фигуры) и отменял один крошечный отрезок вместо штриха. История переписана.
- Ластик на самом деле не стирал, а рисовал белым. Теперь стирает части штрихов и отменяется.
- Яркость и контраст не применялись. Теперь работают на экране и в PNG.
- Удаление среднего слоя путало объекты между слоями; «Удалить слой» удалял последний слой, а не выбранный.
- Кисть рисовала одновременно с перемещением фигур.
- В PNG попадали служебные «ручки» и рамки выделения.
- Фигуры вставлялись друг на друга в одной точке; мерцание плоских фигур (z-fighting).
- Three.js грузился со Skypack (сервис мог отвечать ошибкой 500 и ломал сайт) — теперь лежит в `vendor/`.
- Дублирование точки входа и обработчиков `resize`, мёртвый код.

**Добавлено**
- Настоящая толщина линий, частичный ластик, штрих как один объект.
- Сохранение и открытие проекта, автосохранение.
- Порядок слоёв, переименование слоёв, копирование фигур, undo для перемещения/поворота/масштаба/удаления.
- Экспорт PNG с прозрачным фоном и увеличением.
- Русский и английский интерфейс, справка, Pointer Events (касания и перо), подсказки и aria-подписи.
- Тесты и CI.

## Smart Anchor — hover snapping update (2026-11-28)
- Smart Anchor now selects the nearest stroke point automatically while hovering in 3D.
- Pointer down starts drawing immediately at the hovered anchor; no Enter confirmation or Esc release is required.
- Tab remains available to cycle through nearby candidates.
- Empty canvas continues to use ordinary drawing.


## 1.2.47 — Mobile workspace layout

- Reworked the 3D control dock on narrow screens into a predictable two-column layout.
- Kept translated labels visible beside the 3D controls on phones; added the missing localized depth-pick label.
- Added a three-column compact layout for landscape phone orientation.
- Prevented touch-triggered focus from converting temporary tooltips into persistent tooltips.
- Kept drawing, Smart Anchor, scene, camera, and tool behavior unchanged.


## 1.2.50 — Upward primitive picker
- Portalled the primitive picker to the document body to prevent clipping by the bottom drawing dock.
- Anchored the picker above the dock with viewport-aware width and height.
- Added upward slide-in motion, internal scrolling, and resize/visual-viewport repositioning.
- Kept primitive selection and creation logic unchanged.


## 1.5.0-alpha.6 — Single-object and group movement

- Dragging directly on an object now isolates that object from an existing multi-selection.
- Moving a multi-selection as a group remains available through the shared transform gizmo.
- Added regression coverage for the body-drag selection policy.


## 1.5.0-alpha.9 — Scene Outliner SVG icon pass

- Replaced placeholder text symbols in Scene Outliner rows and group controls with a consistent SVG icon set.
- Added reusable sprite and standalone SVG assets in `icons/outliner/`.
- Updated offline precache and cache version.

## [1.5.0-alpha.12] - 2026-12-09

- Added immediate visual state feedback for visibility and lock toggles in Hybrid Layers.
- Added animated collapse/expand feedback for layer and group contents.
- Preserved reduced-motion accessibility support.

## [1.5.0-alpha.11] - 2026-12-09

- Расширена правая панель слоёв и структуры сцены на широких экранах; адаптивные ограничения сохранены для небольших экранов.
- Добавлена ненавязчивая CSS-анимация выбора, нажатия кнопок и подтверждения действий в Outliner.
- Добавлена доступная строка обратной связи `aria-live`; без сторонних библиотек и новых runtime-зависимостей.
- Учитывается `prefers-reduced-motion`.

## [1.5.0-alpha.10] - 2026-12-09
- Combined the Layers list and Scene Outliner into a single expandable hierarchy.
- Added layer-level visibility and locking controls; layer locks prevent object selection and transforms.
- Persisted layer lock state while retaining compatibility with older project files.
- Added translated labels and compact tree styling.

## 1.5.0-alpha.14 — Hybrid Layers hierarchy

- Added recursive nested groups and subgroup creation.
- Added inherited visibility and lock behavior through group ancestry.
- Added project serialization for group parent relationships (project format v10).
- Added recursive selection, deletion and ungroup reparenting behavior.

## 1.5.0-alpha.15
- Исправлена синхронизация панели Hybrid Layers после изменений структуры и состояния элементов.
- Иконки видимости объектов отображают локальное состояние, отдельно от унаследованной видимости группы.
- Обновление панели выполняется после завершения асинхронных операций.


## 1.5.0 Alpha.16
- Исправлен отсутствующий импорт `updateLayerList` в `objectPanel.js`, из-за которого общий механизм обновления панели аварийно завершался.
- Добавлен регрессионный тест для синхронизации дерева и списка слоёв.

## 1.5.0-alpha.25 — First Visual Sketch Recognition
- Added geometric face-like sketch detection across independent strokes.
- Added face/rожица/smiley search integration and multi-stroke selection preview.
- Added regression coverage for simple face arrangements and negative cases.

## 1.5.0-alpha.26
- Improved Catarse Intelligence visual sketch analysis using stroke-shape descriptors and spatial composition scoring.
- Search results now expose a visual hypothesis and heuristic match score.


## 1.5.0-alpha.27 — Visual result grouping
- Tightened visual clustering to use local nearest-neighbour spacing instead of a scene-wide radius.
- Kept spatially separate face-like drawings as independent search results, including when they share one layer.
- Visual results now display as “Рисунок: лицо” with the number of contributing strokes, rather than inheriting the name of the first stroke.
- Selecting a visual result selects only the strokes supporting that hypothesis.

## 1.5.0-alpha.31
- Added the first dependency-free C/WebAssembly Vision Core prototype with a fixed-memory, compact INT8 inference interface.
- Added a JavaScript bridge and automated WASM contract tests. This is not yet a trained recognizer and is not connected to the search UI.

## 1.5.0-alpha.32
- Added a native C training pipeline and a bundled INT8 model for six synthetic sketch classes.
- Added binary model loading to the portable CPU-only WebAssembly Vision Core.
- Documented synthetic-only validation and current recognition limitations.

## 1.5.0-alpha.34 — Assistant / Outliner search unification

- The Assistant Panel now temporarily hides the duplicate Smart Search field in the Layers / Scene panel while the assistant is expanded; closing or minimizing the assistant restores the existing outliner search.
- Both entry points continue to use the same `smartSearch.js` vocabulary and scene-search implementation; no second search engine was introduced.
- Added explicit capability-question routing so prompts such as “А что ты ещё умеешь?” are answered with the assistant's supported capabilities instead of being treated as object searches.
- Added regression tests for capability-intent routing and registered the new helper in the offline precache.
