#!/usr/bin/env python3
"""Regression checks for the SEO surface of the static 3D-cosmos atlas.

These tests encode the promises that make the atlas discoverable:
one descriptive <title>/description/H1 per page, a self-referencing canonical,
Open Graph/Twitter previews, Schema.org JSON-LD (WebSite, WebPage,
BreadcrumbList, WebApplication, ItemList) and a complete sitemap/robots pair.

Run: python3 -m unittest discover -s tests -v
"""

from __future__ import annotations

import json
import re
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://yunusovt983-art.github.io/3d_cosmos/"
SITEMAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
ORG_ID = BASE + "#organization"
WEBSITE_ID = BASE + "#website"
NOINDEX_PAGES = {"404.html"}
ARTICLE_PAGES = {"nuclear-rocket.html", "atmosphere-physics.html", "astrophysics.html"}


def page_files():
    return sorted(p for p in ROOT.glob("*.html") if p.name not in NOINDEX_PAGES)


def canonical_for(name):
    return BASE if name == "index.html" else BASE + name


class PageParser(HTMLParser):
    """Small HTMLParser facade with only what the SEO checks need."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lang = None
        self.meta = []
        self.canonical = None
        self.anchors = []
        self.jsonld = []
        self._capture = None
        self._buf = []
        self._title = []
        self._h1 = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.lang = attrs.get("lang")
        elif tag == "meta":
            self.meta.append(attrs)
        elif tag == "link" and "canonical" in (attrs.get("rel") or "").split():
            self.canonical = attrs.get("href")
        elif tag == "a":
            self.anchors.append(attrs.get("href", ""))
        elif tag in ("title", "h1"):
            self._capture = tag
            self._buf = []
        elif tag == "script" and (attrs.get("type") or "").strip().lower() == "application/ld+json":
            self._capture = "ld+json"
            self._buf = []

    def handle_data(self, data):
        if self._capture:
            self._buf.append(data)

    def handle_endtag(self, tag):
        if self._capture == "ld+json" and tag == "script":
            self.jsonld.append("".join(self._buf))
            self._capture = None
        elif self._capture == tag and tag in ("title", "h1"):
            target = self._title if tag == "title" else self._h1
            target.append(" ".join("".join(self._buf).split()))
            self._capture = None

    @property
    def title(self):
        return self._title[0] if self._title else ""

    @property
    def h1(self):
        return self._h1[0] if self._h1 else ""

    def meta_content(self, key):
        for attrs in self.meta:
            if attrs.get("name") == key or attrs.get("property") == key:
                return attrs.get("content")
        return None


def types(node):
    raw = node.get("@type", [])
    return raw if isinstance(raw, list) else [raw]


def node_of(nodes, wanted_type):
    return [n for n in nodes if wanted_type in types(n)]


class SeoTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {}
        for path in page_files():
            parser = PageParser()
            parser.feed(path.read_text(encoding="utf-8"))
            cls.pages[path.name] = parser
        cls.all_nodes = {}
        for name, page in cls.pages.items():
            nodes = []
            for raw in page.jsonld:
                doc = json.loads(raw)
                graph = doc.get("@graph", [doc])
                nodes.extend(graph)
            cls.all_nodes[name] = nodes

    # --- titles, descriptions, headings -----------------------------------

    def test_titles_are_present_unique_and_reasonably_sized(self):
        titles = {}
        for name, page in self.pages.items():
            self.assertTrue(page.title, f"{name}: no <title>")
            self.assertGreaterEqual(len(page.title), 15, f"{name}: title too short")
            self.assertLessEqual(len(page.title), 70, f"{name}: title too long")
            titles.setdefault(page.title, []).append(name)
        duplicates = {t: n for t, n in titles.items() if len(n) > 1}
        self.assertEqual(duplicates, {}, "titles must be unique")

    def test_descriptions_are_present_unique_and_reasonably_sized(self):
        descriptions = {}
        for name, page in self.pages.items():
            description = page.meta_content("description")
            self.assertTrue(description, f"{name}: no meta description")
            self.assertGreaterEqual(len(description), 70, f"{name}: description too short")
            self.assertLessEqual(len(description), 170, f"{name}: description too long")
            descriptions.setdefault(description, []).append(name)
            self.assertEqual(
                page.meta_content("og:description") is not None,
                True,
                f"{name}: no og:description",
            )
            self.assertTrue(page.meta_content("twitter:description"), f"{name}: no twitter:description")
        duplicates = {d: n for d, n in descriptions.items() if len(n) > 1}
        self.assertEqual(duplicates, {}, "descriptions must be unique")

    def test_every_page_has_exactly_one_nonempty_h1(self):
        for name, page in self.pages.items():
            self.assertEqual(len(page._h1), 1, f"{name}: expected exactly one <h1>")
            self.assertTrue(page.h1, f"{name}: empty <h1>")

    def test_lang_and_robots_meta(self):
        for name, page in self.pages.items():
            self.assertEqual(page.lang, "ru", f"{name}: <html lang> must be ru")
            robots = page.meta_content("robots") or ""
            self.assertIn("index", robots, f"{name}: robots meta must allow indexing")
            self.assertIn("follow", robots, f"{name}: robots meta must allow following")
            self.assertIn("max-image-preview:large", robots, f"{name}: large image previews")

    # --- canonical, social previews --------------------------------------

    def test_self_referencing_canonicals(self):
        seen = set()
        for name, page in self.pages.items():
            self.assertEqual(page.canonical, canonical_for(name), f"{name}: canonical mismatch")
            self.assertNotIn(page.canonical, seen)
            seen.add(page.canonical)

    def test_open_graph_and_twitter_cards(self):
        for name, page in self.pages.items():
            title = page.title
            description = page.meta_content("description")
            canonical = canonical_for(name)
            self.assertEqual(page.meta_content("og:type"), "website", f"{name}: og:type")
            self.assertEqual(page.meta_content("og:site_name"), "Harness 3D", f"{name}: og:site_name")
            self.assertEqual(page.meta_content("og:title"), title, f"{name}: og:title")
            self.assertEqual(page.meta_content("og:description"), description, f"{name}: og:description")
            self.assertEqual(page.meta_content("og:url"), canonical, f"{name}: og:url")
            self.assertEqual(page.meta_content("og:locale"), "ru_RU", f"{name}: og:locale")
            self.assertTrue(page.meta_content("og:image:alt"), f"{name}: og:image:alt")
            self.assertEqual(page.meta_content("twitter:card"), "summary_large_image")
            self.assertEqual(page.meta_content("twitter:title"), title, f"{name}: twitter:title")
            self.assertEqual(page.meta_content("twitter:image"), page.meta_content("og:image"))
            image = page.meta_content("og:image") or ""
            self.assertTrue(image.startswith(BASE), f"{name}: og:image must be absolute")
            local = ROOT / urlsplit(image).path.removeprefix(urlsplit(BASE).path)
            self.assertTrue(local.is_file(), f"{name}: og:image file is missing: {local}")
            for key in ("og:image:width", "og:image:height"):
                self.assertTrue(page.meta_content(key), f"{name}: missing {key}")

    # --- Schema.org JSON-LD ----------------------------------------------

    def test_jsonld_is_valid_and_describes_each_page(self):
        for name, nodes in self.all_nodes.items():
            self.assertTrue(nodes, f"{name}: no Schema.org JSON-LD")
            self.assertTrue(types_of_page(nodes, "WebPage") or types_of_page(nodes, "CollectionPage"),
                            f"{name}: page type missing")
            self.assertTrue(node_of(nodes, "WebSite"), f"{name}: WebSite node missing")
            self.assertTrue(node_of(nodes, "Organization"), f"{name}: Organization node missing")
            ids = [n.get("@id") for n in nodes if n.get("@id")]
            self.assertEqual(len(ids), len(set(ids)), f"{name}: duplicate @id in JSON-LD")

            expected = canonical_for(name)
            page_nodes = node_of(nodes, "WebPage") or node_of(nodes, "CollectionPage")
            for node in page_nodes:
                self.assertEqual(node.get("url"), expected, f"{name}: WebPage.url")
                self.assertEqual(node.get("name"), self.pages[name].title, f"{name}: WebPage.name")
                self.assertEqual(
                    node.get("description"),
                    self.pages[name].meta_content("description"),
                    f"{name}: WebPage.description",
                )
                self.assertTrue(node.get("inLanguage", "").startswith("ru"), f"{name}: inLanguage")
            website = node_of(nodes, "WebSite")[0]
            self.assertEqual(website.get("url"), BASE)
            self.assertEqual(website.get("@id"), WEBSITE_ID)

    def test_jsonld_breadcrumbs_and_webapplications(self):
        scene_pages = [n for n in self.pages if n != "index.html"]
        for name in scene_pages:
            nodes = self.all_nodes[name]
            crumbs = node_of(nodes, "BreadcrumbList")
            self.assertTrue(crumbs, f"{name}: BreadcrumbList missing")
            items = crumbs[0].get("itemListElement", [])
            self.assertGreaterEqual(len(items), 2, f"{name}: breadcrumb too short")
            self.assertEqual([i.get("position") for i in items], list(range(1, len(items) + 1)))
            self.assertEqual(items[0].get("item"), BASE, f"{name}: first crumb must lead home")
            self.assertEqual(items[-1].get("item"), canonical_for(name), f"{name}: last crumb must be self")
            if name in ARTICLE_PAGES:
                # The math-physics articles are learning resources, not apps.
                resources = node_of(nodes, "LearningResource")
                self.assertEqual(len(resources), 1, f"{name}: one LearningResource expected")
                resource = resources[0]
                self.assertEqual(resource.get("url"), canonical_for(name))
                self.assertIs(resource.get("isAccessibleForFree"), True, f"{name}: isAccessibleForFree")
                self.assertTrue(resource.get("description"), f"{name}: learning resource description")
                self.assertTrue(resource.get("about"), f"{name}: learning resource topic")
                continue
            webapps = node_of(nodes, "WebApplication")
            self.assertEqual(len(webapps), 1, f"{name}: one WebApplication expected")
            app = webapps[0]
            self.assertEqual(app.get("url"), canonical_for(name))
            self.assertTrue(app.get("applicationCategory"), f"{name}: applicationCategory")
            self.assertTrue(app.get("operatingSystem"), f"{name}: operatingSystem")
            self.assertIs(app.get("isAccessibleForFree"), True, f"{name}: isAccessibleForFree")
            self.assertTrue(app.get("description"), f"{name}: application description")

    def test_nuclear_rocket_math_physics_page_exists(self):
        self.assertIn("nuclear-rocket.html", self.pages, "math-physics page is missing")
        page = self.pages["nuclear-rocket.html"]
        self.assertIn("Ядерные ракетные двигатели", page.h1)
        self.assertGreaterEqual(page._h1 and page.title and len(page.anchors), 1)
        body = (ROOT / "nuclear-rocket.html").read_text(encoding="utf-8")
        for term in ("РД-0410", "кинетик", "сопло", "удельный импульс"):
            self.assertIn(term, body, f"nuclear-rocket.html: topic term missing: {term}")

    def test_articles_are_not_scene_webapps(self):
        for name in sorted(ARTICLE_PAGES):
            nodes = self.all_nodes.get(name, [])
            self.assertFalse(node_of(nodes, "WebApplication"), f"{name}: article must not be a WebApplication")
            self.assertTrue(node_of(nodes, "LearningResource"), f"{name}: article needs a LearningResource node")

    def test_atmosphere_physics_page_exists(self):
        self.assertIn("atmosphere-physics.html", self.pages, "atmosphere math-physics page is missing")
        page = self.pages["atmosphere-physics.html"]
        self.assertIn("атмосфер", page.h1.lower())
        body = (ROOT / "atmosphere-physics.html").read_text(encoding="utf-8")
        for term in ("гидростат", "адиабат", "геостроф", "вихр"):
            self.assertIn(term, body.lower(), f"atmosphere-physics.html: topic term missing: {term}")

    def test_astrophysics_page_exists(self):
        self.assertIn("astrophysics.html", self.pages, "astrophysics math-physics page is missing")
        page = self.pages["astrophysics.html"]
        self.assertIn("Астрофизика", page.h1)
        body = (ROOT / "astrophysics.html").read_text(encoding="utf-8")
        for term in ("Шварцшильд", "Лейн", "звезд", "галактик"):
            self.assertIn(term, body, f"astrophysics.html: topic term missing: {term}")

    def test_index_jsonld_lists_every_scene(self):
        nodes = self.all_nodes["index.html"]
        lists = node_of(nodes, "ItemList")
        self.assertEqual(len(lists), 1, "index must carry one ItemList")
        items = lists[0].get("itemListElement", [])
        urls = [i.get("url") for i in items]
        expected = {canonical_for(n) for n in self.pages if n != "index.html"}
        self.assertEqual(set(urls), expected, "ItemList must cover every scene page")
        self.assertEqual(len(urls), len(set(urls)), "ItemList URLs must be unique")
        self.assertEqual([i.get("position") for i in items], list(range(1, len(items) + 1)))

    # --- crawlability ----------------------------------------------------

    def test_every_page_reaches_home_and_internal_links_resolve(self):
        for name, page in self.pages.items():
            for href in page.anchors:
                if not href or href.startswith(("http://", "https://", "mailto:", "#")):
                    continue
                relative = urlsplit(href).path
                if relative:
                    self.assertTrue((ROOT / relative).exists(), f"{name}: broken link {href}")
            if name != "index.html":
                self.assertIn("index.html", page.anchors, f"{name}: no visible link back to the atlas")

    def test_index_links_every_scene(self):
        index = self.pages["index.html"]
        linked = {urlsplit(href).path for href in index.anchors}
        for name in self.pages:
            if name != "index.html":
                self.assertIn(name, linked, f"index.html does not link to {name}")

    def test_site_menu_leads_to_math_physics_and_carries_schema(self):
        text = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('<nav class="topnav"', text)
        self.assertIn('href="#math-physics"', text)
        details = re.search(r'<details[^>]*class="mobile-nav".*?</details>', text, re.S)
        self.assertIsNotNone(details, "mobile-nav details menu is missing")
        self.assertIn('href="#math-physics"', details.group(0))
        navs = node_of(self.all_nodes["index.html"], "SiteNavigationElement")
        self.assertTrue(navs, "index must describe its menu with SiteNavigationElement")
        urls = set()
        for nav in navs:
            url = nav.get("url")
            urls.update(url if isinstance(url, list) else [url])
        self.assertIn(BASE + "#math-physics", urls)
        for anchor in ("#system", "#planets", "#deep", "#magnetosphere"):
            self.assertIn(BASE + anchor, urls)

    def test_math_articles_are_nested_under_the_math_section(self):
        for name in sorted(ARTICLE_PAGES):
            crumbs = node_of(self.all_nodes[name], "BreadcrumbList")[0]
            items = crumbs.get("itemListElement", [])
            self.assertEqual(len(items), 3, f"{name}: expected a 3-level breadcrumb")
            self.assertEqual(items[0].get("item"), BASE, f"{name}: first crumb must be the home page")
            self.assertEqual(items[1].get("item"), BASE + "#math-physics", f"{name}: missing section crumb")
            self.assertEqual(items[2].get("item"), canonical_for(name), f"{name}: last crumb must be self")
            text = (ROOT / name).read_text(encoding="utf-8")
            self.assertIn('aria-label="Хлебные крошки"', text)
            self.assertIn('href="index.html#math-physics"', text)

    def test_fragment_links_resolve_and_ids_are_unique(self):
        for name in self.pages:
            text = (ROOT / name).read_text(encoding="utf-8")
            ids = re.findall(r'\bid="([^"]+)"', text)
            self.assertEqual(len(ids), len(set(ids)), f"{name}: duplicate element id")
            for fragment in re.findall(r'href="#([^"]*)"', text):
                if fragment:
                    self.assertIn(fragment, ids, f"{name}: broken in-page anchor #{fragment}")

    def test_robots_txt_points_to_sitemap(self):
        robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
        self.assertIn("User-agent: *", robots)
        self.assertIn("Allow: /", robots)
        self.assertIn(f"Sitemap: {BASE}sitemap.xml", robots)

    def test_sitemap_lists_every_canonical_url_once(self):
        tree = ET.parse(ROOT / "sitemap.xml")
        root = tree.getroot()
        self.assertEqual(root.tag, SITEMAP_NS + "urlset")
        entries = root.findall(SITEMAP_NS + "url")
        locs = [e.findtext(SITEMAP_NS + "loc") for e in entries]
        self.assertEqual(len(locs), len(set(locs)), "duplicate sitemap URLs")
        self.assertEqual(set(locs), {canonical_for(n) for n in self.pages})
        for entry in entries:
            self.assertTrue(entry.findtext(SITEMAP_NS + "lastmod"), "sitemap entry has no lastmod")

    def test_404_is_noindex_if_present(self):
        path = ROOT / "404.html"
        if path.exists():
            parser = PageParser()
            parser.feed(path.read_text(encoding="utf-8"))
            self.assertIn("noindex", parser.meta_content("robots") or "")


def types_of_page(nodes, wanted):
    return [n for n in nodes if wanted in types(n)]


if __name__ == "__main__":
    unittest.main(verbosity=2)
