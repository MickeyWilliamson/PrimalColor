import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  retries: process.env.CI ? 2 : 0,
  webServer: {command:'python3 -m http.server 4173 --bind 127.0.0.1', url:'http://127.0.0.1:4173'},
  use: {baseURL:'http://127.0.0.1:4173', hasTouch:true, isMobile:true, serviceWorkers:'block'},
  projects: ['webkit','chromium'].map(browserName=>({name:browserName,use:{browserName}}))
});
