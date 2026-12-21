import {test, expect} from '@playwright/test';

test.beforeEach(async({page})=>{
 await page.goto('/');
 await expect(page.locator('#count')).toContainText('routes');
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
 expect(download.suggestedFilename()).toBe('zwift-route-explorer-backup.json');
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
