<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { MDBContainer } from 'mdb-vue-ui-kit';
import Chart from 'chart.js/auto';
import { getDashboardItems } from '../services/spService';

const loading = ref(true);
const error = ref('');
const items = ref([]);

const canvasRef = ref(null);
let chartInstance = null;

function normalizeStatus(s) {
  const t = String(s ?? '').toLowerCase();
  if (t.includes('reject')) return 'rejected';
  if (t.includes('approv')) return 'approved';
  if (t.includes('pend')) return 'pending';
  return 'other';
}

const stats = computed(() => {
  let approved = 0;
  let rejected = 0;
  let pending = 0;
  for (const r of items.value) {
    const k = normalizeStatus(r.Status);
    if (k === 'approved') approved += 1;
    else if (k === 'rejected') rejected += 1;
    else if (k === 'pending') pending += 1;
  }
  return {
    approved,
    rejected,
    pending,
    all: items.value.length
  };
});

/** Group request counts by full name (givenName + surname). */
const nameGroups = computed(() => {
  const map = new Map();
  for (const r of items.value) {
    const full = `${String(r.givenName ?? '').trim()} ${String(r.surname ?? '').trim()}`.trim() || '(unknown)';
    map.set(full, (map.get(full) || 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
});

function destroyChart() {
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
}

function buildChart() {
  destroyChart();
  const canvas = canvasRef.value;
  if (!canvas) return;
  const groups = nameGroups.value;
  const labels = groups.map(([name]) =>
    name.length > 42 ? `${name.slice(0, 40)}…` : name
  );
  const data = groups.map(([, count]) => count);

  chartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Requests',
          data,
          backgroundColor: 'rgba(182, 206, 180, 0.92)',
          borderColor: 'rgba(97, 97, 97, 0.35)',
          borderWidth: 1,
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (ctx) => {
              const i = ctx[0]?.dataIndex ?? 0;
              return groups[i]?.[0] ?? '';
            }
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: '#616161',
            maxRotation: 55,
            minRotation: 0,
            autoSkip: true
          },
          grid: { display: false }
        },
        y: {
          beginAtZero: true,
          ticks: { stepSize: 1, color: '#616161' },
          grid: { color: 'rgba(0,0,0,0.06)' }
        }
      }
    }
  });
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    items.value = await getDashboardItems(5000);
  } catch (e) {
    error.value = e?.message || 'Failed to load dashboard data.';
    destroyChart();
  } finally {
    loading.value = false;
  }
  // Canvas is only mounted when `loading` is false; build after the DOM updates.
  if (!error.value) {
    await nextTick();
    buildChart();
  }
}

onMounted(() => {
  load();
});

onUnmounted(() => {
  destroyChart();
});
</script>

<template>
  <MDBContainer fluid class="px-3 py-6 md:px-6">
    <div class="mx-auto max-w-7xl">
      <h2 class="mb-6 text-xl font-semibold text-[#616161] md:text-2xl">
        Dashboard
      </h2>

      <div
        v-if="loading"
        class="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-2xl bg-white py-16 shadow-sm ring-1 ring-gray-100"
      >
        <div
          class="h-12 w-12 animate-spin rounded-full border-2 border-[#b6ceb4] border-t-transparent"
        />
        <span class="text-sm text-[#616161]">Loading dashboard…</span>
      </div>

      <div
        v-else-if="error"
        class="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800"
        role="alert"
      >
        {{ error }}
      </div>

      <template v-else>
        <div
          class="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <div
            class="rounded-2xl p-5 shadow-sm ring-1 ring-black/5"
            style="background-color: #96f285"
          >
            <div class="text-xs font-semibold uppercase tracking-wide text-[#2c3e50]/80">
              Approved
            </div>
            <div class="mt-2 text-3xl font-bold text-[#2c3e50]">
              {{ stats.approved }}
            </div>
          </div>
          <div
            class="rounded-2xl p-5 shadow-sm ring-1 ring-black/5"
            style="background-color: #f28585"
          >
            <div class="text-xs font-semibold uppercase tracking-wide text-[#2c3e50]/85">
              Rejected
            </div>
            <div class="mt-2 text-3xl font-bold text-[#2c3e50]">
              {{ stats.rejected }}
            </div>
          </div>
          <div
            class="rounded-2xl p-5 shadow-sm ring-1 ring-black/5"
            style="background-color: #f2e585"
          >
            <div class="text-xs font-semibold uppercase tracking-wide text-[#2c3e50]/85">
              Pending
            </div>
            <div class="mt-2 text-3xl font-bold text-[#2c3e50]">
              {{ stats.pending }}
            </div>
          </div>
          <div
            class="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm ring-1 ring-gray-100"
          >
            <div class="text-xs font-semibold uppercase tracking-wide text-[#616161]">
              All
            </div>
            <div class="mt-2 text-3xl font-bold text-[#2c3e50]">
              {{ stats.all }}
            </div>
          </div>
        </div>

        <div class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100 md:p-6">
          <h3 class="mb-4 text-sm font-semibold text-[#616161]">
            Requests by user (givenName + surname)
          </h3>
          <div class="relative h-[min(420px,60vh)] w-full min-h-[280px]">
            <canvas ref="canvasRef" />
          </div>
          <p v-if="!nameGroups.length" class="mt-4 text-center text-sm text-gray-500">
            No items to chart.
          </p>
        </div>
      </template>
    </div>
  </MDBContainer>
</template>
