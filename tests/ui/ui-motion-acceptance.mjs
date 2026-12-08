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
  const filterElement = page.locator('.songs-toolbar > label:not(.songs-search)').first();
  const filterBefore = await filterElement.evaluate(element => ({ opacity: Number(getComputedStyle(element).opacity), height: element.getBoundingClientRect().height }));
  await page.evaluate(() => {
    const target = document.querySelector('.songs-toolbar > label:not(.songs-search)');
    window.__filterMotionEvents = { animations: [], transitions: [] };
    target.addEventListener('animationstart', event => window.__filterMotionEvents.animations.push(event.animationName));
    target.addEventListener('transitionrun', event => window.__filterMotionEvents.transitions.push(event.propertyName));
  });
  await filterButton.evaluate(element => element.click());
  await page.waitForFunction(() => document.querySelector('.songs-toolbar')?.classList.contains('mobile-filters-open'), null, { timeout: 3000 });
  const filterFrames = await sampleMotionDuringChange(filterElement, 'mobile filters expand');
  const filterOpen = await filterElement.evaluate(element => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return { visible: style.visibility === 'visible' && rect.height > 0, opacity: Number(style.opacity), height: rect.height, display: style.display, expanded: document.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded') };
  });
  const filterIntermediate = filterFrames.samples.some(sample => sample.opacity > 0.02 && sample.opacity < 0.98 && sample.height > 0);
  record('mobile: filters expand with visible interpolation', filterOpen.visible && filterOpen.display !== 'none' && filterFrames.visiblyChanging && filterFrames.samples.some(sample => sample.opacity > 0.02 && sample.opacity < 0.98), { ...filterOpen, filterBefore, visualFrames: filterFrames });
  await page.waitForTimeout(420);
  const filterSettled = await filterElement.evaluate(element => {
    const style = getComputedStyle(element);
    const animations = element.getAnimations().map(animation => ({
      name: animation.animationName || '',
      playState: animation.playState,
      currentTime: animation.currentTime
    }));
    return {
      opacity: Number(style.opacity),
      transform: style.transform,
      clipPath: style.clipPath,
      height: element.getBoundingClientRect().height,
      animations
    };
  });
  const filterMotionEvents = await page.evaluate(() => window.__filterMotionEvents);
  record('mobile: filter list settles without transform or clip-path flash',
    filterSettled.opacity > 0.98 &&
    filterSettled.transform === 'none' &&
    filterSettled.clipPath === 'none' &&
    filterSettled.height > 0 &&
    filterSettled.animations.filter(animation => animation.name).length === 0 &&
    filterMotionEvents.animations.length === 0 &&
    filterFrames.visiblyChanging,
    { ...filterSettled, filterMotionEvents });
  await filterButton.click();
  await page.waitForFunction(() => !document.querySelector('.songs-toolbar')?.classList.contains('mobile-filters-open'), null, { timeout: 3000 });
  await page.waitForTimeout(300);
  const filterClose = await page.locator('.songs-toolbar > label:not(.songs-search)').first().evaluate(element => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return { opacity: Number(style.opacity), maxHeight: style.maxHeight, visibility: style.visibility, height: rect.height, display: style.display, expanded: document.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded') };
  });
  record('mobile: filters collapse', filterClose.height === 0 && filterClose.display === 'none', filterClose);

  // Rapidly reverse the disclosure while the previous transition is in flight.
  // The final state must be open, with no stale close timer hiding the controls.
  await filterButton.evaluate(element => element.click());
  await filterButton.evaluate(element => element.click());
  await filterButton.evaluate(element => element.click());
  await page.waitForTimeout(360);
  const rapidReopen = await filterElement.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      expanded: document.querySelector('.mobile-filter-toggle')?.getAttribute('aria-expanded'),
      openClass: document.querySelector('.songs-toolbar')?.classList.contains('mobile-filters-open'),
      closingClass: document.querySelector('.songs-toolbar')?.classList.contains('mobile-filters-closing'),
      visible: style.visibility === 'visible' && element.getBoundingClientRect().height > 0,
      opacity: Number(style.opacity)
    };
  });
  record('mobile: rapid disclosure reversal settles in one open state',
    rapidReopen.expanded === 'true' && rapidReopen.openClass &&
    !rapidReopen.closingClass && rapidReopen.visible && rapidReopen.opacity > 0.98,
    rapidReopen);
  await filterButton.evaluate(element => element.click());
  await page.waitForTimeout(360);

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
  await page.evaluate(() => {
    const trigger = document.createElement('button');
    trigger.className = 'app-card';
    const panel = document.createElement('section');
    panel.className = 'home-accordion-panel';
    panel.innerHTML = '<button class="home-accordion-item">第一個項目</button><button class="home-accordion-item">第二個項目</button><button class="home-accordion-item">第三個項目</button>';
    document.body.append(trigger, panel);
    window.__disclosureFixture = { trigger, panel };
  });
  await page.locator('.app-card').last().evaluate(element => element.classList.add('home-card-expanded'));
  await page.waitForTimeout(80);
  const opening = await page.evaluate(() => {
    const panel = window.__disclosureFixture.panel;
    const animations = panel.getAnimations();
    return {
      animationCount: animations.length,
      height: panel.getBoundingClientRect().height,
      fullHeight: panel.scrollHeight,
      visible: getComputedStyle(panel).display !== 'none',
      hasControllerClass: panel.classList.contains('disclosure-motion-visible')
    };
  });
  await page.waitForTimeout(260);
  const settledOpen = await page.evaluate(() => {
    const panel = window.__disclosureFixture.panel;
    return { height: panel.getBoundingClientRect().height, fullHeight: panel.scrollHeight, visible: getComputedStyle(panel).display !== 'none' };
  });
  record(label + ': rebuilt disclosure opens through one WAAPI controller',
    opening.animationCount > 0 && opening.height > 0 &&
    opening.visible && opening.hasControllerClass &&
    settledOpen.visible && Math.abs(settledOpen.height - settledOpen.fullHeight) < 2,
    { opening, settledOpen });
  await page.locator('.app-card').last().evaluate(element => element.classList.remove('home-card-expanded'));
  await page.waitForTimeout(280);
  const settledClosed = await page.evaluate(() => {
    const panel = window.__disclosureFixture.panel;
    return { visible: getComputedStyle(panel).display !== 'none', controllerClass: panel.classList.contains('disclosure-motion-visible') };
  });
  record(label + ': rebuilt disclosure closes and releases its animation layer',
    !settledClosed.visible && !settledClosed.controllerClass, settledClosed);
  await page.close();
}

async function runCommunityDisclosure() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('http://127.0.0.1:4173/#home', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    const fixture = document.createElement('div');
    fixture.innerHTML = '<button class="community-action" type="button">留言 · 0</button><section class="community-comments" hidden><p>動畫測試留言內容</p></section>';
    document.body.append(fixture);
    const button = fixture.querySelector('button');
    const panel = fixture.querySelector('.community-comments');
    button.addEventListener('click', () => {
      if (panel.hidden || panel.classList.contains('is-closing')) {
        panel.classList.remove('is-closing');
        panel.hidden = false;
      } else panel.classList.add('is-closing');
    });
  });
  const commentsButton = page.locator('.community-action').first();
  const panel = page.locator('.community-comments').first();
  await beginVisualMotionCapture(page, '.community-comments:not([hidden])');
  await commentsButton.evaluate(element => element.click());
  await page.waitForFunction(() => document.querySelector('.community-comments')?.hidden === false);
  const opening = await panel.evaluate(element => element.getAnimations().length);
  const openingFrames = await finishVisualMotionCapture(page, 'community comments entrance');
  record('desktop: community comments expand with one controller', opening > 0 && openingFrames.visiblyChanging, { animationCount: opening, visualFrames: openingFrames });
  await commentsButton.evaluate(element => element.click());
  await page.waitForFunction(() => document.querySelector('.community-comments')?.hidden === true, null, { timeout: 3000 });
  record('desktop: community comments collapse cleanly', await panel.evaluate(element => element.hidden && !element.classList.contains('disclosure-motion-visible')));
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
