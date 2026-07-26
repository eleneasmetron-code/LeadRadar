import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { resolve } from 'node:path';

const envFiles = ['.env.local', '.env'];

for (const file of envFiles) {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) continue;

  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, '');
    process.env[key] ??= value;
  }
}

const port = Number(process.env.OPENROUTER_PROXY_PORT ?? 8788);
const model = process.env.OPENROUTER_MODEL ?? 'z-ai/glm-4.5-air:free';
const openRouterTimeoutMs = Math.max(5_000, Math.min(Number(process.env.OPENROUTER_TIMEOUT_MS ?? 25_000), 60_000));
const defaultBlockedDomains = [
  'linkedin.com',
  'tiktok.com',
  'youtube.com',
  'x.com',
  'twitter.com',
  'google.com',
  'duckduckgo.com',
  'bing.com',
  'yandex.ru',
  'yandex.com',
  'yandex.kz',
  'avito.ru',
  'tripadvisor.ru',
  'tripadvisor.com',
  'maps.google.com',
];
const discoveryDomains = [
  '2gis.ru',
  '2gis.com',
  '2gis.kz',
  'yandex.ru',
  'yandex.com',
  'yandex.kz',
  'instagram.com',
  'facebook.com',
  'vk.com',
  'ok.ru',
  'zoon.ru',
  'zoon.kz',
  'yell.ru',
  'flamp.ru',
  'spravker.ru',
  'orgpage.ru',
  'spravkus.com',
  'blizko.ru',
  'blizko.kz',
  'rubrikator.org',
  'bizgid.kz',
  'poiski.pro',
  'tel-spravochnik.ru',
  'spravka.kz',
  'spr.ru',
  'jsprav.ru',
  'pavnews.kz',
  'umihelp.com',
  'ya.ru',
  'taplink.cc',
  'taplink.ru',
  'linktr.ee',
  'mssg.me',
  't.me',
  'telegram.me',
  'wa.me',
  'whatsapp.com',
];
const sourceOnlyDomains = [
  ...discoveryDomains,
  'urbanplaces.su',
  'maptons.com',
  'mestam.info',
  'pavlodar.city',
  'wikiroutes.info',
  'kompass.com',
  'allbiz.kz',
  'allbiz.ru',
  'yellowpages.kz',
  'yellowpages.ru',
  'firmika.ru',
  'spravportal.ru',
  'spravochnik109.ru',
  'orglist.ru',
  'moyaspravka.ru',
  'business-guide.kz',
  'kazdata.kz',
  'business.yandex',
  'yandex.uz',
  'cataloxy-kz.ru',
  'cataloxy.ru',
  'spglobi.ru',
  'adresglob.ru',
  'gorodpavlodar.kz',
  'spr.kz',
  'plaso.pro',
  'ya-tools.ru',
  'about.meta.com',
  'kazfirm.com',
  'all.biz',
  'metaprom.ru',
  'openalfa.com',
];
const sourceOwnedEmailDomains = [
  ...sourceOnlyDomains,
  '2gis.ru',
  '2gis.kz',
  'spravker.ru',
  'rocketdata.io',
];
const broadNationalStoreDomains = [
  'apollonnutrition.kz',
  'sportpit.kz',
  'whey.kz',
];
const siteAssetPattern = /\.(?:jpg|jpeg|png|webp|gif|svg|css|js|ico|pdf|zip|rar|mp4|webm)(?:[?#].*)?$/i;
const technicalDomains = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'gstatic.com',
  'googleusercontent.com',
  'avatars.mds.yandex.net',
  'mds.yandex.net',
  'mc.yandex.ru',
  'yandex.net',
  'maps.yandex.net',
  'yastatic.net',
  'static.cdninstagram.com',
  'cdninstagram.com',
  'fbcdn.net',
  'vk-portal.net',
  'sentry.io',
  'schema.org',
  'w3.org',
  'liveinternet.ru',
  'yadro.ru',
  'scorecardresearch.com',
  'webvisor.org',
  'rocketdata.io',
  'ogp.me',
];
const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const phonePattern = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const bookingProviderPatterns = [
  { name: 'YClients', pattern: /yclients\.com/i },
  { name: 'Dikidi', pattern: /dikidi\.(net|ru|online)/i },
  { name: 'DIKIDI', pattern: /dikidi/i },
  { name: 'Altegio', pattern: /alteg\.io|altegio/i },
];
const messengerPatterns = [
  { name: 'WhatsApp', pattern: /wa\.me|whatsapp/i },
  { name: 'Telegram', pattern: /t\.me|telegram|tg:\/\//i },
];

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  });
  response.end(JSON.stringify(payload));
}

function makeLog(taskId, level, message, url = '') {
  return {
    id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    taskId,
    level,
    message,
    url,
    createdAt: new Date().toISOString(),
  };
}

function readBody(request) {
  return new Promise((resolveBody, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        request.destroy();
        reject(new Error('Слишком большой запрос'));
      }
    });
    request.on('end', () => resolveBody(body));
    request.on('error', reject);
  });
}

function extractJson(text) {
  const cleaned = text.replace(/```json|```/gi, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first === -1 || last === -1) return null;

  try {
    return JSON.parse(cleaned.slice(first, last + 1));
  } catch {
    return null;
  }
}

function normalizeScore(value) {
  const score = Number(value);
  if (!Number.isFinite(score)) return 50;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function formatOpenRouterError(status, text) {
  try {
    const data = JSON.parse(text);
    const message = data?.error?.message ? String(data.error.message) : 'ошибка OpenRouter';
    const code = data?.error?.code ? `, код ${data.error.code}` : '';
    const provider = data?.error?.metadata?.provider_name ? `, провайдер ${data.error.metadata.provider_name}` : '';
    return `OpenRouter error ${status}: ${message}${code}${provider}`;
  } catch {
    return `OpenRouter error ${status}: ${String(text).replace(/"user_id"\s*:\s*"[^"]+"/g, '"user_id":"hidden"').slice(0, 240)}`;
  }
}

function decodeHtml(value) {
  return String(value ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;|&ndash;/g, '-')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(value) {
  return decodeHtml(String(value ?? '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function compactText(parts, maxLength = 900) {
  const text = parts
    .filter(Boolean)
    .map((part) => String(part).trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function cleanCompanyName(value) {
  return stripHtml(value)
    .replace(/\s[-|–—]\s.*$/g, '')
    .replace(/\b(официальный сайт|official site|home page)\b/gi, '')
    .trim();
}

function isLikelyPhone(value) {
  const normalized = value.trim();
  const decimalChunks = normalized.match(/\d+[.,]\d+/g) ?? [];
  if (decimalChunks.length > 0) return false;
  if (/\.{2,}|-\./.test(normalized)) return false;
  if (/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\s*[-–—]\s*\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/.test(normalized)) return false;
  const digitGroups = normalized.split(/[^\d]+/).filter(Boolean);
  if (digitGroups.length >= 6 && digitGroups.filter((group) => group.length === 1).length / digitGroups.length > 0.6) return false;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(normalized)) return false;
  if (/^\d{2,4}(?:\.\d{2,4}){2,}$/.test(normalized)) return false;
  if (/^\d+\.\d+$/.test(normalized)) return false;
  const digits = normalized.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 16) return false;
  if (!/^\+?[78]/.test(normalized) && digits.length < 13) return false;
  if (/^1?0{6,}$/.test(digits)) return false;
  if (new Set(digits).size <= 2 && digits.length > 8) return false;
  if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(normalized)) return false;
  if (/^20\d{2}/.test(digits) && digits.length <= 10) return false;
  return true;
}

function isLikelyTextPhone(value) {
  const normalized = value.trim();
  if (!isLikelyPhone(normalized)) return false;
  return /^\+/.test(normalized) || /[\s().-]/.test(normalized);
}

function cleanPhone(value) {
  return decodeHtml(String(value ?? ''))
    .replace(/^tel:/i, '')
    .replace(/[^\d+().\-\s]/g, '')
    .trim();
}

function cleanEmail(value) {
  return decodeHtml(String(value ?? ''))
    .replace(/^mailto:/i, '')
    .split('?')[0]
    .trim();
}

function isLikelyEmail(value) {
  const email = cleanEmail(value).toLowerCase();
  if (!/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(email)) return false;
  if (/^(ajax-loader|loader|image|img|mail|email|name|test|example)@/i.test(email)) return false;
  if (/@2x\./i.test(email)) return false;
  if (/\.(?:gif|png|jpe?g|webp|svg|css|js|ico)$/i.test(email)) return false;
  const domain = email.split('@')[1] ?? '';
  if (technicalDomains.some((item) => domainMatches(domain, item))) return false;
  if (/example\.|localhost|noreply|no-reply|sentry|stack|trace|wixpress|schema/i.test(email)) return false;
  return true;
}

function uniqueMatches(values) {
  return [...new Set(values.map((value) => String(value ?? '').trim()).filter(Boolean))];
}

function extractLinkedValues(html, protocol) {
  const pattern = new RegExp(`href=["']\\s*${protocol}:([^"']+)["']`, 'gi');
  return uniqueMatches([...html.matchAll(pattern)].map((match) => `${protocol}:${match[1]}`));
}

function extractContacts(text, html = '') {
  const telLinks = extractLinkedValues(html, 'tel').map(cleanPhone).filter(isLikelyPhone);
  const mailtoLinks = extractLinkedValues(html, 'mailto')
    .map(cleanEmail)
    .filter(isLikelyEmail);
  const textEmail = text.match(emailPattern)?.find(isLikelyEmail) ?? html.match(emailPattern)?.find(isLikelyEmail) ?? '';
  const textPhone =
    text.match(phonePattern)?.find(isLikelyTextPhone)?.trim() ??
    html.match(phonePattern)?.find(isLikelyTextPhone)?.trim() ??
    '';

  return {
    email: mailtoLinks[0] ?? textEmail,
    phone: telLinks[0] ?? textPhone,
    telLinks,
    mailtoLinks,
  };
}

function findPatternNames(source, items) {
  return items.filter((item) => item.pattern.test(source)).map((item) => item.name);
}

function parseBlockedDomains(value) {
  const custom = String(value ?? '')
    .split(/\r?\n|,/)
    .map((item) => item.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''))
    .filter(Boolean);

  return [...new Set([...defaultBlockedDomains, ...custom])];
}

function getHostname(value) {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function domainMatches(hostname, domain) {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function isSourceOnlyDomain(hostname) {
  return sourceOnlyDomains.some((domain) => domainMatches(hostname, domain));
}

function isSourceOwnedEmailDomain(domain) {
  return sourceOwnedEmailDomains.some((item) => domainMatches(domain, item));
}

function isDiscoveryUrl(value) {
  const hostname = getHostname(value);
  if (!hostname) return false;
  if (!discoveryDomains.some((domain) => domainMatches(hostname, domain))) return false;

  try {
    const url = new URL(value);
    const path = url.pathname.toLowerCase();
    if (/\/accounts\/login|\/login|\/share|\/reels?\//i.test(path)) return false;
    if (domainMatches(hostname, 'yandex.ru') || domainMatches(hostname, 'yandex.com') || domainMatches(hostname, 'yandex.kz')) {
      return path.includes('/org') || path.includes('/profile');
    }
    return true;
  } catch {
    return false;
  }
}

function isSearchOrUtilityUrl(value) {
  const hostname = getHostname(value);
  if (!hostname) return true;

  try {
    const url = new URL(value);
    const path = url.pathname.toLowerCase();
    if (siteAssetPattern.test(path)) return true;
    if (/\/(?:directions?|routes?|route|maps?|rubrics?|categories?|search|catalog)(?:\/|$)/i.test(path)) return true;
    if (hostname === 'business.yandex' || /^(.+\.)?yandex\./i.test(hostname)) return true;
    if (domainMatches(hostname, 'duckduckgo.com')) return true;
    if (domainMatches(hostname, 'google.com') && (path.includes('/search') || path.includes('/maps'))) return true;
    if ((domainMatches(hostname, 'yandex.ru') || domainMatches(hostname, 'yandex.com') || domainMatches(hostname, 'yandex.kz')) && path.includes('/search')) return true;
    if (domainMatches(hostname, 'bing.com')) return true;
    return false;
  } catch {
    return true;
  }
}

function isLikelyOfficialUrl(value, blockedDomains = []) {
  const hostname = getHostname(value);
  if (!hostname) return false;
  if (isSearchOrUtilityUrl(value) || isDiscoveryUrl(value)) return false;
  if (isSourceOnlyDomain(hostname)) return false;
  try {
    const path = new URL(value).pathname.toLowerCase();
    if (/\/(?:legal|terms|privacy|policy|captcha|confirm|confirmation|place\/\d+)(?:\/|$)/i.test(path)) return false;
  } catch {
    return false;
  }
  if (discoveryDomains.some((domain) => domainMatches(hostname, domain))) return false;
  if (technicalDomains.some((domain) => domainMatches(hostname, domain))) return false;
  if (/(^|\.)cdn\.|static\.|assets\.|analytics\.|counter\.|metrics\./i.test(hostname)) return false;
  if (/(schema|namespace|specification|counter|analytics|stat|captcha|oauth|login|support|help|privacy|terms)/i.test(hostname)) return false;
  if (blockedDomains.some((domain) => domainMatches(hostname, domain)) && !isDiscoveryUrl(value)) return false;
  if (/localhost|127\.0\.0\.1|example\.com/i.test(hostname)) return false;
  return true;
}

function isBlockedUrl(value, blockedDomains) {
  const hostname = getHostname(value);
  if (!hostname) return true;
  if (isDiscoveryUrl(value)) return false;
  if (isSearchOrUtilityUrl(value)) return true;
  if (isSourceOnlyDomain(hostname)) return true;
  return blockedDomains.some((domain) => domainMatches(hostname, domain));
}

function normalizeSearchUrl(value) {
  const href = decodeHtml(String(value ?? '').trim());
  if (!href) return '';

  try {
    const absolute = href.startsWith('http') ? href : new URL(href, 'https://duckduckgo.com').toString();
    const url = new URL(absolute);
    const redirected = url.searchParams.get('uddg');
    const finalUrl = redirected ? decodeURIComponent(redirected) : absolute;
    const parsed = new URL(finalUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function normalizeDiscoveredUrl(value, baseUrl = '') {
  const raw = decodeHtml(String(value ?? '').replace(/\\\//g, '/').trim()).replace(/\\u0026/g, '&');
  if (!raw || /^(mailto|tel|javascript|data):/i.test(raw)) return '';

  try {
    const absolute = raw.startsWith('http') ? raw : new URL(raw, baseUrl || 'https://example.com').toString();
    const parsed = new URL(absolute);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function extractUrlsFromPage(html, baseUrl = '') {
  const source = decodeHtml(String(html ?? '').replace(/\\\//g, '/'));
  const candidates = [
    ...[...source.matchAll(/href=["']([^"']+)["']/gi)].map((match) => match[1]),
    ...[...source.matchAll(/"(?:url|href|external_url|website|site|web_site)"\s*:\s*"([^"]+)"/gi)].map((match) => match[1]),
  ];

  return uniqueMatches(candidates.map((candidate) => normalizeDiscoveredUrl(candidate, baseUrl)).filter(Boolean));
}

function pickOfficialUrls(html, baseUrl, blockedDomains) {
  return extractUrlsFromPage(html, baseUrl)
    .filter((url) => isLikelyOfficialUrl(url, blockedDomains))
    .filter((url) => getHostname(url) !== getHostname(baseUrl))
    .slice(0, 4);
}

function pickDiscoveryDetailUrls(html, baseUrl) {
  const baseHost = getHostname(baseUrl);
  const baseClean = normalizeDiscoveredUrl(baseUrl).replace(/[?#].*$/, '');
  return extractUrlsFromPage(html, baseUrl)
    .filter((url) => getHostname(url) === baseHost)
    .map((url) => url.replace(/[?#].*$/, ''))
    .filter((url) => url && url !== baseClean && !siteAssetPattern.test(new URL(url).pathname))
    .filter((url) => !isSearchOrUtilityUrl(url))
    .filter((url) => !/\/(?:search|category|categories|rubric|rubrics|privacy|terms|login|register|signup|account|accounts|reviews?|directions?|routes?|route|maps?|catalog|tab)\/?$/i.test(new URL(url).pathname))
    .filter((url) => !/(?:^|\/)(?:directions?|routes?|route|maps?|rubrics?|search|catalog|tab)(?:\/|$)/i.test(new URL(url).pathname))
    .filter((url) => new URL(url).pathname.split('/').filter(Boolean).length >= 2)
    .filter((url, index, list) => list.indexOf(url) === index)
    .slice(0, 8);
}

function extractSearchResults(html, blockedDomains, limit) {
  const results = [];
  const seenKeys = new Set();
  const linkPattern = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match = linkPattern.exec(html);

  while (match && results.length < limit * 3) {
    const url = normalizeSearchUrl(match[1]);
    const title = cleanCompanyName(match[2]);
    const hostname = getHostname(url);
    const key = isDiscoveryUrl(url) ? url.replace(/[?#].*$/, '') : hostname;

    if (
      url &&
      title &&
      !isBlockedUrl(url, blockedDomains) &&
      !seenKeys.has(key) &&
      !/next page|следующая/i.test(title) &&
      isLikelyCompanyResult(title)
    ) {
      seenKeys.add(key);
      results.push({ url, title });
    }

    match = linkPattern.exec(html);
  }

  return results.slice(0, limit);
}

function isLikelyCompanyResult(title) {
  const value = title.toLowerCase();
  const articleHints = [
    /^\d+\s+/,
    /\btop\s+\d+\b/,
    /\bbest\b/,
    /\bguide\b/,
    /\bdirectory\b/,
    /\bmap\b/,
    /\blist\b/,
    /\bthings to\b/,
    /\bto visit\b/,
    /\byou need\b/,
    /\bmust know\b/,
    /\breview\b/,
    /\btripadvisor\b/,
    /отзыв/,
    /справочник/,
    /каталог/,
    /адреса филиалов/,
    /филиалы/,
    /телефоны/,
    /официальных сайтов/,
    /путеводитель/,
    /построение маршрутов/,
    /маршрут/,
    /карта города/,
    /на карте/,
    /телефоны,\s*адреса/,
    /адреса\s+и\s+отзывы/,
    /^отзывы\s+о/,
    /условия|шарты/,
    /рекламируйте/,
    /подтверждение/,
  ];

  return !articleHints.some((pattern) => pattern.test(value));
}

async function fetchText(url, timeoutMs = 9000, maxChars = 600_000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'LeadRadarPortfolio/1.0 (+local portfolio tool)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
      },
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const text = await response.text();
    return text.slice(0, maxChars);
  } finally {
    clearTimeout(timeout);
  }
}

function extractPageInfo(html) {
  const title = decodeHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const metaDescription = decodeHtml(
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i)?.[1] ??
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i)?.[1] ??
      '',
  );
  const fullText = stripHtml(html);
  const visibleText = fullText.slice(0, 8000);
  const contacts = extractContacts(`${title} ${metaDescription} ${fullText}`, html);
  const bookingProviders = uniqueMatches(findPatternNames(html, bookingProviderPatterns));
  const messengers = uniqueMatches(findPatternNames(html, messengerPatterns));
  const hasForm = /<form[\s>]/i.test(html) || /t-form|t-submit|tildaform|форма|заявк|contact form|request/i.test(`${html} ${fullText}`);
  const hasBooking =
    bookingProviders.length > 0 || /онлайн[-\s]?запис|online[-\s]?booking|booking|appointment|reservation/i.test(fullText);
  const staleContent = /2018|2019|2020|устар|старый|old site|copyright\s*20(1[0-9]|20)/i.test(fullText);
  const contactSignals = [
    contacts.telLinks.length > 0 ? `телефон найден в tel-ссылке: ${contacts.telLinks[0]}` : '',
    contacts.mailtoLinks.length > 0 ? `email найден в mailto-ссылке: ${contacts.mailtoLinks[0]}` : '',
    bookingProviders.length > 0 ? `онлайн-запись найдена: ${bookingProviders.join(', ')}` : '',
    messengers.length > 0 ? `мессенджер найден: ${messengers.join(', ')}` : '',
  ].filter(Boolean);

  return {
    title: stripHtml(title),
    metaDescription: stripHtml(metaDescription),
    contacts,
    summary: compactText([metaDescription || visibleText], 900),
    hasForm,
    hasBooking,
    staleContent,
    bookingProviders,
    messengers,
    contactSignals,
  };
}

function buildSearchQuery(task) {
  return [task?.niche, task?.city, task?.country, task?.keywords]
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
    .join(' ');
}

function buildSearchQueries(task) {
  const niche = String(task?.niche ?? '').trim();
  const city = String(task?.city ?? '').trim();
  const country = String(task?.country ?? '').trim();
  const keywords = String(task?.keywords ?? '').trim();
  const core = [niche, city, country].filter(Boolean).join(' ');
  const withKeywords = [core, keywords].filter(Boolean).join(' ');

  return uniqueMatches(
    [
      withKeywords,
      [niche, city, 'официальный сайт'].filter(Boolean).join(' '),
      [niche, city, country, 'контакты телефон сайт'].filter(Boolean).join(' '),
      [niche, city, country, 'instagram сайт'].filter(Boolean).join(' '),
      [niche, city, country, '2gis'].filter(Boolean).join(' '),
      [niche, city, country, 'site:.kz'].filter(Boolean).join(' '),
      [niche, city, country, 'магазин'].filter(Boolean).join(' '),
    ].filter(Boolean),
  );
}

function getSourceName(url) {
  const hostname = getHostname(url);
  if (domainMatches(hostname, '2gis.ru') || domainMatches(hostname, '2gis.com') || domainMatches(hostname, '2gis.kz')) return '2ГИС';
  if (domainMatches(hostname, 'yandex.ru') || domainMatches(hostname, 'yandex.com') || domainMatches(hostname, 'yandex.kz')) return 'Яндекс';
  if (domainMatches(hostname, 'instagram.com')) return 'Instagram';
  if (domainMatches(hostname, 'vk.com')) return 'VK';
  if (domainMatches(hostname, 'facebook.com')) return 'Facebook';
  if (domainMatches(hostname, 'zoon.ru') || domainMatches(hostname, 'zoon.kz')) return 'Zoon';
  if (domainMatches(hostname, 'rubrikator.org')) return 'Rubrikator';
  if (domainMatches(hostname, 'bizgid.kz')) return 'BizGid';
  if (domainMatches(hostname, 'spravker.ru')) return 'Spravker';
  if (domainMatches(hostname, 'orgpage.ru')) return 'OrgPage';
  if (domainMatches(hostname, 'jsprav.ru')) return 'JSprav';
  if (domainMatches(hostname, 'spravka.kz')) return 'Spravka';
  if (domainMatches(hostname, 'umihelp.com')) return 'Umihelp';
  return 'Открытый поиск';
}

function hasUsefulContactData(pageInfo, fromDiscovery = false) {
  return Boolean(pageInfo?.contacts?.phone || pageInfo?.contacts?.email || pageInfo?.hasBooking || (!fromDiscovery && pageInfo?.hasForm));
}

function filterSourceOwnedEmail(email, sourceUrl, website) {
  const value = cleanEmail(email);
  if (!value || !isLikelyEmail(value)) return '';
  const domain = value.split('@')[1]?.toLowerCase() ?? '';
  const sourceHost = getHostname(sourceUrl);
  const websiteHost = getHostname(website);
  if (domain && isSourceOwnedEmailDomain(domain) && (!websiteHost || !domainMatches(websiteHost, domain))) return '';
  if (sourceHost && domain && domainMatches(sourceHost, domain) && (!websiteHost || !domainMatches(websiteHost, domain))) return '';
  return value;
}

function isBadCompanyName(value) {
  const name = String(value ?? '').trim().toLowerCase();
  return (
    !name ||
    /^(главная|home|index|официальный сайт|contact|contacts|контакты)$/i.test(name) ||
    /^(vk\.com|instagram|facebook|telegram|яндекс|yandex|2гис|2gis|справочник|авторизация|карты|zoon)$/i.test(name) ||
    /построение маршрутов|маршруты|карта города|на карте|схема проезда|directions?|routes?|rubrics?/i.test(name) ||
    /телефоны,\s*адреса|адреса\s+и\s+отзывы|^отзывы\s+о|checking|условия|шарты|рекламируйте|подтверждение|по адресу/i.test(name)
  );
}

function chooseCompanyName(pageTitle, resultTitle, fallbackUrl) {
  const title = cleanCompanyName(pageTitle);
  const result = cleanCompanyName(resultTitle);
  if (title && !isBadCompanyName(title)) return title;
  if (result && !isBadCompanyName(result)) return result;
  return result || getHostname(fallbackUrl) || 'Компания без названия';
}

function isGenericCompanyName(value) {
  return isBadCompanyName(value);
}

function meaningfulTokens(value) {
  const stopWords = new Set([
    'ооо',
    'ип',
    'тОО'.toLowerCase(),
    'магазин',
    'интернет',
    'бутик',
    'компания',
    'павлодар',
    'казахстан',
    'спортивное',
    'питание',
    'sport',
    'sports',
    'nutrition',
    'market',
  ]);

  return uniqueMatches(
    String(value ?? '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .match(/[a-zа-я0-9]{3,}/gi) ?? [],
  ).filter((token) => !stopWords.has(token));
}

function isRelevantOfficialCandidate(row, officialUrl, officialInfo, resultTitle = '') {
  const host = getHostname(officialUrl);
  if (!host || isSourceOnlyDomain(host) || !isLikelyOfficialUrl(officialUrl)) return false;

  const tokens = meaningfulTokens(row.name);
  if (tokens.length === 0) return false;

  const hostname = host.replace(/[-_.]/g, '');
  const haystack = `${hostname} ${officialInfo?.title ?? ''} ${officialInfo?.summary ?? ''}`.toLowerCase().replace(/ё/g, 'е');
  const matches = tokens.filter((token) => haystack.includes(token));
  const hostMatches = tokens.filter((token) => token.length >= 4 && hostname.includes(token));

  if (hostMatches.length > 0) return true;
  if (tokens.length === 1) return false;
  if (matches.length >= Math.min(2, tokens.length)) return true;
  return false;
}

function makeRowKey(row) {
  const host = getHostname(row.website);
  if (host) return `site:${getRootDomain(host)}`;
  const brandKey = makeBrandNameKey(row.name);
  if (brandKey) return `brand:${brandKey}:${String(row.city).toLowerCase()}`;
  if (row.phone) return `phone:${row.phone.replace(/\D/g, '')}`;
  if (row.email) return `email:${row.email.toLowerCase()}`;
  return `name:${String(row.name).toLowerCase().replace(/\W+/g, '')}:${String(row.city).toLowerCase()}`;
}

function getRootDomain(hostname) {
  const parts = String(hostname ?? '').replace(/^www\./, '').split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  return parts.slice(-2).join('.');
}

function makeBrandNameKey(value) {
  const common = new Set([
    'магазин',
    'интернет',
    'детские',
    'детских',
    'игрушки',
    'игрушек',
    'игры',
    'товаров',
    'спортивного',
    'спортивное',
    'питания',
    'питание',
    'павлодар',
    'улица',
    'адрес',
    'казахстан',
    'store',
    'shop',
  ]);
  const firstPart = String(value ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/,|\s+в\s+павлодаре|\s+на\s+улице|\s+ул\./i)[0];
  const tokens = firstPart.match(/[a-zа-я0-9]{3,}/gi)?.filter((token) => !common.has(token)) ?? [];
  if (tokens.length === 0) return '';
  return tokens.slice(0, 3).join('');
}

function dedupeRows(rows) {
  const seen = new Set();
  const result = [];

  for (const row of rows) {
    const key = makeRowKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(row);
  }

  return result;
}

function dedupeSearchResults(results) {
  const seen = new Set();
  const deduped = [];

  for (const result of results) {
    const hostname = getHostname(result.url);
    const key = isDiscoveryUrl(result.url) ? result.url.replace(/[?#].*$/, '') : hostname;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(result);
  }

  return deduped;
}

function isPhoneCompatibleWithTask(phone, task) {
  const country = String(task?.country ?? '').toLowerCase();
  const digits = String(phone ?? '').replace(/\D/g, '');

  if (/казахстан|kazakhstan|қазақстан/i.test(country)) {
    const normalized = digits.startsWith('8') ? `7${digits.slice(1)}` : digits;
    const allowedKazakhstanPrefixes = [
      '700',
      '701',
      '702',
      '705',
      '707',
      '708',
      '747',
      '750',
      '751',
      '760',
      '761',
      '762',
      '763',
      '764',
      '771',
      '775',
      '776',
      '777',
      '778',
      '718',
      '727',
    ];
    if (!normalized.startsWith('7')) return false;
    if (!allowedKazakhstanPrefixes.some((prefix) => normalized.slice(1).startsWith(prefix))) return false;
  }

  return true;
}

function cleanLeadRow(row, task = {}) {
  const rawPhone = String(row.phone ?? '').trim();
  const phone = isLikelyPhone(rawPhone) && isPhoneCompatibleWithTask(rawPhone, task) ? rawPhone : '';
  const email = isLikelyEmail(String(row.email ?? '')) ? cleanEmail(row.email) : '';
  const websiteHost = getHostname(row.website);
  const website = websiteHost && isLikelyOfficialUrl(row.website) ? row.website : '';

  return {
    ...row,
    website,
    phone,
    email,
  };
}

function isTooGenericLeadName(row, task) {
  const name = String(row.name ?? '').trim().toLowerCase().replace(/ё/g, 'е');
  const niche = String(task?.niche ?? '').trim().toLowerCase().replace(/ё/g, 'е');
  const city = String(task?.city ?? '').trim().toLowerCase().replace(/ё/g, 'е');
  if (!name || !niche) return false;
  return name === niche || name === `магазин ${niche}` || name === `салон ${niche}` || (city && name === `${niche} в ${city}`);
}

function isListingSourceUrl(value) {
  try {
    const path = new URL(value).pathname.toLowerCase();
    return /(?:^|\/)(?:category|categories|rubric|rubrics|catalog|shops|magaziny|sport-i-fitnes|bani-i-sauny|strelkovyie-klubyi|tiry)(?:[_/-]|$)/i.test(path);
  } catch {
    return false;
  }
}

function isGeoRelevant(row, task) {
  const city = String(task?.city ?? '').trim().toLowerCase().replace(/ё/g, 'е');
  if (!city) return true;

  const country = String(task?.country ?? '').toLowerCase();
  const websiteHost = getHostname(row.website);
  if (/казахстан|kazakhstan|қазақстан/i.test(country) && websiteHost.endsWith('.kz')) return true;

  const haystack = `${row.name ?? ''} ${row.description ?? ''} ${row.sourceUrl ?? ''}`.toLowerCase().replace(/ё/g, 'е');
  return haystack.includes(city);
}

function taskRelevanceTokens(task) {
  const generic = new Set([
    'магазин',
    'салон',
    'центр',
    'компания',
    'официальный',
    'сайт',
    'контакты',
    'телефон',
    'павлодар',
    'казахстан',
  ]);

  return uniqueMatches(
    [task?.niche, task?.keywords]
      .map((item) => String(item ?? '').toLowerCase().replace(/ё/g, 'е'))
      .join(' ')
      .match(/[a-zа-я0-9]{4,}/gi) ?? [],
  ).filter((token) => !generic.has(token));
}

function isRelevantToTask(row, task) {
  const tokens = taskRelevanceTokens(task);
  if (tokens.length === 0) return true;

  const haystack = `${row.name ?? ''} ${row.description ?? ''} ${row.website ?? ''}`
    .toLowerCase()
    .replace(/ё/g, 'е');

  const directMatch = tokens.some((token) => haystack.includes(token) || (token.length >= 5 && haystack.includes(token.slice(0, 5))));
  if (directMatch) return true;

  if (tokens.some((token) => token.startsWith('игруш'))) {
    return /игруш|детск|дети|baby|kids|kiddi|marwin|flip|toy/i.test(haystack);
  }

  if (tokens.some((token) => token.startsWith('спорт') || token.startsWith('питан'))) {
    return /спорт|питан|protein|fitness|nutrition|supplement|energy\s*club|iron|sportcenter/i.test(haystack);
  }

  if (tokens.some((token) => token.startsWith('сайт') || token.startsWith('создан') || token.startsWith('разработ'))) {
    return /сайт|web|веб|дизайн|digital|диджитал|разработ|продвиж|seo|studio|студи|агентств/i.test(haystack);
  }

  return false;
}

function hasCitySignal(row, task) {
  const city = String(task?.city ?? '').trim().toLowerCase().replace(/ё/g, 'е');
  if (!city) return true;
  const haystack = `${row.name ?? ''} ${row.description ?? ''} ${row.sourceUrl ?? ''} ${row.website ?? ''}`.toLowerCase().replace(/ё/g, 'е');
  return haystack.includes(city);
}

function isHardGarbageRow(row) {
  const name = String(row.name ?? '').toLowerCase();
  const sourceUrl = String(row.sourceUrl ?? '').toLowerCase();
  return (
    isGenericCompanyName(row.name) ||
    /captcha|checking|подтверждение|условия|шарты|рекламируйте/i.test(name) ||
    /\/legal\/|\/terms|\/privacy|\/captcha|\/confirm|\/confirmation/i.test(sourceUrl)
  );
}

function assessCandidateQuality(row, task = {}) {
  const websiteHost = getHostname(row.website);
  const reasons = [];

  if (isHardGarbageRow(row)) {
    return { keep: false, quality: 'rejected', reason: 'Служебная или мусорная страница, не компания.' };
  }

  if (isTooGenericLeadName(row, task)) {
    reasons.push('Название слишком общее, нужна ручная проверка.');
  }

  if (!isRelevantToTask(row, task)) {
    return { keep: true, quality: 'rejected', reason: 'Слабое совпадение с нишей задачи.' };
  }

  if (!isGeoRelevant(row, task)) {
    return { keep: true, quality: 'rejected', reason: 'Не найдено понятной связи с городом задачи.' };
  }

  if (websiteHost && broadNationalStoreDomains.some((domain) => domainMatches(websiteHost, domain))) {
    return { keep: true, quality: 'rejected', reason: 'Широкий интернет-магазин по стране, не явный локальный бизнес.' };
  }

  if (websiteHost && !isLikelyOfficialUrl(row.website)) {
    return { keep: true, quality: 'rejected', reason: 'Сайт похож на справочник или технический источник, а не официальный сайт компании.' };
  }

  if (!row.website && isListingSourceUrl(row.sourceUrl)) {
    return { keep: true, quality: 'rejected', reason: 'Найдена страница категории или справочника, не отдельная карточка компании.' };
  }

  if (!row.website && !row.phone && !row.email) {
    return { keep: true, quality: 'rejected', reason: 'Нет сайта и контактов, данных недостаточно.' };
  }

  if (!hasCitySignal(row, task)) {
    reasons.push('Связь с городом не подтверждена явно.');
  }

  if (!row.website) {
    return {
      keep: true,
      quality: 'review',
      reason: reasons.concat('Официальный сайт не найден, но есть открытая карточка или контакт.').join(' '),
    };
  }

  if (!row.phone && !row.email) {
    return {
      keep: true,
      quality: 'review',
      reason: reasons.concat('Сайт найден, но телефон и email требуют ручной проверки.').join(' '),
    };
  }

  if (reasons.length > 0) {
    return { keep: true, quality: 'review', reason: reasons.join(' ') };
  }

  return { keep: true, quality: 'strong', reason: 'Совпадает с нишей и городом, есть сайт или контактные данные.' };
}

function withCandidateQuality(row, task = {}) {
  const assessment = assessCandidateQuality(row, task);
  return {
    ...row,
    candidateQuality: assessment.quality,
    qualityReason: assessment.reason,
    description: compactText([row.description, assessment.reason], 900),
    keepCandidate: assessment.keep,
  };
}

function qualityRank(value) {
  if (value === 'strong') return 0;
  if (value === 'review') return 1;
  return 2;
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function fetchSearchResults(query, blockedDomains, limit) {
  const searchQuery = compactText([query, 'official website contact phone'], 300);
  const searchUrl = `https://lite.duckduckgo.com/lite/?${new URLSearchParams({ q: searchQuery }).toString()}`;
  const searchHtml = await fetchText(searchUrl, 9000, 400_000);
  return extractSearchResults(searchHtml, blockedDomains, limit);
}

async function inspectSearchResult(result, task, input, blockedDomains) {
  const isDiscovery = isDiscoveryUrl(result.url);
  const timeout = input?.safeMode ? 4200 : 9000;
  let sourcePageInfo = null;
  let sourceHtml = '';
  let sourceError = '';

  try {
    sourceHtml = await fetchText(result.url, timeout, 1_200_000);
    sourcePageInfo = extractPageInfo(sourceHtml);
  } catch (error) {
    sourceError = error instanceof Error ? error.message : 'страница не открылась';
  }

  const officialUrls = isDiscovery ? pickOfficialUrls(sourceHtml, result.url, blockedDomains) : [result.url].filter((url) => isLikelyOfficialUrl(url, blockedDomains));
  if (isDiscovery && officialUrls.length === 0 && sourceHtml) {
    const detailUrls = pickDiscoveryDetailUrls(sourceHtml, result.url).slice(0, input?.safeMode ? 3 : 8);
    const detailRows = await mapWithConcurrency(detailUrls, 2, async (detailUrl) => {
      let detailHtml = '';
      let detailInfo = null;
      let detailError = '';

      try {
        detailHtml = await fetchText(detailUrl, timeout, 1_200_000);
        detailInfo = extractPageInfo(detailHtml);
      } catch (error) {
        detailError = error instanceof Error ? error.message : 'карточка не открылась';
      }

      const detailOfficialUrl = pickOfficialUrls(detailHtml, detailUrl, blockedDomains)[0] ?? '';
      let detailOfficialInfo = null;
      let detailOfficialError = '';

      if (detailOfficialUrl) {
        try {
          detailOfficialInfo = extractPageInfo(await fetchText(detailOfficialUrl, timeout, 1_500_000));
        } catch (error) {
          detailOfficialError = error instanceof Error ? error.message : 'официальный сайт не открылся';
        }
      }

      const bestInfo = detailOfficialInfo ?? detailInfo;
      const website = detailOfficialUrl
        ? (() => {
            try {
              const url = new URL(detailOfficialUrl);
              return `${url.protocol}//${url.hostname}`;
            } catch {
              return detailOfficialUrl;
            }
          })()
        : '';

      const phone = bestInfo?.contacts.phone ?? '';
      const email = filterSourceOwnedEmail(bestInfo?.contacts.email ?? '', detailUrl, website);
      const name = chooseCompanyName(bestInfo?.title, result.title, detailOfficialUrl || detailUrl);

      if (!website && isGenericCompanyName(name)) return null;
      if (!website && !phone && !email && !bestInfo?.hasBooking) return null;

      return {
        name,
        website,
        city: String(task.city ?? ''),
        country: String(task.country ?? ''),
        niche: String(task.niche ?? ''),
        phone,
        email,
        sourceUrl: detailUrl,
        sourceName: website ? `Открытый поиск: ${getSourceName(result.url)}` : `Источник без сайта: ${getSourceName(result.url)}`,
        description: compactText(
          [
            bestInfo?.summary,
            website ? `официальный сайт найден через карточку источника ${getSourceName(result.url)}` : `карточка источника без официального сайта: ${getSourceName(result.url)}`,
            bestInfo?.hasForm ? 'форма заявки найдена' : '',
            bestInfo?.hasBooking ? 'онлайн-запись найдена' : '',
            ...(bestInfo?.contactSignals ?? []),
            bestInfo?.staleContent ? 'возможны признаки старого сайта' : '',
            detailError && !website ? `карточка требует ручной проверки: ${detailError}` : '',
            detailOfficialError ? `сайт требует ручной проверки: ${detailOfficialError}` : '',
          ],
          900,
        ),
        address: '',
      };
    });
    const usefulDetailRows = dedupeRows(detailRows.filter(Boolean));
    if (usefulDetailRows.length > 0) return usefulDetailRows;
  }

  let officialUrl = officialUrls[0] ?? '';
  let officialPageInfo = null;
  let officialError = '';

  if (officialUrl) {
    try {
      officialPageInfo = extractPageInfo(await fetchText(officialUrl, timeout, 1_500_000));
    } catch (error) {
      officialError = error instanceof Error ? error.message : 'официальный сайт не открылся';
    }
  }

  if (officialUrl && isDiscovery && !isRelevantOfficialCandidate({ name: sourcePageInfo?.title || result.title }, officialUrl, officialPageInfo, result.title)) {
    officialUrl = '';
    officialPageInfo = null;
    officialError = '';
  }

  const bestInfo = officialPageInfo ?? sourcePageInfo;
  const website = officialUrl
    ? (() => {
        try {
          const url = new URL(officialUrl);
          return `${url.protocol}//${url.hostname}`;
        } catch {
          return officialUrl;
        }
      })()
    : '';

  const phone = bestInfo?.contacts.phone ?? '';
  const email = filterSourceOwnedEmail(bestInfo?.contacts.email ?? '', result.url, website);
  const name = chooseCompanyName(bestInfo?.title, result.title, officialUrl || result.url);

  if (!website && isGenericCompanyName(name)) return null;
  if (!website && !phone && !email && !bestInfo?.hasBooking) return null;

  const descriptionParts = [
    bestInfo?.summary,
    officialUrl && isDiscovery ? `официальный сайт найден через источник ${getSourceName(result.url)}` : '',
    !officialUrl && isDiscovery ? `источник найден, официальный сайт не определён: ${getSourceName(result.url)}` : '',
    bestInfo?.hasForm ? 'форма заявки найдена' : '',
    bestInfo?.hasBooking ? 'онлайн-запись найдена' : '',
    ...(bestInfo?.contactSignals ?? []),
    bestInfo?.staleContent ? 'возможны признаки старого сайта' : '',
    sourceError && !officialUrl ? `источник требует ручной проверки: ${sourceError}` : '',
    officialError ? `сайт требует ручной проверки: ${officialError}` : '',
  ];

  return {
    name,
    website,
    city: String(task.city ?? ''),
    country: String(task.country ?? ''),
    niche: String(task.niche ?? ''),
    phone,
    email,
    sourceUrl: result.url,
    sourceName: officialUrl && isDiscovery ? `Открытый поиск: ${getSourceName(result.url)}` : getSourceName(result.url),
    description: compactText(descriptionParts, 900),
    address: '',
  };
}

async function enrichRowWebsite(row, task, input, blockedDomains) {
  if (row.website || !row.name) return row;
  if (isGenericCompanyName(row.name)) return row;

  const query = [row.name, row.city || task.city, row.country || task.country, 'официальный сайт'].filter(Boolean).join(' ');
  let results = [];

  try {
    results = await fetchSearchResults(query, blockedDomains, input?.safeMode ? 4 : 8);
  } catch {
    return row;
  }

  for (const result of results) {
    const isDiscovery = isDiscoveryUrl(result.url);
    let html = '';

    try {
      html = await fetchText(result.url, input?.safeMode ? 3800 : 8000, 1_000_000);
    } catch {
      html = '';
    }

    const officialUrl =
      (isDiscovery ? pickOfficialUrls(html, result.url, blockedDomains)[0] : [result.url].find((url) => isLikelyOfficialUrl(url, blockedDomains))) ?? '';
    if (!officialUrl) continue;

    let officialInfo = null;
    try {
      officialInfo = extractPageInfo(await fetchText(officialUrl, input?.safeMode ? 3800 : 8000, 1_200_000));
    } catch {
      officialInfo = null;
    }

    if (!isRelevantOfficialCandidate(row, officialUrl, officialInfo, result.title)) continue;

    const website = (() => {
      try {
        const url = new URL(officialUrl);
        return `${url.protocol}//${url.hostname}`;
      } catch {
        return officialUrl;
      }
    })();

    return {
      ...row,
      website,
      phone: row.phone || officialInfo?.contacts.phone || '',
      email: row.email || filterSourceOwnedEmail(officialInfo?.contacts.email ?? '', officialUrl, website),
      sourceName: `${row.sourceName}; сайт найден доп. поиском`,
      description: compactText([row.description, `официальный сайт найден дополнительным поиском: ${website}`], 900),
    };
  }

  return row;
}

async function searchCompanies(input) {
  const task = input?.task ?? {};
  const limit = Math.max(1, Math.min(Number(input?.limit ?? task.limit ?? 10), input?.safeMode ? 50 : 80));
  const blockedDomains = parseBlockedDomains(input?.blockedDomains);
  const query = buildSearchQuery(task);
  const logs = [];

  if (!query) {
    return {
      rows: [],
      logs: [makeLog('online-search', 'warning', 'Для интернет-поиска нужно заполнить нишу, город, страну или ключевые слова.')],
      query,
    };
  }

  const queries = buildSearchQueries(task).slice(0, input?.safeMode ? 6 : 7);
  const candidateLimit = Math.min(input?.safeMode ? 80 : 120, Math.max(input?.safeMode ? limit * 2 : limit * 3, input?.safeMode ? 36 : 60));
  const searchResultGroups = await mapWithConcurrency(queries, 2, async (searchQuery) => {
    try {
      return await fetchSearchResults(searchQuery, blockedDomains, Math.ceil(candidateLimit / Math.max(1, queries.length)) + 4);
    } catch (error) {
      logs.push(
        makeLog(
          'online-search',
          'warning',
          error instanceof Error ? `Поисковый запрос не выполнен: ${searchQuery}. ${error.message}` : `Поисковый запрос не выполнен: ${searchQuery}.`,
        ),
      );
      return [];
    }
  });
  const results = dedupeSearchResults(searchResultGroups.flat()).slice(0, candidateLimit);

  if (results.length === 0) {
    return {
      rows: [],
      logs: [makeLog('online-search', 'warning', `Открытый поиск не вернул подходящие сайты по запросу "${query}".`)],
      query,
    };
  }

  const inspectedRows = await mapWithConcurrency(results, input?.safeMode ? 4 : 5, (result) => inspectSearchResult(result, task, input, blockedDomains));
  const initialRows = dedupeRows(inspectedRows.flat().filter(Boolean));
  const rowsForEnrichment = input?.safeMode ? initialRows.slice(0, Math.max(limit * 2, 24)) : initialRows;
  const enrichedRows = await mapWithConcurrency(rowsForEnrichment, input?.safeMode ? 4 : 4, (row) => enrichRowWebsite(row, task, input, blockedDomains));
  const classifiedRows = enrichedRows
    .map((row) => withCandidateQuality(cleanLeadRow(row, task), task))
    .filter((row) => row.keepCandidate)
    .map(({ keepCandidate, ...row }) => row);
  const sortedClassifiedRows = classifiedRows.sort((left, right) => {
      const quality = qualityRank(left.candidateQuality) - qualityRank(right.candidateQuality);
      if (quality !== 0) return quality;
      return Number(Boolean(right.website)) - Number(Boolean(left.website));
    });
  const rows = dedupeRows(sortedClassifiedRows).slice(0, limit);
  const hardDroppedCount = enrichedRows.length - classifiedRows.length;
  const strongCount = rows.filter((row) => row.candidateQuality === 'strong').length;
  const reviewCount = rows.filter((row) => row.candidateQuality === 'review').length;
  const rejectedCount = rows.filter((row) => row.candidateQuality === 'rejected').length;
  const officialCount = rows.filter((row) => row.website).length;
  const discoveryCount = rows.filter((row) => !row.website && row.sourceUrl).length;

  logs.push(makeLog('online-search', 'info', `Открытый интернет-поиск проверил ссылок: ${results.length}.`));
  if (hardDroppedCount > 0) {
    logs.push(makeLog('online-search', 'info', `Жёстко удалено служебных страниц: ${hardDroppedCount}.`));
  }
  logs.push(makeLog('online-search', 'info', `Кандидаты: подходящих ${strongCount}, проверить ${reviewCount}, сомнительных ${rejectedCount}.`));
  logs.push(
    makeLog(
      'online-search',
      rows.length > 0 ? 'info' : 'warning',
      `После анализа найдено лидов: ${rows.length}. Официальных сайтов: ${officialCount}. Источников без сайта: ${discoveryCount}.`,
    ),
  );

  return {
    rows,
    logs,
    query,
  };
}

async function scoreLead(input) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY не задан');
  }

  const selectedModel = typeof input?.model === 'string' && input.model.trim() ? input.model.trim() : model;
  const controller = new AbortController();
  let timeout;
  const timeoutPromise = new Promise((_, reject) => {
    timeout = setTimeout(() => {
      controller.abort();
      reject(new Error(`OpenRouter не ответил за ${Math.round(openRouterTimeoutMs / 1000)} секунд`));
    }, openRouterTimeoutMs);
  });

  const requestPromise = (async () => {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://127.0.0.1:5195',
        'X-Title': 'Lead Radar',
      },
      body: JSON.stringify({
        model: selectedModel,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content:
              'Ты оцениваешь B2B-лиды для веб-студии. Используй только переданные факты. Не выдумывай бюджет, сроки, конкурентов, онлайн-запись, мобильную версию или проблемы, если этого нет во входных данных. currentOffer - это то, что веб-студия хочет предложить, а не факт о компании. Если данных нет, так и пиши. Ответь только JSON без markdown.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              task:
                'Верни JSON: score 0-100, reason, suggested_offer, risks массив, missing_data массив, tags массив, manual_check boolean. risks и missing_data должны быть только про переданные поля: сайт, HTTPS, форма, онлайн-запись, телефон, email, статус сайта, контакты, дубли. Не добавляй бюджет, сроки и конкурентов.',
              lead: input,
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(formatOpenRouterError(response.status, text));
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content ?? '';
    const parsed = extractJson(content);

    if (!parsed) {
      throw new Error('OpenRouter вернул ответ не в JSON');
    }

    return {
      score: normalizeScore(parsed.score),
      reason: String(parsed.reason ?? 'оценка OpenRouter без подробной причины'),
      suggestedOffer: String(parsed.suggested_offer ?? parsed.suggestedOffer ?? ''),
      risks: Array.isArray(parsed.risks) ? parsed.risks.map(String) : [],
      missingData: Array.isArray(parsed.missing_data) ? parsed.missing_data.map(String) : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : [],
      manualCheck: Boolean(parsed.manual_check ?? parsed.manualCheck),
      model: selectedModel,
    };
  })();

  try {
    return await Promise.race([requestPromise, timeoutPromise]);
  } finally {
    clearTimeout(timeout);
  }
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method !== 'POST') {
    sendJson(response, 404, { error: 'Маршрут не найден' });
    return;
  }

  try {
    const body = await readBody(request);
    const input = JSON.parse(body);

    if (request.url === '/api/ai-score') {
      const result = await scoreLead(input);
      sendJson(response, 200, result);
      return;
    }

    if (request.url === '/api/web-search') {
      const result = await searchCompanies(input);
      sendJson(response, 200, result);
      return;
    }

    sendJson(response, 404, { error: 'Маршрут не найден' });
  } catch (error) {
    sendJson(response, 500, {
      error: error instanceof Error ? error.message : 'Неизвестная ошибка сервера',
    });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Lead Radar server is running at http://127.0.0.1:${port}`);
});
