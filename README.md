# Космос — 3D-атлас Harness 3D

Публичная витрина космического направления Harness 3D. Только статический сайт: исходный код движка в этот репозиторий не входит.

**Открыть сайт:** https://yunusovt983-art.github.io/3d_cosmos/

## Что здесь

- [Солнечная система](solar.html) — орбиты, эфемериды, масштаб и спутники.
- Девять планетных сцен: [Солнце](planet-sun.html), [Меркурий](planet-mercury.html), [Венера](planet-venus.html), [Марс](planet-mars.html), [Юпитер](planet-jupiter.html), [Сатурн](planet-saturn.html), [Уран](planet-uranus.html), [Нептун](planet-neptune.html), [Луна](planet-moon.html).
- [Галактика и чёрная дыра Sgr A*](galaxy.html).
- [Магнитосфера Земли и солнечные вспышки](magnetosphere.html).
- [Ядерные ракетные двигатели](nuclear-rocket.html) — математическая физика 0-D модели РД-0410: кинетика нейтронов, тепловой баланс H₂, сопло и тяга.
- [Физика атмосферы](atmosphere-physics.html) — гидростатика, шкала высот, сухая адиабата, геострофический ветер и вихрь.
- [Астрофизика](astrophysics.html) — звёздная структура и Лейн–Эмден, метрика Шварцшильда, кривые вращения и космология.

На главной [index.html](index.html) — вход в атлас: интерактивная схема орбит, карточки миров, обзор сцен и границ расчёта.

## SEO и микроразметка

- У каждой страницы один `h1`, уникальные `title` и `description`, самоссылающийся `canonical`, `meta robots` с `max-image-preview:large`, Open Graph (Meta/Facebook) с `og:image` 1200×630 и Twitter Card. У каждой страницы своя обложка в `cosmos/og/`.
- Микроразметка — JSON-LD Schema.org (формат, рекомендованный Google): `WebSite`, `Organization` и `CollectionPage` с `ItemList` на главной; `WebPage`, `BreadcrumbList` и `WebApplication` на сценах; `WebPage`, `BreadcrumbList` и `LearningResource` на трёх разборах по математической физике.
- В `sitemap.xml` — все 16 страниц, `robots.txt` указывает на него. `404.html` отдаётся GitHub Pages и закрыт от индексации.
- Навигация: меню в шапке, отдельное мобильное `<details>`-меню со всеми разделами и тремя разборами, кнопка «Математическая физика» в hero, видимые хлебные крошки статей и `SiteNavigationElement` в JSON-LD главной.
- Регрессия: `python3 -m unittest discover -s tests -v`. Проверить разметку внешне можно через Google Rich Results Test и Schema Markup Validator.

## Локальный просмотр

```sh
python3 -m http.server 8000
# http://127.0.0.1:8000/
```

Сборка не нужна. Файл `.nojekyll` отключает Jekyll на GitHub Pages. Тяжёлые текстуры и данные лежат в `planet-data/`, `solar-data/` и `galaxy-data/` и загружаются только по мере открытия соответствующей сцены.

## Источник и границы

Сайт — витрина. Он не заменяет исходники, тесты и Wiki движка. Числа, формулы, атрибуция данных и пометки «расчёт / стилизация» находятся на страницах сцен; срез сайта — 19.12.2026.
