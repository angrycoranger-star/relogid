/**
 * Управление согласием на аналитику и рекламные счётчики.
 *
 * Правило, вокруг которого всё построено: до явного согласия посетителя
 * ни один рекламный или аналитический скрипт не загружается. Никаких
 * предустановленных галочек, отказ делается так же просто, как согласие,
 * решение можно изменить в любой момент через ссылку в футере.
 *
 * Vercel Web Analytics сюда не относится: он работает без cookie
 * и не отслеживает посетителя между сайтами, поэтому грузится всегда.
 *
 * ─── Идентификаторы счётчиков ───────────────────────────────────────
 * Заполните значения ниже. Пока они пустые, соответствующий счётчик
 * не подключается, даже если посетитель дал согласие.
 */
(function () {
  'use strict';

  var TRACKERS = {
    ga4: '',      // Google Analytics 4, вида 'G-XXXXXXXXXX'
    ads: '',      // Google Ads, вида 'AW-XXXXXXXXX'
    metrika: ''   // Яндекс.Метрика, номер счётчика, вида '12345678'
  };

  var STORAGE_KEY = 'relogid_consent';
  var VERSION = 1;

  var TEXT = {
    ru: {
      title: 'Согласие на аналитику и рекламу',
      body: 'Мы хотим понимать, откуда приходят посетители и какие обращения приносит реклама. ' +
            'Для этого нужны счётчики Google и Яндекса — они записывают данные в ваш браузер ' +
            'и передают их за пределы ЕС. Без вашего согласия мы их не подключаем.',
      detailsOpen: 'Настроить',
      detailsClose: 'Свернуть',
      acceptAll: 'Принять всё',
      rejectAll: 'Только необходимое',
      save: 'Сохранить выбор',
      policy: 'Подробнее — в политике cookie',
      policyHref: '/cookies',
      groups: {
        google: {
          name: 'Google — аналитика и реклама',
          note: 'Google Analytics и тег Google Ads. Данные передаются в США.'
        },
        yandex: {
          name: 'Яндекс — аналитика и реклама',
          note: 'Яндекс.Метрика для оценки кампаний в Директе. Данные передаются в Россию.'
        }
      },
      necessary: 'Работа сайта и обезличенный подсчёт визитов без cookie — всегда включены, ' +
                 'без них сайт не работает.',
      reopen: 'Настройки cookie'
    },
    en: {
      title: 'Analytics and advertising consent',
      body: 'We would like to understand where visitors come from and which enquiries our ' +
            'advertising brings. That requires counters from Google and Yandex — they store data ' +
            'in your browser and transfer it outside the EU. We do not load them without your consent.',
      detailsOpen: 'Customise',
      detailsClose: 'Hide options',
      acceptAll: 'Accept all',
      rejectAll: 'Essential only',
      save: 'Save choice',
      policy: 'More in our Cookie Policy',
      policyHref: '/en/cookies',
      groups: {
        google: {
          name: 'Google — analytics and advertising',
          note: 'Google Analytics and the Google Ads tag. Data is transferred to the USA.'
        },
        yandex: {
          name: 'Yandex — analytics and advertising',
          note: 'Yandex.Metrica, used to measure Yandex Direct campaigns. Data is transferred to Russia.'
        }
      },
      necessary: 'Site operation and cookieless visit counting are always on — the site does not ' +
                 'work without them.',
      reopen: 'Cookie settings'
    }
  };

  var lang = (document.documentElement.lang || 'ru').slice(0, 2) === 'en' ? 'en' : 'ru';
  var t = TEXT[lang];

  /* ---------- Хранилище ---------- */

  function readConsent() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== VERSION) return null;
      return { google: parsed.google === true, yandex: parsed.yandex === true };
    } catch (err) {
      // Приватный режим или запрет хранилища: считаем, что решения нет,
      // и ничего не грузим — это безопасная сторона.
      return null;
    }
  }

  function writeConsent(choice) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: VERSION,
        google: choice.google === true,
        yandex: choice.yandex === true,
        decidedAt: new Date().toISOString()
      }));
    } catch (err) {
      // Записать не удалось — согласие действует только на текущую страницу.
    }
  }

  /* ---------- Подключение счётчиков ---------- */

  var loaded = { google: false, yandex: false };

  function addScript(src, onload) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    if (onload) s.onload = onload;
    document.head.appendChild(s);
  }

  function loadGoogle() {
    if (loaded.google) return;
    var id = TRACKERS.ga4 || TRACKERS.ads;
    if (!id) return;
    loaded.google = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());

    addScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id), function () {
      if (TRACKERS.ga4) window.gtag('config', TRACKERS.ga4);
      if (TRACKERS.ads) window.gtag('config', TRACKERS.ads);
    });
  }

  function loadYandex() {
    if (loaded.yandex || !TRACKERS.metrika) return;
    loaded.yandex = true;

    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Number(new Date());

    addScript('https://mc.yandex.ru/metrika/tag.js', function () {
      window.ym(TRACKERS.metrika, 'init', {
        clickmap: true,
        trackLinks: true,
        accurateTrackBounce: true
        // Вебвизор намеренно выключен: запись сессий — куда более тяжёлая
        // обработка, чем подсчёт визитов, и отдельного согласия она не получала.
      });
    });
  }

  function applyConsent(choice) {
    if (choice.google) loadGoogle();
    if (choice.yandex) loadYandex();
  }

  /* ---------- Баннер ---------- */

  var banner = null;

  function closeBanner() {
    if (!banner) return;
    banner.remove();
    banner = null;
  }

  function decide(choice) {
    writeConsent(choice);
    applyConsent(choice);
    closeBanner();
    // Отзыв согласия убирает счётчики только со следующей загрузки:
    // выгрузить уже исполняющийся сторонний скрипт из страницы нельзя.
    if (loaded.google && !choice.google) window.location.reload();
    else if (loaded.yandex && !choice.yandex) window.location.reload();
  }

  function group(key, checked) {
    var info = t.groups[key];
    var row = document.createElement('label');
    row.className = 'consent__group';

    var box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'consent__box';
    box.checked = checked === true;   // по умолчанию всегда снята
    box.dataset.group = key;

    var text = document.createElement('span');
    var name = document.createElement('span');
    name.className = 'consent__group-name';
    name.textContent = info.name;
    var note = document.createElement('span');
    note.className = 'consent__group-note';
    note.textContent = info.note;
    text.appendChild(name);
    text.appendChild(note);

    row.appendChild(box);
    row.appendChild(text);
    return row;
  }

  function showBanner(current) {
    if (banner) return;
    var saved = current || { google: false, yandex: false };

    banner = document.createElement('div');
    banner.className = 'consent';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'false');
    banner.setAttribute('aria-labelledby', 'consent-title');

    var inner = document.createElement('div');
    inner.className = 'consent__inner';

    var title = document.createElement('h2');
    title.className = 'consent__title';
    title.id = 'consent-title';
    title.textContent = t.title;

    var body = document.createElement('p');
    body.className = 'consent__text';
    body.textContent = t.body;

    var link = document.createElement('a');
    link.className = 'consent__link';
    link.href = t.policyHref;
    link.textContent = t.policy;

    var details = document.createElement('div');
    details.className = 'consent__details is-hidden';
    var necessary = document.createElement('p');
    necessary.className = 'consent__necessary';
    necessary.textContent = t.necessary;
    details.appendChild(necessary);
    details.appendChild(group('google', saved.google));
    details.appendChild(group('yandex', saved.yandex));

    var actions = document.createElement('div');
    actions.className = 'consent__actions';

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'consent__btn consent__btn--quiet';
    toggle.textContent = t.detailsOpen;

    var reject = document.createElement('button');
    reject.type = 'button';
    reject.className = 'consent__btn consent__btn--ghost';
    reject.textContent = t.rejectAll;

    var accept = document.createElement('button');
    accept.type = 'button';
    accept.className = 'consent__btn consent__btn--primary';
    accept.textContent = t.acceptAll;

    var save = document.createElement('button');
    save.type = 'button';
    save.className = 'consent__btn consent__btn--primary is-hidden';
    save.textContent = t.save;

    toggle.addEventListener('click', function () {
      var open = details.classList.toggle('is-hidden') === false;
      toggle.textContent = open ? t.detailsClose : t.detailsOpen;
      accept.classList.toggle('is-hidden', open);
      save.classList.toggle('is-hidden', !open);
    });

    reject.addEventListener('click', function () {
      decide({ google: false, yandex: false });
    });

    accept.addEventListener('click', function () {
      decide({ google: true, yandex: true });
    });

    save.addEventListener('click', function () {
      var boxes = details.querySelectorAll('.consent__box');
      var choice = { google: false, yandex: false };
      Array.prototype.forEach.call(boxes, function (b) {
        choice[b.dataset.group] = b.checked;
      });
      decide(choice);
    });

    actions.appendChild(toggle);
    actions.appendChild(reject);
    actions.appendChild(accept);
    actions.appendChild(save);

    inner.appendChild(title);
    inner.appendChild(body);
    inner.appendChild(link);
    inner.appendChild(details);
    inner.appendChild(actions);
    banner.appendChild(inner);
    document.body.appendChild(banner);

    accept.focus();
  }

  /* ---------- Ссылка «Настройки cookie» в футере ---------- */

  function mountReopenLink() {
    var holders = document.querySelectorAll('.footer__legal');
    Array.prototype.forEach.call(holders, function (holder) {
      var a = document.createElement('a');
      a.href = '#';
      a.className = 'consent__reopen';
      a.textContent = t.reopen;
      a.addEventListener('click', function (event) {
        event.preventDefault();
        showBanner(readConsent());
      });
      holder.appendChild(a);
    });
  }

  /* ---------- Запуск ---------- */

  function init() {
    var stored = readConsent();
    if (stored) applyConsent(stored);
    else showBanner(null);
    mountReopenLink();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
