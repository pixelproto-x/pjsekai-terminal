import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const results = [];
const failures = [];
const record = (name, passed, details = {}) => {
  const item = { name, result: passed ? 'passed' : 'failed', ...details };
  results.push(item);
  if (!passed) failures.push(item);
};

async function beginVisualMotionCapture(page, selector) {
  await page.evaluate(selector => {
    window.__uiMotionCapture = { samples: [], done: false };
    let started = false;
    let startedAt = 0;
    let element = null;
    const capture = node => {
      if (started || !(node instanceof Element)) return;
      started = true;
      element = node;
      startedAt = performance.now();
      const frame = () => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        window.__uiMotionCapture.samples.push({
          opacity: Number(style.opacity),
          transform: style.transform,
          clipPath: style.clipPath,
          height: Math.round(rect.height * 100) / 100,
          animationCount: element.getAnimations().length
        });
        if (performance.now() - startedAt < 360) requestAnimationFrame(frame);
        else {
          document.removeEventListener('animationstart', onMotion, true);
          document.removeEventListener('transitionrun', onMotion, true);
          window.__uiMotionCapture.done = true;
        }
      };
      requestAnimationFrame(frame);
    };
    const onMotion = event => {
      if (event.target instanceof Element && event.target.matches(selector)) capture(event.target);
    };
    document.addEventListener('animationstart', onMotion, true);
    document.addEventListener('transitionrun', onMotion, true);
    const poll = () => {
      if (started) return;
      const candidate = document.querySelector(selector);
      if (candidate && candidate.getBoundingClientRect().height > 0) capture(candidate);
      else if (performance.now() - startedAt > 1300) {
        document.removeEventListener('animationstart', onMotion, true);
        document.removeEventListener('transitionrun', onMotion, true);
        window.__uiMotionCapture.done = true;
      } else requestAnimationFrame(poll);
    };
    startedAt = performance.now();
    requestAnimationFrame(poll);
  }, selector);
}

async function sampleMotionDuringChange(element, label) {
  const samples = [];
  for (let index = 0; index < 6; index += 1) {
    samples.push(await element.evaluate(node => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return { opacity: Number(style.opacity), transform: style.transform, clipPath: style.clipPath, height: Math.round(rect.height * 100) / 100 };
    }));
    await element.page().waitForTimeout(25);
  }
  const distinct = new Set(samples.map(sample => [sample.opacity.toFixed(3), sample.transform, sample.clipPath, sample.height].join('|'))).size;
  return { label, samples, distinct, visiblyChanging: distinct >= 2, intermediateOpacity: samples.some(sample => sample.opacity > 0.02 && sample.opacity < 0.98) };
}
async function finishVisualMotionCapture(page, label) {
  await page.waitForFunction(() => window.__uiMotionCapture?.done === true, null, { timeout: 1500 });
  return page.evaluate(label => {
    const samples = window.__uiMotionCapture.samples;
    const distinct = new Set(samples.map(sample => [sample.opacity.toFixed(3), sample.transform, sample.clipPath, sample.height].join('|'))).size;
    return { label, samples, distinct, visiblyChanging: distinct >= 2 };
  }, label);
}

async function testStyledSelect(page, label) {
  const trigger = page.locator('.styled-select-trigger:visible').first();
  await trigger.waitFor({ state: 'visible', timeout: 15000 });
  await beginVisualMotionCapture(page, '.styled-select-menu:not([hidden])');
  await trigger.evaluate(element => element.click());
  const menu = trigger.locator('xpath=following-sibling::*[contains(concat(" ",normalize-space(@class)," ")," styled-select-menu ")]');
  await page.waitForFunction(() => {
    const open = document.querySelector('.styled-select.is-open .styled-select-menu:not([hidden])');
    return Boolean(open);
  });
  const opening = await menu.evaluate(element => ({
    visible: !element.hidden && getComputedStyle(element).display !== 'none',
    animation: element.getAnimations().map(animation => animation.animationName || '').filter(Boolean)
  }));
  const openingFrames = await finishVisualMotionCapture(page, label + ': dropdown entrance');
  record(label + ': select opens with visible motion', opening.visible && openingFrames.visiblyChanging, { ...opening, visualFrames: openingFrames });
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
  const filterPanel = page.locator('.mobile-filter-disclosure .shutters-content');
  const filterElement = page.locator('.mobile-filter-fields > label').first();
  await page.evaluate(() => {
    const toolbar = document.querySelector('.songs-toolbar');
    window.__filterDisclosureEvents = { open: 0, close: 0 };
    toolbar.addEventListener('shutters:open', () => window.__filterDisclosureEvents.open++);
    toolbar.addEventListener('shutters:close', () => window.__filterDisclosureEvents.close++);
  });
  await beginVisualMotionCapture(page, '.mobile-filter-disclosure .shutters-content');
  await filterButton.evaluate(element => element.click());
  await page.waitForFunction(() => document.querySelector('.mobile-filter-disclosure')?.classList.contains('opened'), null, { timeout: 3000 });
  const filterFrames = await finishVisualMotionCapture(page, 'mobile Shutters filter expansion');
  await page.waitForTimeout(300);
  const filterOpen = await page.evaluate(() => {
    const item = document.querySelector('.mobile-filter-disclosure');
    const panel = item?.querySelector('.shutters-content');
    const label = item?.querySelector('.mobile-filter-fields > label');
    return {
      opened: item?.classList.contains('opened'),
      expanded: item?.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded'),
      height: panel?.getBoundingClientRect().height || 0,
      labelVisible: Boolean(label && label.getBoundingClientRect().height > 0),
      transition: panel ? getComputedStyle(panel).transitionProperty : ''
    };
  });
  const eventCounts = await page.evaluate(() => window.__filterDisclosureEvents);
  record('mobile: song filters open with Shutters CSS Grid motion',
    filterOpen.opened && filterOpen.expanded === 'true' && filterOpen.height > 0 &&
    filterOpen.labelVisible && filterOpen.transition.includes('grid-template-rows') &&
    filterFrames.visiblyChanging && eventCounts.open === 1,
    { filterOpen, eventCounts, visualFrames: filterFrames });

  await beginVisualMotionCapture(page, '.mobile-filter-disclosure .shutters-content');
  await filterButton.evaluate(element => element.click());
  const closeFrames = await finishVisualMotionCapture(page, 'mobile Shutters filter collapse');
  await page.waitForTimeout(300);
  const filterClose = await filterPanel.evaluate(element => ({
    height: element.getBoundingClientRect().height,
    expanded: document.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded')
  }));
  record('mobile: song filters collapse to zero height', filterClose.height === 0 && filterClose.expanded === 'false' && closeFrames.visiblyChanging, { filterClose, visualFrames: closeFrames });

  await filterButton.evaluate(element => element.click());
  await filterButton.evaluate(element => element.click());
  await filterButton.evaluate(element => element.click());
  await page.waitForTimeout(340);
  const rapidReopen = await page.evaluate(() => {
    const item = document.querySelector('.mobile-filter-disclosure');
    const panel = item?.querySelector('.shutters-content');
    return {
      opened: item?.classList.contains('opened'),
      expanded: item?.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded'),
      height: panel?.getBoundingClientRect().height || 0
    };
  });
  record('mobile: Shutters handles rapid open-close-open without flashing', rapidReopen.opened && rapidReopen.expanded === 'true' && rapidReopen.height > 0, rapidReopen);
  await filterButton.evaluate(element => element.click());
  await page.waitForTimeout(300);

  await page.evaluate(() => window.scrollTo(0, 420));
  await page.waitForTimeout(80);
  await beginVisualMotionCapture(page, '.mobile-more-sheet');
  await page.locator('.mobile-nav-more').evaluate(element => element.click());
  await page.waitForFunction(() => {
    const overlay = document.querySelector('.mobile-more-overlay');
    return overlay && !overlay.hidden;
  });
  const sheetOpen = await page.locator('.mobile-more-sheet').evaluate(element => ({
    visible: element.getBoundingClientRect().height > 0,
    animation: element.getAnimations().map(animation => animation.animationName || '').filter(Boolean)
  }));
  const sheetFrames = await finishVisualMotionCapture(page, 'mobile more sheet entrance');
  record('mobile: more sheet opens with visible motion', sheetOpen.visible && sheetOpen.animation.includes('ui-sheet-in') && sheetFrames.visiblyChanging, { ...sheetOpen, visualFrames: sheetFrames });
  const scrollLock = await page.evaluate(() => {
    const bodyTop = document.body.style.top;
    const touchMove = new Event('touchmove', { bubbles: true, cancelable: true });
    document.dispatchEvent(touchMove);
    const backgroundWheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 });
    document.body.dispatchEvent(backgroundWheel);
    const sheet = document.querySelector('.mobile-more-sheet');
    sheet.style.maxHeight = '110px';
    const sheetWheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 });
    sheet.dispatchEvent(sheetWheel);
    const sheetCanScroll = sheet.scrollHeight > sheet.clientHeight;
    return {
      rootLocked: document.documentElement.classList.contains('mobile-sheet-locked'),
      bodyLocked: document.body.classList.contains('mobile-sheet-open'),
      bodyPosition: getComputedStyle(document.body).position,
      bodyTop,
      touchMovePrevented: touchMove.defaultPrevented,
      backgroundWheelPrevented: backgroundWheel.defaultPrevented,
      sheetCanScroll,
      sheetWheelAllowed: !sheetWheel.defaultPrevented
    };
  });
  record('mobile: more sheet locks background and preserves inner scrolling',
    scrollLock.rootLocked && scrollLock.bodyLocked && scrollLock.bodyPosition === 'fixed' &&
    scrollLock.bodyTop.startsWith('-') && scrollLock.touchMovePrevented &&
    scrollLock.backgroundWheelPrevented && scrollLock.sheetCanScroll && scrollLock.sheetWheelAllowed,
    scrollLock);
  await page.locator('.mobile-sheet-close').click();
  const sheetExit = await page.waitForFunction(() => {
    const overlay = document.querySelector('.mobile-more-overlay.is-closing');
    return Boolean(overlay && overlay.getAnimations().some(animation => animation.animationName === 'ui-backdrop-out'));
  }, null, { timeout: 2000 }).then(() => true).catch(() => false);
  await page.waitForFunction(() => document.querySelector('.mobile-more-overlay')?.hidden === true, null, { timeout: 3000 });
  record('mobile: more sheet exits before hiding', sheetExit);

  const chartButton = page.locator('#songList [data-action="chart"]').first();
  await chartButton.waitFor({ state: 'visible', timeout: 30000 });
  await beginVisualMotionCapture(page, '.song-chart-modal.is-opening .song-chart-dialog');
  await chartButton.evaluate(element => element.click());
  await page.waitForFunction(() => {
    const modal = document.querySelector('.song-chart-modal');
    return modal && !modal.hidden;
  }, null, { timeout: 5000 });
  const chartModal = page.locator('.song-chart-modal');
  const chartOpeningFrames = await finishVisualMotionCapture(page, 'song chart modal entrance');
  record('mobile: chart modal opens with visible motion', await chartModal.isVisible() && chartOpeningFrames.visiblyChanging, { visualFrames: chartOpeningFrames });

  await beginVisualMotionCapture(page, '.song-chart-modal.is-closing');
  await page.locator('.song-chart-close').click();
  const chartClosingFrames = await finishVisualMotionCapture(page, 'song chart modal exit');
  await page.waitForFunction(() => document.querySelector('.song-chart-modal')?.hidden === true, null, { timeout: 3000 });
  record('mobile: chart modal exits before hiding', chartClosingFrames.visiblyChanging);

  await page.close();
}


async function runAccordionDisclosure(viewport, label) {
  const page = await browser.newPage({ viewport });
  await page.goto('http://127.0.0.1:4173/#home', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const { ShuttersAccordion } = await import('/vendor/shutters-accordion.js');
    const root = document.createElement('div');
    root.className = 'shutters-accordion';
    root.innerHTML = '<div class="shutters-item"><div class="shutters-header">測試展開</div><div class="shutters-content"><div class="shutters-body"><div style="height:180px">測試內容</div></div></div></div>';
    document.body.append(root);
    const accordion = new ShuttersAccordion({ container: root, animationDuration: 240 });
    window.__shuttersFixture = { root, item: root.querySelector('.shutters-item'), header: root.querySelector('.shutters-header'), content: root.querySelector('.shutters-content'), accordion };
  });
  const content = page.locator('.shutters-content').last();
  const header = page.locator('.shutters-header').last();
  await beginVisualMotionCapture(page, '.shutters-content:last-of-type');
  await header.evaluate(element => element.click());
  await page.waitForFunction(() => document.querySelectorAll('.shutters-item.opened').length > 0);
  const openingFrames = await finishVisualMotionCapture(page, label + ': Shutters CSS Grid entrance');
  const opening = await page.evaluate(() => {
    const fixture = window.__shuttersFixture;
    return {
      opened: fixture.item.classList.contains('opened'),
      expanded: fixture.header.getAttribute('aria-expanded'),
      height: fixture.content.getBoundingClientRect().height,
      fullHeight: fixture.content.scrollHeight,
      transition: getComputedStyle(fixture.content).transitionProperty
    };
  });
  await page.waitForTimeout(280);
  const settledOpen = await content.evaluate(element => ({ height: element.getBoundingClientRect().height, fullHeight: element.scrollHeight }));
  record(label + ': Shutters opens through CSS Grid transition',
    opening.opened && opening.expanded === 'true' && opening.transition.includes('grid-template-rows') &&
    openingFrames.visiblyChanging && Math.abs(settledOpen.height - settledOpen.fullHeight) < 2,
    { opening, settledOpen, visualFrames: openingFrames });

  await beginVisualMotionCapture(page, '.shutters-content:last-of-type');
  await header.evaluate(element => element.click());
  const closingFrames = await finishVisualMotionCapture(page, label + ': Shutters CSS Grid exit');
  await page.waitForTimeout(40);
  const closed = await page.evaluate(() => ({
    opened: window.__shuttersFixture.item.classList.contains('opened'),
    expanded: window.__shuttersFixture.header.getAttribute('aria-expanded'),
    height: window.__shuttersFixture.content.getBoundingClientRect().height
  }));
  record(label + ': Shutters closes without JS height animation',
    !closed.opened && closed.expanded === 'false' && closingFrames.visiblyChanging,
    { closed, visualFrames: closingFrames });

  await header.evaluate(element => element.click());
  await header.evaluate(element => element.click());
  await header.evaluate(element => element.click());
  await page.waitForTimeout(300);
  const rapid = await page.evaluate(() => ({
    opened: window.__shuttersFixture.item.classList.contains('opened'),
    expanded: window.__shuttersFixture.header.getAttribute('aria-expanded'),
    height: window.__shuttersFixture.content.getBoundingClientRect().height
  }));
  record(label + ': Shutters reverses rapid toggles from the current frame',
    rapid.opened && rapid.expanded === 'true' && rapid.height > 0, rapid);
  await page.close();
}

async function runCommunityDisclosure() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('http://127.0.0.1:4173/#home', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const { ShuttersAccordion } = await import('/vendor/shutters-accordion.js');
    const fixture = document.createElement('div');
    fixture.className = 'shutters-accordion community-disclosure';
    fixture.innerHTML = '<div class="shutters-item"><div class="community-action shutters-header">留言 · 0</div><div class="shutters-content"><div class="shutters-body"><section class="community-comments"><p>動畫測試留言內容</p></section></div></div></div>';
    document.body.append(fixture);
    const accordion = new ShuttersAccordion({ container: fixture, animationDuration: 240 });
    const comments = fixture.querySelector('.community-comments');
    comments.inert = true;
    fixture.addEventListener('shutters:open', () => { comments.inert = false; });
    fixture.addEventListener('shutters:close', () => { comments.inert = true; });
    window.__communityShuttersFixture = { fixture, header: fixture.querySelector('.shutters-header'), item: fixture.querySelector('.shutters-item'), content: fixture.querySelector('.shutters-content'), comments, accordion };
  });
  const header = page.locator('.community-disclosure .shutters-header').last();
  const content = page.locator('.community-disclosure .shutters-content').last();
  await beginVisualMotionCapture(page, '.community-disclosure .shutters-content:last-of-type');
  await header.evaluate(element => element.click());
  await page.waitForFunction(() => window.__communityShuttersFixture.item.classList.contains('opened'));
  const openingFrames = await finishVisualMotionCapture(page, 'community comments Shutters entrance');
  await page.waitForTimeout(280);
  const opened = await page.evaluate(() => ({
    expanded: window.__communityShuttersFixture.header.getAttribute('aria-expanded'),
    inert: window.__communityShuttersFixture.comments.inert,
    height: window.__communityShuttersFixture.content.getBoundingClientRect().height
  }));
  record('desktop: community comments use Shutters disclosure', opened.expanded === 'true' && !opened.inert && opened.height > 0 && openingFrames.visiblyChanging, { opened, visualFrames: openingFrames });
  await header.evaluate(element => element.click());
  await page.waitForTimeout(280);
  const closed = await page.evaluate(() => ({
    expanded: window.__communityShuttersFixture.header.getAttribute('aria-expanded'),
    inert: window.__communityShuttersFixture.comments.inert,
    height: window.__communityShuttersFixture.content.getBoundingClientRect().height
  }));
  record('desktop: community comments close and become inert', closed.expanded === 'false' && closed.inert && closed.height < 1.1, closed);
  await page.close();
}

try {
  await runDesktop();
  await runAccordionDisclosure({ width: 1280, height: 900 }, 'desktop');
  await runAccordionDisclosure({ width: 390, height: 844 }, 'mobile');
  await runCommunityDisclosure();
  await runMobile();
  console.log(JSON.stringify({ results, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}
