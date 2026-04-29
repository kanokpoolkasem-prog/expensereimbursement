<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { MDBNavbar, MDBNavbarNav, MDBNavbarItem } from 'mdb-vue-ui-kit';
import { fetchCurrentUser, fetchUserProfile } from '../services/profileService';
import SearchBar from './SearchBar.vue';
import { expenseSearchQuery } from '../state/expenseSearch';

const route = useRoute();
const profileName = ref('');
const currentUserEmail = ref('');

const showSearch = computed(() => route.path === '/' || route.path === '/all-items');

const adminEmail = computed(() =>
  String(import.meta.env.VITE_ADMIN_EMAIL || import.meta.env.VITE_EXPORT_EMAIL || '')
    .trim()
    .toLowerCase()
);

const isAdminUser = computed(() => {
  const allowed = adminEmail.value;
  const current = String(currentUserEmail.value || '').trim().toLowerCase();
  return Boolean(allowed && current && allowed === current);
});

const onRequestPages = computed(
  () => route.path === '/' || route.path === '/all-items'
);

/** Export only on Request routes so the list view is mounted and the export handler runs. */
const exportAllowed = computed(() => isAdminUser.value && onRequestPages.value);
const dashboardAllowed = computed(() => isAdminUser.value);

onMounted(async () => {
  try {
    const [p, cu] = await Promise.all([fetchUserProfile(), fetchCurrentUser()]);
    const name = `${p.givenName} ${p.surname}`.trim();
    profileName.value = name || p.mail || 'User';
    currentUserEmail.value = cu?.email || p.mail || '';
  } catch {
    profileName.value = 'User';
  }
});

function triggerExport() {
  window.dispatchEvent(new CustomEvent('expense-export'));
}

const navClass = (path, isExport = false) => {
  const p = route.path;
  const active =
    !isExport &&
    ((path === '/' && (p === '/' || p === '/all-items')) ||
      (path === '/dashboard' && p === '/dashboard') ||
      (path === '/about' && p === '/about'));
  return [
    'nav-link flex items-center gap-2 px-3 py-2 rounded-lg transition-colors duration-200 text-[#616161]',
    active
      ? 'bg-[#D9E9CF] font-medium ring-1 ring-[#B6CEB4]/60'
      : 'hover:bg-[#D9E9CF] hover:text-[#616161] hover:ring-1 hover:ring-[#B6CEB4]'
  ];
};
</script>

<template>
  <header class="shadow-sm">
    <div
      class="flex flex-wrap items-center justify-between gap-4 px-4 py-3 md:px-8"
      style="background-color: #b6ceb4"
    >
      <div class="flex min-w-0 items-center gap-3">
        <div
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/70 text-[#616161] shadow-sm"
          aria-hidden="true"
        >
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="currentColor">
            <path
              d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h10v2H4v-2z"
            />
          </svg>
        </div>
        <h1 class="truncate text-xl font-semibold text-[#616161] md:text-2xl">
          การเบิกค่าใช้จ่าย
        </h1>
      </div>

      <div
        class="flex max-w-full items-center gap-3 rounded-full border border-white/40 bg-white/75 px-2 py-1.5 pe-3 shadow-sm"
      >
        <div
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#616161] shadow-inner ring-1 ring-gray-200/80"
          aria-hidden="true"
        >
          <i class="bi bi-person-fill text-xl leading-none" />
        </div>
        <span class="max-w-[10rem] truncate text-sm font-medium text-[#616161] sm:max-w-[14rem]">
          {{ profileName }}
        </span>
      </div>
    </div>

    <MDBNavbar expand="xl" light class="shadow-none border-b border-gray-200/80 bg-white">
      <div
        class="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-6"
      >
        <MDBNavbarNav class="mb-0 flex flex-row flex-wrap gap-1">
          <MDBNavbarItem class="me-2">
            <RouterLink to="/" :class="navClass('/')">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
              </svg>
              <span style="color: #616161">รายการคำร้อง</span>
            </RouterLink>
          </MDBNavbarItem>
          <MDBNavbarItem v-if="exportAllowed" class="me-2">
            <button type="button" :class="navClass('/', true)" @click="triggerExport">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"
                />
              </svg>
              <span style="color: #616161">ส่งออก</span>
            </button>
          </MDBNavbarItem>
          <MDBNavbarItem v-if="dashboardAllowed" class="me-2">
            <RouterLink to="/dashboard" :class="navClass('/dashboard')">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"
                />
              </svg>
              <span style="color: #616161">แดชบอร์ด</span>
            </RouterLink>
          </MDBNavbarItem>
          <MDBNavbarItem>
            <RouterLink to="/about" :class="navClass('/about')">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"
                />
              </svg>
              <span style="color: #616161">เกี่ยวกับ</span>
            </RouterLink>
          </MDBNavbarItem>
        </MDBNavbarNav>

        <div
          v-if="showSearch"
          class="w-full min-w-0 pe-[2mm] sm:w-auto sm:flex-1 sm:max-w-xl md:max-w-2xl"
        >
          <SearchBar v-model="expenseSearchQuery" tone="mint" />
        </div>
      </div>
    </MDBNavbar>
  </header>
</template>
