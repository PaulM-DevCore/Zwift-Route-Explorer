import {defineConfig, devices} from '@playwright/test';

const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
export default defineConfig({
 testDir:'./tests/browser',
 fullyParallel:true,
 workers:2,
 retries:0,
 reporter:'list',
 use:{baseURL:'http://127.0.0.1:4173', trace:'retain-on-failure'},
 webServer:{command:'python3 -m http.server 4173 --bind 127.0.0.1 --directory dist',url:'http://127.0.0.1:4173',reuseExistingServer:false},
 projects:[
  {name:'desktop-chromium',use:{...devices['Desktop Chrome'],launchOptions:{executablePath}}},
  {name:'mobile',use:executablePath
    ? {...devices['iPhone 13'],browserName:'chromium',launchOptions:{executablePath}}
    : {...devices['iPhone 13'],browserName:'webkit'}}
 ]
});
