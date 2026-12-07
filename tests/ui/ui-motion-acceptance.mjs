import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const results = [];
const failures = [];
const record = (name, passed, details = {}) => {
  const item = { name, result: passed ? 'passed' : 'failed', ...details };
  results.push(item);
  if (!passed) failures.push(item);
};

async function testStyledSelect(page, label) {
  const trigger = page.locator('.styled-select-trigger:visible').first();
  await trigger.waitFor({ state: 'visible', timeout: 15000 });
  await trigger.click();
  const menu = trigger.locator('xpath=following-sibling::*[contains(concat(" ",normalize-space(@class)," ")," styled-select-menu ")]');
  await page.waitForFunction(() => {
    const open = document.querySelector('.styled-select.is-open .styled-select-menu:not([hidden])');
    return Boolean(open);
  });
  const opening = await menu.evaluate(element => ({
    visible: !element.hidden && getComputedStyle(element).display !== 'none',
    animation: element.getAnimations().map(animation => animation.animationName || '').filter(Boolean)
  }));
  record(label + ': select opens with motion', opening.visible && opening.animation.includes('ui-dropdown-in'), opening);
  await page.evaluate(() => {
    window.__uiMotionExitSeen = false;
    document.addEventListener('animationstart', event => {
      if (event.animationName === 'ui-dropdown-out') window.__uiMotionExitSeen = true;
    });
  });
  await page.locator('body').click({ position: { x: 8, y: 8 } });
  await page.waitForFunction(() => [...document.querySelectorAll('.styled-select-menu')].every(menu => menu.hidden), null, { timeout: 3000 });
  const closing = await page.evaluate(() => window.__uiMotionExitSeen === true);
  record(label + ': select closes after exit motion', closing);
}

async function runDesktop() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => failures.push({ name: 'desktop page error', result: 'failed', error: error.message }));
  await page.goto('http://127.0.0.1:4173/#settings', { waitUntil: 'domcontentloaded' });
  await testStyledSelect(page, 'desktop');
  const dialogState = await page.evaluate(() => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<p>Motion check</p>';
    document.body.append(dialog);
    dialog.showModal();
    const opening = dialog.getAnimations().some(animation => animation.animationName === 'ui-dialog-in' || animation.transitionProperty === 'opacity');
    dialog.close();
    const closing = dialog.getAnimations().length > 0;
    dialog.remove();
    return { opening, closing };
  });
  record('desktop: native dialog transition support', dialogState.opening && dialogState.closing, dialogState);
  await page.close();
}

async function runMobile() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.on('pageerror', error => failures.push({ name: 'mobile page error', result: 'failed', error: error.message }));
  await page.goto('http://127.0.0.1:4173/#songs', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.mobile-nav-more', { timeout: 15000 });
  await testStyledSelect(page, 'mobile');
  const filterButton = page.locator('.mobile-filter-toggle');
  await filterButton.click();
  await page.waitForFunction(() => document.querySelector('.songs-toolbar')?.classList.contains('mobile-filters-open'), null, { timeout: 3000 });
  await page.waitForTimeout(80);
  const filterOpen = await page.locator('.songs-toolbar > label:not(.songs-search)').first().evaluate(element => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return { visible: style.visibility === 'visible' && rect.height > 0, opacity: Number(style.opacity), height: rect.height, display: style.display, expanded: document.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded') };
  });
  record('mobile: filters expand', filterOpen.visible && filterOpen.opacity > 0 && filterOpen.display !== 'none', filterOpen);
  await filterButton.click();
  await page.waitForFunction(() => !document.querySelector('.songs-toolbar')?.classList.contains('mobile-filters-open'), null, { timeout: 3000 });
  await page.waitForTimeout(300);
  const filterClose = await page.locator('.songs-toolbar > label:not(.songs-search)').first().evaluate(element => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return { opacity: Number(style.opacity), maxHeight: style.maxHeight, visibility: style.visibility, height: rect.height, display: style.display, expanded: document.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded') };
  });
  record('mobile: filters collapse', filterClose.opacity < 0.05 && filterClose.maxHeight === '0px' && filterClose.height === 0, filterClose);

  await page.locator('.mobile-nav-more').click();
  await page.waitForFunction(() => {
    const overlay = document.querySelector('.mobile-more-overlay');
    return overlay && !overlay.hidden;
  });
  const sheetOpen = await page.locator('.mobile-more-sheet').evaluate(element => ({
    visible: element.getBoundingClientRect().height > 0,
    animation: element.getAnimations().map(animation => animation.animationName || '').filter(Boolean)
  }));
  record('mobile: more sheet opens with motion', sheetOpen.visible && sheetOpen.animation.includes('ui-sheet-in'), sheetOpen);
  await page.locator('.mobile-sheet-close').click();
  const sheetExit = await page.waitForFunction(() => {
    const overlay = document.querySelector('.mobile-more-overlay.is-closing');
    return Boolean(overlay && overlay.getAnimations().some(animation => animation.animationName === 'ui-backdrop-out'));
  }, null, { timeout: 2000 }).then(() => true).catch(() => false);
  await page.waitForFunction(() => document.querySelector('.mobile-more-overlay')?.hidden === true, null, { timeout: 3000 });
  record('mobile: more sheet exits before hiding', sheetExit);

  await page.close();
}


async function runCommunityDisclosure() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('https://pjsekai-player-api.a0983439343.workers.dev/api/community/**', async route => {
    const url = route.request().url();
    const body = url.includes('/comments')
      ? { comments: [] }
      : { posts: [{ id: 'motion-check', nickname: 'CI 測試', category: 'general', content: '留言展開動畫測試', created_at: new Date().toISOString(), like_count: 0, comment_count: 0 }], nextCursor: null };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('http://127.0.0.1:4173/#community', { waitUntil: 'domcontentloaded' });
  // Community is intentionally hidden in the shipped UI; reveal only in this isolated test.
  await page.evaluate(() => document.getElementById('community-hidden-until-needed')?.remove());
  const commentsButton = page.locator('.community-post .community-action').filter({ hasText: '留言' }).first();
  await commentsButton.waitFor({ state: 'visible', timeout: 15000 });
  await commentsButton.click();
  const panel = page.locator('.community-comments').first();
  await page.waitForFunction(() => {
    const panel = document.querySelector('.community-comments');
    return panel && !panel.hidden;
  });
  const opening = await panel.evaluate(element => element.getAnimations().map(animation => animation.animationName || '').filter(Boolean));
  record('desktop: community comments expand', opening.includes('ui-expand-in'), { animation: opening });
  await commentsButton.click();
  const exit = await page.waitForFunction(() => {
    const panel = document.querySelector('.community-comments.is-closing');
    return panel?.getAnimations().some(animation => animation.animationName === 'ui-expand-out') || false;
  }, null, { timeout: 2000 }).then(() => true).catch(() => false);
  await page.waitForFunction(() => document.querySelector('.community-comments')?.hidden === true, null, { timeout: 3000 });
  record('desktop: community comments collapse', exit);
  await page.close();
}

try {
  await runDesktop();
  await runCommunityDisclosure();
  await runMobile();
  console.log(JSON.stringify({ results, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}
