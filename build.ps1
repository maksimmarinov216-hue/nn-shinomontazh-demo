# Сборка демо-лендингов: data/businesses.json + content/{slug}.json + template/ -> dist/
# Порт build.js на PowerShell (встроен в Windows, ничего устанавливать не нужно).
# Запуск:  powershell -ExecutionPolicy Bypass -File build.ps1 [slug ...]
# Без аргументов собираются все точки, у которых есть content/{slug}.json.

param([string[]]$Slugs = @())

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
$Dist = Join-Path $Root 'dist'
$Utf8 = New-Object System.Text.UTF8Encoding($false)   # UTF-8 без BOM
$script:Failed = $false

function Read-Text([string]$p) { [System.IO.File]::ReadAllText($p, $Utf8) }
function Write-Text([string]$p, [string]$s) { [System.IO.File]::WriteAllText($p, $s, $Utf8) }

$Template = Read-Text (Join-Path $Root 'template\template.html')
$Businesses = @((Read-Text (Join-Path $Root 'data\businesses.json') | ConvertFrom-Json) | ForEach-Object { $_ })

$DemoText = 'Демо-концепт, не официальный сайт, удалим по первой просьбе'

# ---------- утилиты ----------
function Esc($s) {
    if ($null -eq $s) { return '' }
    ([string]$s).Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;').Replace("'", '&#39;')
}

function Get-Plural([int]$n, [string]$one, [string]$few, [string]$many) {
    $m10 = $n % 10; $m100 = $n % 100
    if ($m10 -eq 1 -and $m100 -ne 11) { return $one }
    if ($m10 -ge 2 -and $m10 -le 4 -and ($m100 -lt 12 -or $m100 -gt 14)) { return $few }
    return $many
}

function Fail([string]$msg) { [Console]::Error.WriteLine("x $msg"); $script:Failed = $true }

# {{key}} - экранированная вставка, {{{key}}} - сырой HTML,
# <!--IF key-->...<!--ENDIF key--> - блок выводится, только если значение истинно.
function Render([string]$tpl, [hashtable]$vars) {
    $out = $tpl
    $ifRe = [regex]'<!--IF (\w+)-->([\s\S]*?)<!--ENDIF \1-->'
    do {
        $prev = $out
        $out = $ifRe.Replace($out, [System.Text.RegularExpressions.MatchEvaluator]{
            param($m)
            if ($vars[$m.Groups[1].Value]) { $m.Groups[2].Value } else { '' }
        })
    } while ($out -ne $prev)
    $out = ([regex]'\{\{\{(\w+)\}\}\}').Replace($out, [System.Text.RegularExpressions.MatchEvaluator]{
        param($m)
        $v = $vars[$m.Groups[1].Value]; if ($null -eq $v) { '' } else { [string]$v }
    })
    $out = ([regex]'\{\{(\w+)\}\}').Replace($out, [System.Text.RegularExpressions.MatchEvaluator]{
        param($m)
        $k = $m.Groups[1].Value
        if (-not $vars.ContainsKey($k)) { throw "В шаблоне неизвестная переменная {{$k}}" }
        Esc $vars[$k]
    })
    $out
}

# ---------- проверка базы ----------
function Test-Duplicates($list) {
    foreach ($field in 'slug', 'name', 'phoneTel', 'address') {
        $seen = @{}
        foreach ($b in $list) {
            $key = ([string]$b.$field).ToLower() -replace '[^a-zа-яё0-9]', ''
            if (-not $key) { continue }
            if ($seen.ContainsKey($key)) { Fail "Дубль по полю ${field}: $($seen[$key]) и $($b.slug)" }
            $seen[$key] = $b.slug
        }
    }
}

# ---------- переменные страницы ----------
function Get-Vars($b, $c) {
    $services = @($b.services | Where-Object { $_ })
    $hasPrices = [bool]($services | Where-Object { $_.price })

    $servicesHtml = ($services | ForEach-Object {
        if ($hasPrices) {
            $cls = if ($_.price) { 'price' } else { 'price price--ask' }
            $txt = if ($_.price) { $_.price } else { 'уточняйте по телефону' }
            "<li><span>$(Esc $_.name)</span><span class=`"$cls`">$(Esc $txt)</span></li>"
        } else { "<li>$(Esc $_.name)</li>" }
    }) -join ''

    $photos = @($b.photos | Where-Object { $_ -and (Test-Path (Join-Path $Root $_)) })
    $i = 0
    $galleryHtml = ($photos | ForEach-Object {
        $i++
        $load = if ($i -gt 1) { 'lazy' } else { 'eager' }
        "<img src=`"img/$(Esc (Split-Path $_ -Leaf))`" alt=`"$(Esc $b.name) — фото $i`" loading=`"$load`" decoding=`"async`">"
    }) -join ''

    $praise = @($c.praise | Where-Object { $_ } | Select-Object -First 3)
    $praiseHtml = ($praise | ForEach-Object { "<li>$(Esc $_)</li>" }) -join ''

    $rating = if ($b.rating -and $b.rating.value) { $b.rating } else { $null }
    $ratingCount = 'рейтинг'
    if ($rating -and $rating.count) {
        $n = [int]$rating.count
        $ratingCount = "$n " + (Get-Plural $n 'оценка' 'оценки' 'оценок')
    }

    # Маршрут: карточка организации, если есть; иначе поиск по реальному адресу.
    $routeUrl = if ($b.mapsUrl) { $b.mapsUrl } else { 'https://yandex.ru/maps/?text=' + [uri]::EscapeDataString($b.address) }
    $reviewsUrl = if ($b.mapsUrl) { ($b.mapsUrl.TrimEnd('/')) + '/reviews/' } else { '' }

    $hours = $b.hours
    $is24 = [bool]($hours -and $hours.is24x7)
    $hoursBadge = if ($c.statusBadge) { $c.statusBadge }
                  elseif ($is24) { 'Работаем 24/7' }
                  elseif ($hours -and $hours.text) { $hours.text } else { '' }

    $ratingValue = ''
    if ($rating) { $ratingValue = ([double]$rating.value).ToString('0.0', [cultureinfo]::InvariantCulture).Replace('.', ',') }

    @{
        name = $b.name
        seoTitle = $(if ($c.seoTitle) { $c.seoTitle } else { $b.name })
        seoDescription = $(if ($c.seoDescription) { $c.seoDescription } else { '' })
        tagline = $(if ($c.tagline) { $c.tagline } else { '' })
        place = (@($b.area, $(if ($b.addressShort) { $b.addressShort } else { $b.address })) | Where-Object { $_ }) -join ' · '
        hoursBadge = $hoursBadge
        badgeClass = $(if ($is24) { ' badge--live' } else { '' })
        phone = $b.phone
        phoneTel = $b.phoneTel
        phoneNote = $(if ($b.phoneNote) { $b.phoneNote } else { '' })
        routeUrl = $routeUrl
        reviewsUrl = $reviewsUrl
        hasPrices = $hasPrices
        noPrices = (-not $hasPrices -and $services.Count -gt 0)
        hasServices = ($services.Count -gt 0)
        servicesHtml = $servicesHtml
        hasPhotos = ($photos.Count -gt 0)
        galleryHtml = $galleryHtml
        hasPraise = ($praise.Count -gt 0)
        hasRating = [bool]$rating
        ratingValue = $ratingValue
        ratingCount = $ratingCount
        praiseHtml = $praiseHtml
        address = $b.address
        hoursText = $(if ($hours -and $hours.text) { $hours.text } else { 'уточняйте по телефону' })
        hoursNote = $(if ($hours -and $hours.note) { $hours.note } else { '' })
        _photos = $photos
    }
}

# ---------- обязательные проверки готовой страницы ----------
function Test-Page([string]$slug, [string]$html) {
    $bars = ($html -split [regex]::Escape($DemoText)).Count - 1
    if ($bars -lt 2) { Fail "${slug}: демо-плашка должна быть вверху и внизу (найдено $bars)" }
    if ($html -notmatch '<meta name="robots" content="noindex, nofollow">') { Fail "${slug}: нет noindex, nofollow" }
    if ($html -match '\{\{|<!--(IF|ENDIF)') { Fail "${slug}: остались незаполненные плейсхолдеры" }
}

# ---------- сборка ----------
Test-Duplicates $Businesses

$targets = @($Businesses | Where-Object {
    ($Slugs.Count -eq 0 -or $Slugs -contains $_.slug) -and
    (Test-Path (Join-Path $Root "content\$($_.slug).json"))
})
foreach ($s in $Slugs) { if (-not ($targets | Where-Object { $_.slug -eq $s })) { Fail "Нет данных или content/$s.json" } }

if (Test-Path $Dist) { Remove-Item $Dist -Recurse -Force }
New-Item -ItemType Directory -Path (Join-Path $Dist 'assets') -Force | Out-Null
Copy-Item (Join-Path $Root 'template\styles.css') (Join-Path $Dist 'assets\styles.css')
Copy-Item (Join-Path $Root 'template\fx.js') (Join-Path $Dist 'assets\fx.js')
Write-Text (Join-Path $Dist '.nojekyll') ''

$built = @()
foreach ($b in $targets) {
    $c = Read-Text (Join-Path $Root "content\$($b.slug).json") | ConvertFrom-Json
    $vars = Get-Vars $b $c
    $html = Render $Template $vars
    Test-Page $b.slug $html

    $outDir = Join-Path $Dist $b.slug
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
    Write-Text (Join-Path $outDir 'index.html') $html
    if ($vars._photos.Count -gt 0) {
        New-Item -ItemType Directory -Path (Join-Path $outDir 'img') -Force | Out-Null
        foreach ($p in $vars._photos) { Copy-Item (Join-Path $Root $p) (Join-Path $outDir 'img') }
    }
    $built += $b
    $pr = if ($vars.hasPrices) { 'да' } else { 'нет' }
    Write-Host "OK $($b.slug)  (фото: $($vars._photos.Count), цены: $pr)"
}

# Служебная страница-оглавление для проверки (тоже noindex)
$list = ($built | ForEach-Object {
    $area = if ($_.area) { "<span class=`"demo-card__area`">$(Esc $_.area)</span>" } else { '' }
    "<li><a class=`"demo-card glass`" href=`"$(Esc $_.slug)/`"><span class=`"demo-card__name`">$(Esc $_.name)</span>$area</a></li>"
}) -join ''
$index = @"
<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#090B10"><title>Демо-концепты</title>
<script>document.documentElement.classList.add('js');</script>
<link rel="stylesheet" href="assets/styles.css"></head><body>
<div class="ambient" aria-hidden="true"><span class="orb orb--1"></span><span class="orb orb--2"></span><span class="orb orb--3"></span></div>
<div class="demo-bar glass" role="note">$DemoText</div>
<main class="wrap"><header class="index-head reveal"><h1>Демо-концепты</h1><p>Шиномонтажи Нижнего Новгорода · $($built.Count) стр.</p></header>
<ul class="demo-grid reveal">$list</ul></main>
<div class="demo-bar demo-bar--bottom glass" role="note">$DemoText</div>
<script src="assets/fx.js" defer></script>
</body></html>
"@
Write-Text (Join-Path $Dist 'index.html') $index

Write-Host "Готово: $($built.Count) стр. -> dist/"
if ($script:Failed) { exit 1 }
