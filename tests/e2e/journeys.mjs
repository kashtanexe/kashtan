// The client's and the vendor's whole journey, on a phone, in English and in French.
// Needs a build first: npm run build && npm run e2e
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const TEXT = {
  en: {
    restart: "Start again another way",
    build: "Build my criteria",
    save: "Save my criteria",
    saved: "Your criteria are saved",
    must: "Must have",
    spec: "The solution must support single sign-on with SAML.\nThe provider must be ISO 27001 certified.\nData should ideally be hosted in the European Union.\nThe yearly price must not exceed €80,000.",
    send: "Send it",
    open: "Open the vendor's questions",
    yes: "Yes",
    submit: "Send my answers",
    accept: "Accept and send my calendar",
    accepted: "Accepted.",
    connect: "Connect the example mailbox",
    finds: "forgotten vendor emails",
    ask: "Send my questions",
    asked: "Questions sent to",
    invite: "Send the invitation",
    invited: "Invitation sent to new.person@example.org",
    toFree: "Switch to Free",
    isFree: "You are on the free plan.",
    needsPro: "This is part of Pro.",
    start: "Start",
    missing: "This page does not exist",
  },
  fr: {
    restart: "Recommencer autrement",
    build: "Créer mes critères",
    save: "Enregistrer mes critères",
    saved: "Vos critères sont enregistrés",
    must: "Indispensable",
    spec: "La solution doit prendre en charge l'authentification unique SAML.\nLe prestataire doit être certifié ISO 27001.\nLes données devraient idéalement être hébergées dans l'Union européenne.\nLe prix annuel ne doit pas dépasser 80 000 €.",
    send: "Envoyer",
    open: "Ouvrir les questions du fournisseur",
    yes: "Oui",
    submit: "Envoyer mes réponses",
    accept: "Accepter et envoyer mon agenda",
    accepted: "Acceptée.",
    connect: "Connecter la messagerie d'exemple",
    finds: "emails de fournisseurs oubliés",
    ask: "Envoyer mes questions",
    asked: "Questions envoyées à",
    invite: "Envoyer l'invitation",
    invited: "Invitation envoyée à new.person@example.org",
    toFree: "Passer à Gratuit",
    isFree: "Vous êtes sur l'offre gratuite.",
    needsPro: "Cette fonction fait partie de Pro.",
    start: "Commencer",
    missing: "Cette page n'existe pas",
  },
};

async function startServer(locale, port) {
  const store = path.join(os.tmpdir(), `filtr-e2e-${locale}-${process.pid}.json`);
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: { ...process.env, DEMO_MODE: "true", DEMO_LOCALE: locale, DEMO_STORE_PATH: store, NEXT_PUBLIC_APP_URL: `http://localhost:${port}` },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 60; i++) {
    if (await fetch(`http://localhost:${port}/api/health`).then((r) => r.ok).catch(() => false)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return () => {
    server.kill();
    fs.rmSync(store, { force: true });
  };
}

async function journey(browser, locale, port) {
  const t = TEXT[locale];
  const base = `http://localhost:${port}`;
  const context = await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 }, hasTouch: true, locale: locale === "fr" ? "fr-FR" : "en-US" });
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const see = (text) => page.getByText(text).first().waitFor();
  const step = async (name, run) => {
    try {
      await run();
      console.log(`ok   ${locale}  ${name}`);
    } catch (err) {
      const shot = path.join(os.tmpdir(), `filtr-e2e-${locale}.png`);
      await page.screenshot({ path: shot, fullPage: true });
      throw new Error(`${locale}: ${name} (${page.url()}, ${shot})\n${err}`);
    }
  };

  await step("a requirements document becomes criteria", async () => {
    await page.goto("/app/settings/criteria");
    await button(t.restart).click();
    await page.locator('input[type="file"]').setInputFiles({ name: "requirements.txt", mimeType: "text/plain", buffer: Buffer.from(t.spec) });
    await button(t.build).first().click();
    await button(t.save).waitFor();
    assert.equal(await page.getByRole("radiogroup").count(), 4);
    // The wish becomes a must have with one tap, at a place a thumb can really reach.
    await page.getByRole("radiogroup").filter({ hasText: t.must }).nth(1).getByText(t.must, { exact: true }).click();
    await button(t.save).click();
    await see(t.saved);
  });

  let form;
  await step("a forwarded email reaches the vendor", async () => {
    await page.goto("/app/simulate");
    await button(t.send).click();
    const link = page.getByRole("link", { name: t.open });
    form = await link.getAttribute("href");
    assert.match(form, /\/pitch\/.+t=/);
  });

  await step("the vendor sees the missing answers, then sends the form", async () => {
    await page.goto(form);
    await page.fill('[name="oneLiner"]', "Single sign-on with SAML for payment companies, hosted in the European Union.");
    await page.fill('[name="priceEur"]', "42 000 €");
    await page.fill('[name="proofText"]', "Rolled out for 4,800 people at a European bank in 7 weeks.");
    for (const text of await page.locator('textarea[name^="text-"]').all()) await text.fill("We help payment companies with SAML single sign-on and ISO 27001.");
    await button(t.submit).click();
    await page.locator('[aria-invalid="true"]').first().waitFor({ state: "attached" });
    assert.equal(await page.inputValue('[name="priceEur"]'), "42 000 €", "typed answers must survive an error");
    for (const group of await page.getByRole("radiogroup").all()) await group.getByText(t.yes, { exact: true }).click();
    if ((await page.locator('input[name^="choice-"]').count()) > 0) for (const yes of await page.locator('input[name^="choice-"][value="yes"]').all()) await yes.check({ force: true });
    await button(t.submit).click();
    await page.waitForURL(/\/status\?/);
  });

  await step("the client accepts in one tap", async () => {
    const id = /\/pitch\/([^/?]+)/.exec(form)[1];
    await page.goto(`/app/pitches/${id}`);
    await button(t.accept).click();
    await see(t.accepted);
    await page.goto(form);
    assert.equal(await button(t.submit).count(), 0, "the form is closed after the decision");
  });

  await step("the mailbox finds forgotten vendors and asks only on request", async () => {
    await page.goto("/app/settings/mailbox");
    await button(t.connect).click();
    await page.waitForURL(/connected=1/);
    await page.getByRole("link", { name: t.finds }).click();
    await page.waitForURL(/\/app\/finds/);
    assert.equal(await button(t.ask).count(), 3);
    await button(t.ask).first().click();
    await see(t.asked);
    assert.equal(await button(t.ask).count(), 2);
  });

  await step("a colleague is invited, and Free removes the Pro parts", async () => {
    await page.goto("/app/team");
    await page.fill('[name="email"]', "new.person@example.org");
    await button(t.invite).click();
    await see(t.invited);
    await page.goto("/app/settings/billing");
    await button(t.toFree).click();
    await see(t.isFree);
    await page.goto("/app/team");
    await see(t.needsPro);
    assert.equal(await button(t.invite).count(), 0);
  });

  await step("the data can be downloaded, without secrets", async () => {
    const res = await page.request.get("/api/account/export");
    const data = await res.json();
    assert.ok(data.offers.length > 5);
    assert.ok(!(await res.text()).includes("aliasSecret"));
  });

  await step("a vendor starts from the public link", async () => {
    await page.goto("/in/claire-dubois");
    await page.fill('[name="name"]', "Ana Test");
    await page.fill('[name="company"]', "Test Company");
    await page.fill('[name="email"]', "ana@test-company.example");
    await button(t.start).click();
    await page.waitForURL(/\/pitch\/.+t=/);
  });

  await step("an unknown page says so in the visitor's language", async () => {
    const res = await page.goto("/in/nobody-here");
    assert.equal(res.status(), 404);
    await see(t.missing);
  });

  await step("no error in the browser", async () => assert.deepEqual(problems.filter((p) => !/404/.test(p)), []));
  await context.close();
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const runs = await Promise.allSettled(
  Object.keys(TEXT).map(async (locale, i) => {
    const port = 3200 + i;
    const stop = await startServer(locale, port);
    try {
      await journey(browser, locale, port);
    } finally {
      stop();
    }
  }),
);
await browser.close();
const failed = runs.filter((r) => r.status === "rejected");
for (const f of failed) console.error(`FAIL ${f.reason.message}`);
process.exit(failed.length > 0 ? 1 : 0);
