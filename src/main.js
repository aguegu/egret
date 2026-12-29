import { createApp } from 'vue';
import './style.css';
import App from './App.vue';
import { registerWorker } from './lib/pwa.js';

createApp(App).mount('#app');
registerWorker();
