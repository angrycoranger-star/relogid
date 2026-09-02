# -*- coding: utf-8 -*-
u"""Контраст текста поверх стеклянных слоёв.
Значения не вписаны руками — читаются из styles.css, чтобы проверка
не разошлась со стилями при следующей правке."""
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = io.open(os.path.join(ROOT, 'styles.css'), encoding='utf-8').read()

def token(name):
    m = re.search(r'--%s:\s*([^;]+);' % re.escape(name), CSS, re.S)
    assert m, u'нет токена --' + name
    return m.group(1).strip()

def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def lum(c):
    r, g, b = (srgb(x) for x in c)
    return .2126 * r + .7152 * g + .0722 * b

def ratio(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + .05) / (lo + .05)

def over(fg, alpha, bg):
    return tuple(fg[i] * alpha + bg[i] * (1 - alpha) for i in range(3))

# Самая прозрачная точка градиента заливки — нижний край.
def bottom_alpha(css_value):
    alphas = [float(a) for a in re.findall(r'rgba\(255,\s*255,\s*255,\s*([\d.]+)\)', css_value)]
    assert alphas, u'в заливке нет rgba: ' + css_value
    return min(alphas)

# Самое сильное пятно подсветки, попадающее под карточки.
orbs = [float(a) for a in re.findall(
    r'radial-gradient\([^,]*,\s*rgba\(4, 145, 130,\s*([\d.]+)\)\s*0%', CSS)]
teal_orb = max(o for o in orbs if o < .4)   # тёмная секция считается отдельно

GLASS = bottom_alpha(token('glass-fill'))
GLASS_STRONG = bottom_alpha(token('glass-fill-strong'))

WHITE, BG_LIGHT = (255, 255, 255), hex_rgb(token('bg-light'))
NAVY, TEAL = hex_rgb(token('navy')), hex_rgb(token('accent'))
TEXT, MUTED = hex_rgb(token('text')), hex_rgb(token('text-muted'))
ON_GLASS = hex_rgb(token('accent-on-glass'))

backdrops = {
    u'белая секция с пятном': over(TEAL, teal_orb, WHITE),
    u'светлая секция с пятном': over(TEAL, teal_orb, BG_LIGHT),
    u'светлая секция с синим пятном': over(NAVY, .20, BG_LIGHT),
    u'hero, бирюзовое пятно': over(TEAL, .34, BG_LIGHT),
    u'hero, синее пятно': over(NAVY, .21, BG_LIGHT),
}

rows = []
rows_ui = []   # границы элементов управления: норма 3:1, не 4.5
for name, bd in backdrops.items():
    surface = over(WHITE, GLASS, bd)
    rows.append((u'%s — основной текст' % name, ratio(MUTED, surface)))
    rows.append((u'%s — заголовок' % name, ratio(NAVY, surface)))
    rows.append((u'%s — бирюзовая подпись' % name, ratio(ON_GLASS, surface)))

# Баннер согласия и поля ввода — на более плотной заливке.
consent = over(WHITE, GLASS_STRONG, over(TEAL, teal_orb, BG_LIGHT))
rows.append((u'баннер согласия — текст', ratio(MUTED, consent)))
rows.append((u'баннер согласия — ссылка', ratio(ON_GLASS, consent)))
rows.append((u'белый текст на тёмной секции', ratio(WHITE, over(TEAL, .45, NAVY))))
rows.append((u'подзаголовок формы (белый 72%)',
             ratio(over(WHITE, .72, over(TEAL, .45, NAVY)), over(TEAL, .45, NAVY))))

# --- Кнопки ---
# Кнопки светлые и полупрозрачные, надпись тёмная. Значит худший случай —
# самая ТЁМНАЯ подложка: она просвечивает сквозь заливку и сближается
# по светлоте с надписью. Берём самый прозрачный край градиента.
def token_value(name):
    m = re.search(r'--%s:\s*([^;]+);' % re.escape(name), CSS, re.S)
    assert m, u'нет токена --' + name
    return m.group(1)

def fill_stops(token):
    return [(tuple(int(n) for n in m[0].split(',')), float(m[1]))
            for m in re.findall(r'rgba\(([\d\s,]+),\s*([\d.]+)\)', token_value(token))]

light_backdrops = {
    u'белая секция': WHITE,
    u'светлая секция': BG_LIGHT,
    u'пятно подсветки': over(TEAL, teal_orb, WHITE),
}
# Кнопка отправки лежит на панели формы, а не прямо на секции.
dark_backdrops = {
    u'панель формы в пятне': over(WHITE, .06, over(TEAL, .45, NAVY)),
    u'панель формы без пятна': over(WHITE, .06, NAVY),
}

BUTTONS = (
    (u'btn-fill', u'кнопка', ON_GLASS, light_backdrops),
    (u'pill-fill', u'активная пилюля', ON_GLASS, light_backdrops),
    (u'btn-fill-dark', u'кнопка отправки', WHITE, dark_backdrops),
)

for token, label, ink, backdrops in BUTTONS:
    base, alpha = min(fill_stops(token), key=lambda st: st[1])
    for where, bd in backdrops.items():
        rows.append((u'%s на подложке «%s»' % (label, where),
                     ratio(ink, over(base, alpha, bd))))

# --- Форма заявки на тёмной секции ---
# Заливки у полей нет: текст лежит прямо на панели формы, а поле обозначено
# линией снизу. Линия — единственный признак поля, поэтому у неё норма как
# у границы элемента управления: 3:1.
panel_glow = over(WHITE, .06, over(TEAL, .45, NAVY))   # самый прозрачный край панели
panel_plain = over(WHITE, .06, NAVY)

# Заливку пилюли читаем из её собственного правила, а не поиском по всему
# файлу: иначе регулярка цепляет чужие градиенты и проверка врёт.
def rule(selector):
    m = re.search(re.escape(selector) + r'\s*\{([^}]*)\}', CSS, re.S)
    assert m, u'нет правила ' + selector
    return m.group(1)

def alpha_of(pattern):
    m = re.search(pattern, CSS, re.S)
    assert m, u'не найдено в стилях: ' + pattern
    return float(m.group(1))

underline = alpha_of(r'border-bottom: 1\.5px solid rgba\(255, 255, 255, ([\d.]+)\)')
placeholder = alpha_of(r'\.section--navy \.field ::placeholder \{ color: rgba\(255, 255, 255, ([\d.]+)\)')
pill_ring = float(re.search(r'box-shadow: 0 0 0 1px rgba\(255, 255, 255, ([\d.]+)\)',
                            rule('.switch--form::before')).group(1))
pill_fill = min(float(a) for a in re.findall(
    r'rgba\(255, 255, 255, ([\d.]+)\)', rule('.switch--form::before')))

for where, bd in ((u'без пятна', panel_plain), (u'в пятне', panel_glow)):
    rows.append((u'введённый текст в поле, %s' % where, ratio(WHITE, bd)))
    rows.append((u'подсказка в поле, %s' % where, ratio(over(WHITE, placeholder, bd), bd)))
    rows.append((u'текст выбранной вкладки, %s' % where,
                 ratio(WHITE, over(WHITE, pill_fill, bd))))
    rows.append((u'текст невыбранной вкладки, %s' % where,
                 ratio(over(WHITE, .70, bd), bd)))
    rows_ui.append((u'линия под полем, %s' % where,
                    ratio(over(WHITE, underline, bd), bd)))
    rows_ui.append((u'кромка выбранной вкладки, %s' % where,
                    ratio(over(WHITE, pill_ring, bd), bd)))
    # Кнопка отправки почти прозрачная: опознать её как кнопку помогает кромка.
    rows_ui.append((u'кромка кнопки отправки, %s' % where,
                    ratio(hex_rgb(token_value('btn-ring-dark').split()[-1]), bd)))

bad = 0
for name, value in rows:
    good = value >= 4.5
    bad += 0 if good else 1
    print(u'%s  %5.2f  %s' % ('OK  ' if good else 'МАЛО', value, name))
for name, value in rows_ui:
    good = value >= 3.0
    bad += 0 if good else 1
    print(u'%s  %5.2f  %s  (норма 3:1)' % ('OK  ' if good else 'МАЛО', value, name))

print(u'\nзаливка стекла снизу: %.2f, плотная: %.2f, самое сильное пятно: %.2f'
      % (GLASS, GLASS_STRONG, teal_orb))
print(u'проблемных пар: %d из %d' % (bad, len(rows) + len(rows_ui)))
sys.exit(1 if bad else 0)
