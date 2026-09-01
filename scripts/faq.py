# -*- coding: utf-8 -*-
u"""Блок вопросов и ответов на главной: разметка и schema.org из одного места.

Google засчитывает FAQPage только тогда, когда текст ответа в разметке совпадает
с видимым текстом страницы. Держать два списка руками — гарантированно
разъехаться, поэтому HTML и JSON-LD собираются здесь из одного источника.

Запуск: python3 scripts/faq.py
Вставка идёт между маркерами FAQ:START / FAQ:END в index.html и en/index.html.
"""
import io, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RU = {
    'title': u'Частые вопросы про релокацию на Кипр',
    'lead': u'Коротко о том, что спрашивают чаще всего. Если вашего вопроса здесь нет — '
            u'напишите в форме ниже, ответим по вашему случаю.',
    'items': [
        (u'Сколько времени занимает релокация на Кипр?',
         u'Срок складывается из трёх частей: подготовка документов, подача и рассмотрение. '
         u'Самой длинной обычно оказывается первая — переводы, апостили и справки собираются '
         u'в той стране, где они выданы, и именно здесь чаще всего теряют недели. Рассмотрение '
         u'идёт по регламенту миграционной службы и от нас не зависит. На брифинге мы называем '
         u'срок по вашему основанию и фиксируем его в Case Map, чтобы вы понимали, что за чем идёт.',
         (u'/blog/relokaciya-na-kipr-s-chego-nachat', u'Подробно: как устроен процесс переезда')),

        (u'С чего начать переезд на Кипр?',
         u'С выбора основания, а не со сбора документов. От того, по какому основанию вы получаете '
         u'статус — работа, собственная компания, финансовая независимость, воссоединение семьи, '
         u'учёба — зависит и комплект документов, и сроки, и права, которые статус вам даёт. '
         u'Люди часто начинают собирать бумаги раньше, чем выбрали путь, и половину потом собирают заново.',
         (u'/blog/osnovaniya-dlya-vnzh-na-kipre', u'Подробно: основания для ВНЖ и как выбрать своё')),

        (u'Какие документы нужны для ВНЖ на Кипре?',
         u'Базовая часть общая почти для всех оснований: заграничный паспорт, подтверждение основания, '
         u'справка об отсутствии судимости, медицинская страховка, подтверждение места проживания '
         u'и документы о доходах или средствах. Дальше набор расходится по основаниям. '
         u'Отдельная работа — легализация: переводы, апостили и сроки годности справок, '
         u'которые истекают, пока собирается остальное.',
         (u'/blog/dokumenty-dlya-pereezda-na-kipr', u'Подробно: документы и порядок их сбора')),

        (u'Сколько стоит релокация на Кипр?',
         u'Бюджет складывается из трёх частей: обязательные государственные платежи, услуги третьих лиц '
         u'(переводы, апостили, страховка, аренда, банк) и наше сопровождение. Первые две зависят от '
         u'основания и состава семьи, поэтому назвать цифру до брифинга — значит выдумать её. '
         u'После брифинга вы получаете смету на весь кейс одним документом, без дописок по ходу.'),

        (u'Можно ли переехать на Кипр с семьёй?',
         u'Да. Супруг и несовершеннолетние дети, как правило, идут зависимыми лицами к основному '
         u'заявителю. Считать семью нужно с самого начала: от состава зависят и требования к доходу, '
         u'и жильё, и страховка, и сроки. Мы ведём семью одним кейсом, а не отдельными заявками, '
         u'и сразу закладываем школу или сад, если дети школьного возраста.',
         (u'/blog/pereezd-na-kipr-s-semyoy', u'Подробно: переезд на Кипр с семьёй')),

        (u'Нужно ли лететь на Кипр, чтобы подать документы?',
         u'Часть шагов требует личного присутствия — как минимум сдача биометрии. Мы планируем поездку '
         u'так, чтобы за один приезд закрыть максимум: подачу, банк, осмотр жилья, регистрацию. '
         u'Что можно сделать удалённо или по доверенности — делаем без вас.'),

        (u'Откроют ли банковский счёт на Кипре нерезиденту?',
         u'Кипрские банки проверяют источник происхождения средств и связь заявителя со страной, '
         u'поэтому счёт открывается не автоматически. Пакет для банка мы готовим заранее, параллельно '
         u'с иммиграционным, — так у вас не возникает паузы между получением статуса и рабочим счётом.'),

        (u'Что делать, если пришёл отказ?',
         u'Сначала разобрать причину. Значительная часть отказов процедурная: неполный комплект, '
         u'истёкшая справка, несоответствие формата документа. Такие случаи лечатся исправлением и '
         u'повторной подачей. Отказ по существу — другой разговор: тогда мы пересобираем основание. '
         u'Мы честно говорим на брифинге, если видим в кейсе слабое место.'),

        (u'Чем вы отличаетесь от юриста или агентства недвижимости?',
         u'Юрист закрывает документы, агент — жильё, банк — счёт, и каждый отвечает только за свой кусок. '
         u'Стыки между ними обычно остаются на вас. Мы держим весь кейс: один менеджер отвечает за '
         u'маршрут целиком, включая те места, где один этап упирается в другой.'),

        (u'Вы работаете с компаниями?',
         u'Да. Для разовой релокации группы сотрудников есть Corporate Mobility Project — единая смета, '
         u'план по срокам и отчётность по каждому человеку. Для постоянного потока переездов — '
         u'Mobility Desk: мы работаем как внешний отдел мобильности и снимаем задачу с HR и Legal.'),
    ],
}

EN = {
    'title': u'Frequently asked questions about relocating to Cyprus',
    'lead': u'The questions we hear most often. If yours is not here, ask through the form below '
            u'and we will answer for your case.',
    'items': [
        (u'How long does relocation to Cyprus take?',
         u'The timeline has three parts: preparing documents, filing, and the review itself. The first '
         u'is usually the longest — translations, apostilles and certificates are obtained in the country '
         u'that issued them, and that is where weeks are most often lost. The review follows the migration '
         u'service’s own schedule and is outside anyone’s control. At the briefing we give the timeline '
         u'for your specific route and fix it in the Case Map.'),

        (u'Where do I start when moving to Cyprus?',
         u'With choosing the legal ground, not with collecting papers. The ground on which you obtain your '
         u'status — employment, your own company, financial independence, family reunification, study — '
         u'determines the document set, the timeline, and the rights the status gives you. People often start '
         u'gathering documents before choosing the route, and end up collecting half of them twice.'),

        (u'Which documents are needed for a Cyprus residence permit?',
         u'The common core is much the same across grounds: passport, proof of the chosen ground, '
         u'a criminal record certificate, health insurance, proof of accommodation, and evidence of income '
         u'or funds. Beyond that the set diverges by ground. Legalisation is work in its own right: '
         u'translations, apostilles, and the expiry dates of certificates that run out while the rest '
         u'is still being collected.'),

        (u'How much does relocation to Cyprus cost?',
         u'The budget has three parts: mandatory government fees, third-party services (translations, '
         u'apostilles, insurance, rent, banking) and our own support. The first two depend on the ground '
         u'and the size of the family, so naming a figure before the briefing would mean inventing it. '
         u'After the briefing you get one estimate for the whole case, with no additions along the way.'),

        (u'Can I move to Cyprus with my family?',
         u'Yes. A spouse and minor children normally travel as dependants of the main applicant. The family '
         u'has to be counted from the very start: its composition drives the income requirements, the housing, '
         u'the insurance and the timeline. We run the family as a single case rather than separate '
         u'applications, and plan school or nursery from the outset where children are of school age.'),

        (u'Do I have to fly to Cyprus to file?',
         u'Some steps require you in person — biometrics at the very least. We plan the trip so that one visit '
         u'covers as much as possible: filing, the bank, viewing accommodation, registration. Anything that can '
         u'be done remotely or by power of attorney, we do without you.'),

        (u'Will a Cyprus bank open an account for a non-resident?',
         u'Cypriot banks check the source of funds and the applicant’s connection to the country, so an account '
         u'is not opened automatically. We prepare the bank pack in advance, in parallel with the immigration one, '
         u'so there is no gap between receiving your status and having a working account.'),

        (u'What happens if the application is refused?',
         u'First we establish why. A significant share of refusals are procedural: an incomplete set, an expired '
         u'certificate, a document in the wrong format. Those are fixed and refiled. A refusal on the merits is '
         u'a different conversation — then we rebuild the ground. If we see a weak point in your case, we say so '
         u'at the briefing rather than later.'),

        (u'How are you different from a lawyer or an estate agency?',
         u'A lawyer handles documents, an agent handles housing, a bank handles the account — and each is '
         u'responsible only for their own piece. The joints between them usually end up on you. We hold the whole '
         u'case: one manager owns the entire route, including the points where one stage depends on another.'),

        (u'Do you work with companies?',
         u'Yes. For a one-off relocation of a group of employees there is Corporate Mobility Project — one estimate, '
         u'a schedule and reporting on every person. For a continuous flow of moves there is Mobility Desk: '
         u'we act as your external mobility function and take the task off HR and Legal.'),
    ],
}


def esc(text):
    return (text.replace(u'&', u'&amp;').replace(u'<', u'&lt;').replace(u'>', u'&gt;'))


def section_html(data):
    u"""Разметка блока. К ответу можно прикрепить ссылку на разбор в блоге —
    в JSON-LD она не идёт: там остаётся чистый текст ответа, который целиком
    виден на странице, а ссылка — дополнение сверх него."""
    rows = []
    for item in data['items']:
        question, answer = item[0], item[1]
        link = item[2] if len(item) > 2 else None
        more = (u'<p class="faq__more"><a href="%s">%s</a></p>'
                % (link[0], esc(link[1]))) if link else u''
        rows.append(
            u'          <details class="faq__item">\n'
            u'            <summary class="faq__q">%s</summary>\n'
            u'            <div class="faq__a"><p>%s</p>%s</div>\n'
            u'          </details>' % (esc(question), esc(answer), more))
    return (
        u'    <!-- 6. ВОПРОСЫ -->\n'
        u'    <section class="section section--light" id="faq">\n'
        u'      <div class="container">\n'
        u'        <h2 class="section__title">%s</h2>\n'
        u'        <p class="section__lead">%s</p>\n'
        u'        <div class="faq">\n%s\n        </div>\n'
        u'      </div>\n'
        u'    </section>' % (esc(data['title']), esc(data['lead']), u'\n'.join(rows)))


def faq_jsonld(data):
    payload = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        'mainEntity': [
            {
                '@type': 'Question',
                'name': item[0],
                'acceptedAnswer': {'@type': 'Answer', 'text': item[1]},
            }
            for item in data['items']
        ],
    }
    body = json.dumps(payload, ensure_ascii=False, indent=2)
    body = u'\n'.join(u'  ' + line for line in body.split(u'\n'))
    return u'  <script type="application/ld+json">\n%s\n  </script>' % body


def replace_block(path, marker, body):
    full = os.path.join(ROOT, path)
    text = io.open(full, encoding='utf-8').read()
    pattern = re.compile(
        r'(\n?[ \t]*<!-- %s:START -->\n).*?([ \t]*<!-- %s:END -->)' % (marker, marker),
        re.S)
    assert pattern.search(text), u'нет маркеров %s в %s' % (marker, path)
    text = pattern.sub(lambda m: m.group(1) + body + u'\n' + m.group(2), text)
    io.open(full, 'w', encoding='utf-8').write(text)


for path, data in (('index.html', RU), ('en/index.html', EN)):
    replace_block(path, 'FAQ', section_html(data))
    replace_block(path, 'FAQSCHEMA', faq_jsonld(data))
    print(u'обновлён %s — %d вопросов' % (path, len(data['items'])))
