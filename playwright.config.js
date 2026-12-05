import {defineConfig,devices} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'**/*.spec.js',use:{...devices['iPhone 13'],defaultBrowserType:'chromium',browserName:'chromium',baseURL:'http://127.0.0.1:8000',serviceWorkers:'block'},webServer:{command:'python3 -m http.server 8000',url:'http://127.0.0.1:8000',reuseExistingServer:!process.env.CI}});
