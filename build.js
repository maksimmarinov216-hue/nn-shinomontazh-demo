#!/usr/bin/env node
// Сборка демо-лендингов: data/businesses.json + content/{slug}.json + template/ → dist/
// Без зависимостей. Запуск: node build.js [slug ...]   (без аргументов — все, у кого есть content)

'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const TEMPLATE = fs.readFileSync(path.join(ROOT, 'template', 'template.html'), 'utf8');
const businesses = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'businesses.json'), 'utf8'));

const DEMO_TEXT = 'Демо-концепт, не официальный сайт, удалим по первой просьбе';

// ---------- утилиты ----------
const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

// {{key}} — экранированная вставка, {{{key}}} — сырой HTML,
// <!--IF key-->...<!--ENDIF key--> — блок выводится, только если значение truthy.
function render(tpl, vars) {
  let out = tpl, prev;
  do { // повторяем, пока есть вложенные IF
    prev = out;
    out = out.replace(/<!--IF (\w+)-->([\s\S]*?)<!--ENDIF \1-->/g, (_, key, inner) => (vars[key] ? inner : ''));
  } while (out !== prev);
  out = out.replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => (vars[k] ?? ''));
  out = out.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in vars)) throw new Error(`В шаблоне неизвестная переменная {{${k}}}`);
    return esc(vars[k] ?? '');
  });
  return out;
}

function fail(msg) { console.error('✖ ' + msg); process.exitCode = 1; }

// ---------- проверка базы ----------
function checkDuplicates(list) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-zа-яё0-9]/gi, '');
  for (const field of ['slug', 'name', 'phoneTel', 'address']) {
    const seen = new Map();
    for (const b of list) {
      const key = norm(b[field]);
      if (!key) continue;
      if (seen.has(key)) fail(`Дубль по полю ${field}: ${seen.get(key)} и ${b.slug}`);
      seen.set(key, b.slug);
    }
  }
}

// ---------- переменные страницы ----------
function buildVars(b, c) {
  const services = b.services || [];
  const hasPrices = services.some((s) => s.price);

  const servicesHtml = services.map((s) => hasPrices
    ? `<li><span>${esc(s.name)}</span><span class="price${s.price ? '' : ' price--ask'}">${esc(s.price || 'уточняйте по телефону')}</span></li>`
    : `<li>${esc(s.name)}</li>`).join('');

  const photos = (b.photos || []).filter((p) => fs.existsSync(path.join(ROOT, p)));
  const galleryHtml = photos.map((p, i) =>
    `<img src="img/${esc(path.basename(p))}" alt="${esc(b.name)} — фото ${i + 1}" loading="${i ? 'lazy' : 'eager'}" decoding="async">`).join('');

  const praise = (c.praise || []).filter(Boolean).slice(0, 3);
  const praiseHtml = praise.map((p) => `<li>${esc(p)}</li>`).join('');

  const rating = b.rating && b.rating.value ? b.rating : null;
  const ratingCount = rating && rating.count
    ? `${rating.count} ${plural(rating.count, 'оценка', 'оценки', 'оценок')}`
    : 'рейтинг';

  // Маршрут: карточка организации, если есть; иначе поиск по реальному адресу.
  const routeUrl = b.mapsUrl || `https://yandex.ru/maps/?text=${encodeURIComponent(b.address)}`;
  const reviewsUrl = b.mapsUrl ? b.mapsUrl.replace(/\/?$/, '/') + 'reviews/' : '';

  const hours = b.hours || {};
  const hoursBadge = c.statusBadge || (hours.is24x7 ? 'Работаем 24/7' : hours.text || '');

  return {
    name: b.name,
    seoTitle: c.seoTitle || b.name,
    seoDescription: c.seoDescription || '',
    tagline: c.tagline || '',
    place: [b.area, b.addressShort || b.address].filter(Boolean).join(' · '),
    hoursBadge,
    badgeClass: hours.is24x7 ? ' badge--live' : '',
    phone: b.phone,
    phoneTel: b.phoneTel,
    phoneNote: b.phoneNote || '',
    routeUrl,
    reviewsUrl,
    hasPrices,
    noPrices: !hasPrices && services.length > 0,
    hasServices: services.length > 0,
    servicesHtml,
    hasPhotos: photos.length > 0,
    galleryHtml,
    hasPraise: praise.length > 0,
    hasRating: !!rating,
    ratingValue: rating ? rating.value.toFixed(1).replace('.', ',') : '',
    ratingCount,
    praiseHtml,
    address: b.address,
    hoursText: hours.text || 'уточняйте по телефону',
    hoursNote: hours.note || '',
    _photos: photos,
  };
}

// ---------- обязательные проверки готовой страницы ----------
function verifyPage(slug, html) {
  const bars = html.split(DEMO_TEXT).length - 1;
  if (bars < 2) fail(`${slug}: демо-плашка должна быть вверху и внизу (найдено ${bars})`);
  if (!/<meta name="robots" content="noindex, nofollow">/.test(html)) fail(`${slug}: нет noindex, nofollow`);
  if (/\{\{|<!--(IF|ENDIF)/.test(html)) fail(`${slug}: остались незаполненные плейсхолдеры`);
}

// ---------- сборка ----------
function main() {
  checkDuplicates(businesses);

  const only = process.argv.slice(2);
  const targets = businesses.filter((b) =>
    (only.length ? only.includes(b.slug) : true) &&
    fs.existsSync(path.join(ROOT, 'content', `${b.slug}.json`)));

  if (only.length) {
    for (const s of only) if (!targets.find((b) => b.slug === s)) fail(`Нет данных или content/${s}.json`);
  }

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'template', 'styles.css'), path.join(DIST, 'assets', 'styles.css'));
  fs.copyFileSync(path.join(ROOT, 'template', 'fx.js'), path.join(DIST, 'assets', 'fx.js'));
  fs.writeFileSync(path.join(DIST, '.nojekyll'), '');

  const built = [];
  for (const b of targets) {
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${b.slug}.json`), 'utf8'));
    const vars = buildVars(b, c);
    const html = render(TEMPLATE, vars);
    verifyPage(b.slug, html);

    const outDir = path.join(DIST, b.slug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html);
    if (vars._photos.length) {
      fs.mkdirSync(path.join(outDir, 'img'), { recursive: true });
      for (const p of vars._photos) fs.copyFileSync(path.join(ROOT, p), path.join(outDir, 'img', path.basename(p)));
    }
    built.push(b);
    console.log(`✔ ${b.slug}  (фото: ${vars._photos.length}, цены: ${vars.hasPrices ? 'да' : 'нет'})`);
  }

  // Служебная страница-оглавление для проверки (тоже noindex)
  const list = built.map((b) => {
    const area = b.area ? `<span class="demo-card__area">${esc(b.area)}</span>` : '';
    return `<li><a class="demo-card glass" href="${esc(b.slug)}/"><span class="demo-card__name">${esc(b.name)}</span>${area}</a></li>`;
  }).join('');
  fs.writeFileSync(path.join(DIST, 'index.html'), `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#090B10"><title>Демо-концепты</title>
<script>document.documentElement.classList.add('js');</script>
<link rel="stylesheet" href="assets/styles.css"></head><body>
<div class="ambient" aria-hidden="true"><span class="orb orb--1"></span><span class="orb orb--2"></span><span class="orb orb--3"></span></div>
<div class="demo-bar glass" role="note">${DEMO_TEXT}</div>
<main class="wrap"><header class="index-head reveal"><h1>Демо-концепты</h1><p>Шиномонтажи Нижнего Новгорода · ${built.length} стр.</p></header>
<ul class="demo-grid reveal">${list}</ul></main>
<div class="demo-bar demo-bar--bottom glass" role="note">${DEMO_TEXT}</div>
<script src="assets/fx.js" defer></script>
</body></html>`);

  console.log(`Готово: ${built.length} стр. → dist/`);
}

main();
