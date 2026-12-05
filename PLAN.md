# План проекта

- [x] Шаг 1: Заполнение `local_businesses.md` пользователем (15–20 точек из Нижнего Новгорода).
  - Сейчас в базе 17 точек (6 + 11 новых из обновлённого `local_businesses.md`); дублей нет. Общие вторые телефоны: Козицкого, Усилова, СНТ Пионер (один номер +7 (904) 063-36-87) — вероятно один владелец, это не дубль.
- [x] Шаг 2: Парсинг и очистка данных в `data/businesses.json` (проверка на дубли).
  - 6 точек, дублей по названию / адресу / телефону нет (`build.js` проверяет дубли при каждой сборке).
  - Протектор: ссылка на карты в исходнике — просто `https://yandex.ru`, нужна ссылка на карточку организации.
  - Студенческая: точного адреса нет, только ориентир.
- [ ] Шаг 3: Создание одного эталонного шаблона и контента для самого полного сервиса + проверка на контрольном сервисе без фото.
  - [x] Шаблон `template/template.html` + `template/styles.css`, сборка `build.js`.
  - [x] Эталон: `protektor` (3 фото, цены). Контрольный: `autsayd` (без фото, с ценами).
  - [x] `content/protektor.json`, `content/autsayd.json`.
  - [x] Сборка: `build.ps1` (PowerShell, порт `build.js`; Node.js и Python на машине нет) → `dist/`.
  - [ ] Проверка пользователем.
- [x] Шаг 4: контент для остальных точек (`progress`, `studencheskaya`, `master-shin`, `trekshin`) создан субагентами `page-writer`.
- [x] Шаг 5: фактчекинг всех 6 `content/*.json` выполнен (`fact-checker`); часы работы смягчены до «график уточняйте по телефону», домысел в `master-shin` исправлен.
  - Расхождения источников: `local_businesses.md` не содержит записи Протектора и не подтверждает часть пунктов «За что хвалят» (источник правды — `businesses.json`).
- [ ] Шаг 6: Сборка статики в `dist/` — выполнена (`powershell -ExecutionPolicy Bypass -File build.ps1`, 17 страниц + индекс); деплой выполнен: https://maksimmarinov216-hue.github.io/nn-shinomontazh-demo/ (репо `maksimmarinov216-hue/nn-shinomontazh-demo`, исходники в `main`, собранный `dist/` — в ветке `gh-pages`).

## Раунд 2 (11 новых точек)
- [x] Добавлены в `data/businesses.json`: avers, golubeva, internatsionalnaya, kozitskogo, nakhimova, komsomolskoe, usilova, lesnaya, pioner, tereshkova, elitavto (прежние 6 не менялись).
- [x] `content/*.json` для них написаны 3 `page-writer`; фактчекинг выполнен, мелкие домыслы в avers, golubeva, komsomolskoe, pioner, tereshkova исправлены.
- Блок «За что хвалят» скрыт у 10 из 11 новых точек: в исходнике нет сути отзывов (только у Аверс есть).
- Фото: в `photos/` лежит только `avers1.webp` (+ protector1–3); остальные файлы из `local_businesses.md` не найдены, страницы без галереи.
- Elit Avto — автосервис с шиномонтажом, а не чистый шиномонтаж.
