import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const output = new URL("../out/", import.meta.url);
const pages = [
  { route: "/", tag: "hi", title: "जिनालय", heading: "लॉगिन करें" },
  { route: "/en/", tag: "en", title: "Jinalya", heading: "Sign in" },
  { route: "/hinglish/", tag: "hi-Latn", title: "Jinalya", heading: "Sign in karein" },
];

function readPage(route) {
  return readFile(new URL(`${route.slice(1)}index.html`, output), "utf8");
}

for (const { route, tag, title, heading } of pages) {
  test(`${route} exports a translated sign-in screen and labeled preferences`, async () => {
    const html = await readPage(route);
    assert.ok(html.includes(`<html lang="${tag}"`));
    assert.ok(html.includes(`<title>${title}</title>`));
    assert.match(html, new RegExp(`<h1[^>]*id="sign-in-heading"[^>]*>${heading}</h1>`));
    assert.match(html, /data-brand-symbol="yuva-kamal"/);
    assert.match(html, /href="\/brand\/icon-64\.png"/);
    assert.match(html, /src="\/brand\/emblem\.webp"/);
    assert.match(html, /<a [^>]*href="#main-content"/);
    assert.match(html, /<main [^>]*id="main-content"/);
    assert.match(html, /<div class="loading" aria-busy="true"><span class="sr-only" role="status">/);
    assert.doesNotMatch(html, /\/health|\/ready|connection-heading/, "tools for developers are not shown to people");
    assert.match(html, /<section [^>]*id="sign-in"[^>]*aria-labelledby="sign-in-heading"/);
    assert.match(html, /class="entry-layout auth-entry"/);
    assert.match(html, /data-auth-screen="login"/);
    assert.doesNotMatch(html, /id="highlights-heading"/);
    const settings = html.match(/<details class="preferences"[^>]*>[\s\S]*?<\/details>/)?.[0];
    assert.ok(settings);
    assert.match(settings, /<summary>/);
    const theme = settings.match(/<fieldset class="theme-picker"[^>]*>[\s\S]*?<\/fieldset>/)?.[0];
    assert.ok(theme);
    assert.match(theme, /<legend class="preference-label">[^<]+<\/legend>/);
    assert.deepEqual([...theme.matchAll(/<input (?=[^>]*type="radio")(?=[^>]*name="theme-preference")[^>]*value="([^"]+)"/g)]
      .map(([, value]) => value), ["system", "light", "dark"]);

    const nav = settings.match(/<nav aria-labelledby="language-heading">.*?<\/nav>/s)?.[0];
    assert.ok(nav?.includes('id="language-heading"'));
    for (const language of pages) {
      const link = [...nav.matchAll(/<a ([^>]+)>/g)].find(
        ([, attrs]) => attrs.includes(`href="${language.route}"`),
      )?.[1];
      assert.ok(link?.includes(`lang="${language.tag}"`));
      assert.equal(link.includes('aria-current="page"'), language.route === route);
    }
  });
}

test("the exported page loads narrow and wide layouts", async () => {
  const html = await readPage("/");
  assert.match(html, /name="viewport" content="width=device-width/);
  const stylesheets = [...html.matchAll(/href="(\/_next\/static\/[^"]+\.css)"/g)];
  assert.ok(stylesheets.length > 0);
  const css = (await Promise.all(
    stylesheets.map(([, href]) => readFile(new URL(href.slice(1), output), "utf8")),
  )).join("\n");
  assert.match(css, /\.welcome\s*\{[^}]*display:\s*none/);
  assert.match(css, /body:has\(\.auth-entry\)\s+\.site-footer\s*\{\s*display:\s*none/);
  assert.match(css, /\.page-stack:has\(\.auth-entry\)\s*\{[^}]*grid-template-rows:\s*1fr/);
  assert.match(css, /\.sign-in\s*\{[^}]*justify-content:\s*safe center/);
  assert.match(css, /\.sign-in\s*>\s*\*\s*\{[^}]*max-inline-size:\s*30rem/);
  const splitLayout = css.match(/@media\s*([^{}]+)\{\s*body:has\(\.auth-entry\)\s+\.header-inner\s*\{/);
  assert.ok(splitLayout);
  assert.match(splitLayout[1], /\(\s*(?:min-width\s*:\s*|width\s*>=\s*)52rem\s*\)/);
  assert.match(splitLayout[1], /\(\s*(?:min-height\s*:\s*|height\s*>=\s*)36rem\s*\)/);
  assert.match(css, /\.entry-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.08fr\)\s*minmax\(0,\s*1fr\)/);
  const authMainRules = [...css.matchAll(/main:has\(\.auth-entry\)\s*\{([^}]+)\}/g)];
  assert.ok(authMainRules.some(([, rule]) => /width:\s*100%/.test(rule) && /padding:\s*0(?:;|$)/.test(rule)));
  assert.match(css, /\.auth-entry\s+\.sign-in\s*\{[^}]*border-radius:\s*0/);
  assert.match(css, /\.phone-number-row\s*\{[^}]*grid-template-columns:\s*auto\s+minmax\(0,\s*1fr\)/, "the dialling code takes the width it needs");
  assert.doesNotMatch(css, /(?:main:has\(\.auth-entry\)|\.auth-entry|\.sign-in)\s*\{[^}]*overflow(?:-y)?:\s*(?:hidden|clip)/);
  assert.match(css, /\.preferences-panel\s*\{[^}]*width:\s*min\(22rem,\s*100vw\s*-\s*2rem\)|\.preferences-panel\s*\{[^}]*width:\s*min\(22rem,\s*calc\(100vw\s*-\s*2rem\)\)/);
  assert.match(css, /\.staff-tool-switch\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
});

test("the exported theme is applied in the head for every language", async () => {
  for (const { route } of pages) {
    const html = await readPage(route);
    const script = html.match(/<head>.*?<script id="shivir-theme-init">([\s\S]*?)<\/script>.*?<\/head>/s)?.[1];
    assert.ok(script, `Missing theme initializer in ${route}`);

    for (const { stored, systemDark, expected } of [
      { stored: null, systemDark: true, expected: ["system", "dark"] },
      { stored: "light", systemDark: true, expected: ["light", "light"] },
      { stored: "dark", systemDark: false, expected: ["dark", "dark"] },
      { stored: "invalid", systemDark: false, expected: ["system", "light"] },
      { stored: "blocked", systemDark: true, expected: ["system", "dark"] },
    ]) {
      const dataset = {};
      runInNewContext(script, {
        document: { documentElement: { dataset } },
        window: { matchMedia: () => ({ matches: systemDark }) },
        localStorage: { getItem() {
          if (stored === "blocked") throw new Error("Storage blocked");
          return stored;
        } },
      });
      assert.deepEqual([dataset.themePreference, dataset.theme], expected);
    }
  }
});
