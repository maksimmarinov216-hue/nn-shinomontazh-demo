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
<style>:root{--bg:#030508;--text:#fff;--muted:#94A3B8;--sky:#38BDF8;--violet:#A855F7;--line:rgba(255,255,255,.12)}*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(60% 40% at 20% 0%,rgba(56,189,248,.18),transparent),radial-gradient(50% 40% at 90% 10%,rgba(168,85,247,.18),transparent),var(--bg);color:var(--text);font:16px/1.5 Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}.wrap{max-width:1120px;margin:0 auto;padding:16px}.glass{background:rgba(255,255,255,.04);border:1px solid var(--line);backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);border-radius:24px}.demo-bar{padding:10px 16px;text-align:center;font-size:13px;color:var(--muted);border-radius:0}h1{margin:24px 0 4px;font-size:28px}.index-head p{margin:0 0 20px;color:var(--muted)}.demo-grid{list-style:none;margin:0;padding:0;display:grid;gap:12px}.demo-card{display:flex;flex-direction:column;gap:4px;padding:16px 18px;color:inherit;text-decoration:none;transition:transform .2s,border-color .2s}.demo-card:hover{transform:translateY(-2px);border-color:var(--sky)}.demo-card__name{font-weight:700}.demo-card__area{color:var(--muted);font-size:14px}@media(min-width:640px){.demo-grid{grid-template-columns:repeat(2,1fr)}}@media(min-width:960px){.demo-grid{grid-template-columns:repeat(3,1fr)}h1{font-size:40px}}</style></head><body>
<div class="demo-bar glass" role="note">${DEMO_TEXT}</div>
<main class="wrap"><header class="index-head "><h1>Демо-концепты</h1><p>Шиномонтажи Нижнего Новгорода · ${built.length} стр.</p></header>
<ul class="demo-grid ">${list}</ul></main>
<div class="demo-bar demo-bar--bottom glass" role="note">${DEMO_TEXT}</div>
</body></html>`);

  console.log(`Готово: ${built.length} стр. → dist/`);
}

main();
