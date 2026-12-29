import { createApp } from 'vue';
import './style.css';
import { version } from '../package.json';
import App from './App.vue';
import { registerWorker } from './lib/pwa.js';

createApp(App).mount('#app');
registerWorker(version);
