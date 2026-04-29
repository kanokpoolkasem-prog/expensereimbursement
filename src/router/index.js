import { createRouter, createWebHistory } from 'vue-router';
import AllItems from '../views/AllItems.vue';
import About from '../views/About.vue';
import Dashboard from '../views/Dashboard.vue';

const routes = [
  { path: '/', name: 'home', component: AllItems },
  { path: '/all-items', name: 'all-items', component: AllItems },
  { path: '/dashboard', name: 'dashboard', component: Dashboard },
  { path: '/about', name: 'about', component: About }
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  }
});
