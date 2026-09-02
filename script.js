(function () {
  'use strict';

  /* ---------- Язык страницы ----------
     Английская версия лежит на /en и открывается только по переключателю
     в шапке: автоматического перенаправления по языку браузера нет,
     посетитель сам выбирает язык. Тексты берём из таблицы по lang. */
  var LANG = (document.documentElement.lang || 'ru').slice(0, 2) === 'en' ? 'en' : 'ru';

  var TEXT = {
    ru: {
      sending: 'Отправляем…',
      invalid: 'Заполните обязательные поля, чтобы мы могли ответить.',
      success: 'Заявка принята. Свяжемся с вами и пришлём Case Map.',
      failed: 'Не удалось отправить заявку.',
      fallback: ' Напишите нам на hello@relogid.com — ответим тем же составом.'
    },
    en: {
      sending: 'Sending…',
      invalid: 'Please fill in the required fields so we can reply.',
      success: 'Enquiry received. We will get in touch and send your Case Map.',
      failed: 'The enquiry could not be sent.',
      fallback: ' Write to hello@relogid.com — we will reply with the same information.'
    }
  };

  var t = TEXT[LANG];

  /* ---------- Движение ----------
     Пилюля переключателя переезжает сама, средствами стилей: скрипту нужно
     лишь сказать, какая половина выбрана. Появление панели включается только
     после действия пользователя — при первой отрисовке содержимое должно
     просто быть на месте, без выезда. */
  function markSwitch(button) {
    var track = button && button.closest ? button.closest('.switch') : null;
    if (!track) return;
    var halves = track.querySelectorAll('.switch__btn');
    track.dataset.active = String(Array.prototype.indexOf.call(halves, button));
  }

  function playEntrance(el) {
    if (!el) return;
    el.classList.remove('is-entering');
    void el.offsetWidth;            // перезапуск анимации на том же элементе
    el.classList.add('is-entering');
  }

  /* ---------- Переключатель сегментов: компании / частные лица ---------- */
  var segmentButtons = document.querySelectorAll('[data-segment]');
  var panels = {
    b2b: document.getElementById('panel-b2b'),
    b2c: document.getElementById('panel-b2c')
  };

  function setSegment(segment, animate) {
    segmentButtons.forEach(function (btn) {
      var active = btn.dataset.segment === segment;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) markSwitch(btn);
    });

    Object.keys(panels).forEach(function (key) {
      var panel = panels[key];
      if (!panel) return;
      var active = key === segment;
      panel.classList.toggle('is-hidden', !active);
      panel.hidden = !active;
      if (active && animate) playEntrance(panel);
    });

    // Форма подстраивается под выбранный сегмент
    setFormType(segment === 'b2b' ? 'company' : 'person', animate);
  }

  segmentButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setSegment(btn.dataset.segment, true);
    });
  });

  /* ---------- Переключатель формы: компания / физлицо ---------- */
  var formButtons = document.querySelectorAll('[data-form-type]');
  var fieldGroups = {
    company: document.getElementById('fields-company'),
    person: document.getElementById('fields-person')
  };
  var typeInput = document.getElementById('lead-type');
  var note = document.getElementById('form-note');

  function setFormType(type, animate) {
    if (!typeInput) return;
    typeInput.value = type;

    formButtons.forEach(function (btn) {
      var active = btn.dataset.formType === type;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) markSwitch(btn);
    });

    Object.keys(fieldGroups).forEach(function (key) {
      var group = fieldGroups[key];
      if (!group) return;
      var active = key === type;
      group.classList.toggle('is-hidden', !active);
      group.hidden = !active;
      if (active && animate) playEntrance(group);
      // Скрытые поля отключаем: они не валидируются и не попадают в FormData
      group.querySelectorAll('input, select, textarea').forEach(function (el) {
        el.disabled = !active;
      });
    });

    if (note) {
      note.textContent = '';
      note.className = 'form__note';
    }
  }

  formButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setFormType(btn.dataset.formType, true);
    });
  });

  /* ---------- Отправка формы ---------- */
  var form = document.getElementById('lead-form');

  var submitButton = form ? form.querySelector('button[type="submit"]') : null;
  var submitLabel = submitButton ? submitButton.textContent : '';
  var sending = false;

  function setSending(state) {
    sending = state;
    if (!submitButton) return;
    submitButton.disabled = state;
    submitButton.textContent = state ? t.sending : submitLabel;
  }

  if (form) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (sending) return;

      if (!form.checkValidity()) {
        form.querySelectorAll(':invalid').forEach(function (el) {
          el.classList.add('is-touched');
        });
        var firstInvalid = form.querySelector(':invalid');
        if (firstInvalid) firstInvalid.focus();
        if (note) {
          note.textContent = t.invalid;
          note.className = 'form__note is-error';
        }
        return;
      }

      var data = {};
      new FormData(form).forEach(function (value, key) {
        data[key] = typeof value === 'string' ? value.trim() : value;
      });
      data.lang = LANG;   // чтобы ответ и уведомление были на языке заявки

      var currentType = data.type;
      setSending(true);
      if (note) {
        note.textContent = '';
        note.className = 'form__note';
      }

      try {
        var response = await fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });

        var payload = await response.json().catch(function () { return {}; });

        if (!response.ok || !payload.ok) {
          throw new Error(payload.error || t.failed);
        }

        form.reset();
        if (typeInput) typeInput.value = currentType; // reset() вернул бы значение по умолчанию
        form.querySelectorAll('.is-touched').forEach(function (el) {
          el.classList.remove('is-touched');
        });

        if (note) {
          note.textContent = t.success;
          note.className = 'form__note is-success';
        }
      } catch (err) {
        if (note) {
          note.textContent = err.message + t.fallback;
          note.className = 'form__note is-error';
        }
      } finally {
        setSending(false);
      }
    });
  }

  /* ---------- Год в футере ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Стартовое состояние ---------- */
  setSegment('b2b');
})();
