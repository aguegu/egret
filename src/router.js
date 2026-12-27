// the home page, then a page for each city (cities/index.js), then anything
// else back home
import { createRouter, createWebHistory } from 'vue-router';
import { CITIES } from '../cities/index.js';

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: () => import('./views/HomeView.vue') },
    ...CITIES.map((city) => ({ path: `/${city.slug}`, component: () => import('./views/FlyView.vue'), props: { slug: city.slug } })),
    { path: '/:rest(.*)*', redirect: '/' },
  ],
});
