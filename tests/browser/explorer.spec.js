import {test, expect} from '@playwright/test';

test.beforeEach(async({page,context})=>{
 // Keep tests independent of external analytics and never count test visits.
 await context.route('https://static.cloudflareinsights.com/beacon.min.js',route=>route.fulfill({status:200,contentType:'text/javascript',body:''}));
 await page.goto('./');
 await expect(page.locator('#count')).toContainText('routes');
});

test('analytics loads asynchronously and is disclosed in settings',async({page})=>{
 const beacon=page.locator('script[data-cf-beacon]');
 await expect(beacon).toHaveCount(1);
 await expect(beacon).toHaveAttribute('src','https://static.cloudflareinsights.com/beacon.min.js');
 await expect(beacon).toHaveAttribute('type','module');
 expect(await beacon.evaluate(script=>script.async)).toBe(true);
 expect(JSON.parse(await beacon.getAttribute('data-cf-beacon')).token).toMatch(/^[a-f0-9]{32}$/);
 await page.getByRole('button',{name:'Settings and about'}).click();
 await expect(page.getByRole('heading',{name:'Privacy & analytics'})).toBeVisible();
 await expect(page.getByText('Cloudflare Web Analytics measures aggregate website usage',{exact:false})).toBeVisible();
});

test('filtering, route details and maps',async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.locator('#query').fill('Lady Liberty');
 await expect(page.locator('#list .pick').first()).toContainText('Lady Liberty');
 await page.locator('#list .pick').first().click();
 await expect(page.locator('h1')).toHaveText('Lady Liberty');
 await expect(page.locator('#track')).toBeVisible();
 await expect(page.locator('#plot')).toBeVisible();
 await expect(page.getByText('Illustrative terrain',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Zoom in'}).click();
 await page.getByRole('button',{name:'Map layers'}).click();
 await page.getByLabel('Illustrative terrain').uncheck();
 await page.getByRole('button',{name:'Done'}).click();
 await expect(page.locator('#terrainNote')).toBeHidden();
 await page.getByRole('button',{name:'Expand map'}).click();
 await expect(page.locator('.map')).toHaveClass(/big/);
 await page.getByRole('button',{name:'Exit expanded map'}).click();
 await expect(page.locator('.map')).not.toHaveClass(/big/);
 expect(errors).toEqual([]);
});

test('completed routes and saved routes persist and backup merges progress',async({page})=>{
 await page.locator('#query').fill('Lady Liberty');
 await page.locator('#list .pick').first().click();
 await page.locator('#mark').click();
 await page.locator('#save').click();
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 if(await page.locator('#back').isVisible()) await page.locator('#back').click();
 await page.reload();
 await page.getByRole('button',{name:'Completed',exact:true}).click();
 await expect(page.locator('#list .pick')).toHaveCount(1);
 await expect(page.locator('#list .pick')).toContainText('Lady Liberty');
 await page.getByRole('button',{name:'Saved',exact:true}).click();
 await expect(page.locator('#list .pick')).toHaveCount(1);
 await page.getByRole('button',{name:'Settings and about'}).click();
 const downloadPromise=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export backup'}).click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe('route-explorer-backup.json');
 const file=await download.path();
 await page.locator('#backupFile').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await expect(page.locator('#backupStatus')).toContainText('Could not import');
 // Simulate restoring on a browser that already has different ride progress.
 await page.getByRole('button',{name:'Close'}).click();
 await page.evaluate(()=>localStorage.setItem('atlas-v1',JSON.stringify({saved:['watopias-waistband'],done:['watopias-waistband']})));
 await page.reload();
 await page.getByRole('button',{name:'Settings and about'}).click();
 await page.locator('#backupFile').setInputFiles(file);
 await expect(page.locator('#backupStatus')).toContainText('Backup imported');
 await page.getByRole('button',{name:'Close'}).click();
 await page.getByRole('button',{name:'Saved',exact:true}).click();
 await expect(page.locator('#list .pick')).toHaveCount(2);
 await expect(page.locator('#list .pick').filter({hasText:'Lady Liberty'})).toHaveCount(1);
 await expect(page.locator('#list .pick').filter({hasText:"Watopia's Waistband"})).toHaveCount(1);
});

test('complete and undo from the route list without opening a ride',async({page})=>{
 await page.locator('#query').fill('Lady Liberty');
 const row=page.locator('#row-lady-liberty');
 const complete=row.getByRole('button',{name:'Mark Lady Liberty complete'});
 const save=row.getByRole('button',{name:'Save Lady Liberty'});
 const before=page.url();
 await expect(complete).toHaveAttribute('aria-pressed','false');
 await complete.click();
 await expect(complete).toHaveAttribute('aria-pressed','true');
 await expect(complete).toHaveClass(/done/);
 await expect(save).toHaveAttribute('aria-pressed','false');
 await expect(page.locator('#mark')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#list')).toBeVisible();
 await expect(page).toHaveURL(before);
 await save.click();
 await expect(complete).toHaveAttribute('aria-pressed','true');
 await expect(save).toHaveAttribute('aria-pressed','true');
 await page.reload();
 await page.getByRole('button',{name:'Completed',exact:true}).click();
 await expect(row).toBeVisible();
 await expect(complete).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Progress',exact:true}).click();
 await expect(page.locator('#progressDone')).toHaveText('1');
 await page.getByRole('button',{name:'Completed',exact:true}).click();
 await complete.click();
 await expect(page.getByText('No completed routes yet')).toBeVisible();
 await page.getByRole('button',{name:'Progress',exact:true}).click();
 await expect(page.locator('#progressDone')).toHaveText('0');
 await page.getByRole('button',{name:'Saved',exact:true}).click();
 await expect(save).toHaveAttribute('aria-pressed','true');
 await expect(complete).toHaveAttribute('aria-pressed','false');
 await page.emulateMedia({colorScheme:'dark'});
 await complete.click();
 await expect(complete).toHaveCSS('color','rgb(120, 221, 187)');
 await page.getByRole('button',{name:'Explore',exact:true}).click();
 await page.locator('#query').fill('Lady Liberty');
 await page.locator('#filter-other').click();
 await page.getByLabel('Hide completed routes').check();
 await page.getByRole('button',{name:'Apply filters'}).click();
 await expect(row).toHaveCount(0);
});

test('clear search restores filtered results without resetting other options',async({page})=>{
 const query=page.locator('#query'),clear=page.getByRole('button',{name:'Clear search',exact:true});
 await expect(clear).toBeHidden();
 await page.locator('#filter-w').click();
 await page.getByRole('button',{name:'New York',exact:true}).click();
 await page.locator('#sort').click();
 await page.getByRole('button',{name:'Shortest',exact:true}).click();
 const count=await page.locator('#count').innerText();
 await query.fill('Lady Liberty');
 await expect(clear).toBeVisible();
 await expect(page.locator('#row-lady-liberty')).toBeVisible();
 await clear.click();
 await expect(query).toHaveValue('');
 await expect(query).toBeFocused();
 await expect(clear).toBeHidden();
 await expect(page.locator('#filter-w')).toContainText('New York');
 await expect(page.locator('#sort')).toContainText('Shortest');
 await expect(page.locator('#count')).toHaveText(count);
 await page.emulateMedia({colorScheme:'dark'});
 await query.fill('not-a-route-1234567890');
 await expect(clear).toBeVisible();
 await expect(page.getByText('No routes match')).toBeVisible();
 await clear.click();
 await expect(page.locator('#count')).toHaveText(count);
 await query.fill('Lady Liberty');
 await page.locator('#reset').click();
 await expect(clear).toBeHidden();
 await expect(query).toHaveValue('');
 await expect(page.locator('#sort')).toContainText('Featured');
});

test('world, cycling and distance filter controls',async({page})=>{
 await page.locator('#filter-w').click();
 await page.getByRole('button',{name:'New York',exact:true}).click();
 await page.locator('#filter-other').click();
 await page.getByLabel('Activity').selectOption('bike');
 await page.getByRole('button',{name:'Apply filters'}).click();
 await page.locator('#filter-d').click();
 await page.getByRole('button',{name:'Under 10 km',exact:true}).click();
 const count=await page.locator('#list .pick').count();
 expect(count).toBeGreaterThan(0);
 const rows=await page.locator('#list .pick').allTextContents();
 expect(rows.every(row=>row.includes('New York')&&!row.includes('Run only'))).toBe(true);
});

test('unit preference, no results and mobile layout',async({page})=>{
 await page.locator('#units').click();
 await expect(page.locator('#units')).toHaveText('MI');
 await page.reload();
 await expect(page.locator('#units')).toHaveText('MI');
 await page.locator('#query').fill('not-a-route-1234567890');
 await expect(page.getByText('No routes match')).toBeVisible();
 await page.getByRole('button',{name:'Reset filters'}).click();
 await expect(page.locator('#list .pick').first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('progress dashboard reflects saved and completed routes, and opens remaining routes',async({page})=>{
 await page.getByRole('button',{name:'Progress',exact:true}).click();
 await expect(page.getByRole('heading',{name:'My Route Progress'})).toBeVisible();
 await expect(page.locator('#progressDone')).toHaveText('0');
 await expect(page.locator('#progressPercent')).toHaveText('0%');
 await page.getByRole('button',{name:'Explore',exact:true}).click();
 await page.locator('#query').fill('Lady Liberty');
 await page.locator('#list .pick').first().click();
 await page.locator('#mark').click();
 await page.locator('#save').click();
 if(await page.locator('#back').isVisible())await page.locator('#back').click();
 await page.getByRole('button',{name:'Progress',exact:true}).click();
 await expect(page.locator('#progressDone')).toHaveText('1');
 await expect(page.locator('#progressSaved')).toHaveText('0');
 await expect(page.locator('#progressDistance')).toHaveText('12 km');
 const ny=page.locator('.progressWorld').filter({has:page.getByRole('heading',{name:'New York',exact:true})});
 await expect(ny.locator('.worldCount strong')).toHaveText('1');
 await page.reload();
 await expect(page.locator('#progressDone')).toHaveText('1');
 await page.getByLabel('Progress activity').selectOption('run');
 await expect(page.locator('#progressDone')).toHaveText('0');
 await page.getByLabel('Progress activity').selectOption('bike');
 await expect(page.locator('#progressDone')).toHaveText('1');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('.progressWorld').filter({has:page.getByRole('heading',{name:'New York',exact:true})}).locator('.worldExplore').click();
 await expect(page.locator('#filter-w')).toContainText('New York');
 await expect(page.locator('#list .pick').first()).toBeVisible();
 expect(await page.locator('#list .pick').filter({hasText:'Lady Liberty'}).count()).toBe(0);
});

test('install metadata and settings instructions are available',async({page,request})=>{
 const link=await page.locator('link[rel="manifest"]').getAttribute('href');
 const manifestUrl=new URL(link,page.url()).href;
 const manifest=await (await request.get(manifestUrl)).json();
 expect(manifest.display).toBe('standalone');
 expect(manifest.id).toBe('./');
 expect(manifest.name).toBe('Route Explorer for Zwift');
 expect(manifest.short_name).toBe('Route Explorer');
 await expect(page).toHaveTitle('Route Explorer for Zwift');
 await expect(page.locator('.logo')).toHaveText('Route Explorer for Zwift');
 await expect(page.locator('.brandQualifier')).toHaveCSS('font-style','italic');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content','Route Explorer');
 expect(new URL(manifest.start_url,manifestUrl).pathname).toBe('/dist/');
 expect((await request.get(new URL('apple-touch-icon.png',manifestUrl).href)).ok()).toBe(true);
 await page.getByRole('button',{name:'Settings and about'}).click();
 await expect(page.getByRole('heading',{name:'Install on iPhone or iPad'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Check for updates'})).toBeVisible();
 await expect(page.locator('#settingsUpdate')).toBeHidden();
 await expect(page.getByText(/Add to Home Screen, turn on Open as Web App/)).toBeVisible();
});

test('cached app shell and opened maps work offline in a Pages-style subdirectory',async({page,context,browserName})=>{
 // Playwright Chromium supports reliable service-worker network emulation.
 test.skip(browserName!=='chromium','Service-worker offline emulation is exercised in Chromium.');
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:20000}).toBe(true);
 await page.locator('#query').fill('Lady Liberty');
 await page.locator('#list .pick').first().click();
 await expect(page.locator('#track')).toBeVisible();
 await expect.poll(()=>page.evaluate(async()=>Boolean(await caches.match(new URL('data/lady-liberty.json',location.href))))).toBe(true);
 await context.setOffline(true);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Lady Liberty',exact:true})).toBeVisible();
 await expect(page.locator('#track')).toBeVisible();
 if(await page.locator('#back').isVisible())await page.locator('#back').click();
 await page.getByRole('button',{name:'Progress',exact:true}).click();
 await expect(page.getByRole('heading',{name:'My Route Progress'})).toBeVisible();
 await context.setOffline(false);
});

test('system dark mode applies automatically to the app, maps, charts and dialogs',async({page})=>{
 await page.emulateMedia({colorScheme:'light'});
 await expect(page.locator('html')).toHaveCSS('background-color','rgb(255, 255, 255)');
 await page.emulateMedia({colorScheme:'dark'});
 await expect(page.locator('html')).toHaveCSS('background-color','rgb(28, 32, 36)');
 await expect(page.locator('header')).toHaveCSS('background-color','rgb(28, 32, 36)');
 await expect(page.locator('.search')).toHaveCSS('background-color','rgb(37, 42, 48)');
 await page.locator('#filter-w').click();
 await expect(page.locator('dialog')).toHaveCSS('background-color','rgb(28, 32, 36)');
 await page.getByRole('button',{name:'Close'}).click();
 await page.getByRole('button',{name:'Progress',exact:true}).click();
 await expect(page.locator('#progress')).toHaveCSS('background-color','rgb(22, 26, 30)');
 await expect(page.locator('.progressMetric').first()).toHaveCSS('background-color','rgb(28, 32, 36)');
 await page.getByRole('button',{name:'Explore',exact:true}).click();
 await page.locator('#query').fill('Lady Liberty');
 await page.locator('#list .pick').first().click();
 await expect(page.locator('#track')).toBeVisible();
 await expect(page.locator('#plot')).toBeVisible();
 await page.getByRole('button',{name:'Map layers'}).click();
 await page.getByLabel('Illustrative terrain').uncheck();
 await page.getByRole('button',{name:'Done'}).click();
 await expect(page.locator('#detail')).toHaveCSS('background-color','rgb(28, 32, 36)');
 const pixel=()=>page.locator('#track').evaluate(el=>Array.from(el.getContext('2d').getImageData(0,0,1,1).data));
 const chart=()=>page.locator('#plot').evaluate(el=>el.toDataURL());
 await expect.poll(pixel).toEqual([39,46,52,255]);
 const darkChart=await chart();
 // Test an in-place appearance change, rather than navigating or reloading.
 await page.emulateMedia({colorScheme:'light'});
 await expect(page.locator('#detail')).toHaveCSS('background-color','rgb(255, 255, 255)');
 await expect.poll(pixel).toEqual([241,244,246,255]);
 await expect.poll(chart).not.toBe(darkChart);
 await page.emulateMedia({colorScheme:'dark'});
 await expect.poll(pixel).toEqual([39,46,52,255]);
 await page.reload();
 await expect(page.locator('html')).toHaveCSS('background-color','rgb(28, 32, 36)');
 await expect(page.locator('#track')).toBeVisible();
 await expect.poll(pixel).toEqual([39,46,52,255]);
});
