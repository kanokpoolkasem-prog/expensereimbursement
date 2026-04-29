<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  modelValue: { type: Date, default: null }
});

const emit = defineEmits(['update:modelValue']);

const open = ref(false);
const viewDate = ref(props.modelValue ? new Date(props.modelValue) : new Date());

watch(
  () => props.modelValue,
  (v) => {
    if (v) viewDate.value = new Date(v);
  }
);

const month = computed({
  get: () => viewDate.value.getMonth(),
  set: (m) => {
    const d = new Date(viewDate.value);
    d.setMonth(Number(m));
    viewDate.value = d;
  }
});

const year = computed({
  get: () => viewDate.value.getFullYear(),
  set: (y) => {
    const d = new Date(viewDate.value);
    d.setFullYear(Number(y));
    viewDate.value = d;
  }
});

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

const yearOptions = computed(() => {
  const cy = new Date().getFullYear();
  return Array.from({ length: 21 }, (_, i) => cy - 10 + i);
});

const calendarWeeks = computed(() => {
  const y = viewDate.value.getFullYear();
  const m = viewDate.value.getMonth();
  const first = new Date(y, m, 1);
  const startDow = first.getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(y, m, d));
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  while (weeks.length && weeks[weeks.length - 1].every((x) => x === null)) {
    weeks.pop();
  }
  return weeks;
});

function isSameDay(a, b) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function pick(day) {
  if (!day) return;
  emit('update:modelValue', day);
  open.value = false;
}

const selected = computed(() => props.modelValue);

function cellClass(day) {
  if (!day) return 'invisible pointer-events-none';
  const isSel = selected.value && isSameDay(day, selected.value);
  const isSun = day.getDay() === 0;
  if (isSel) {
    return 'bg-[#3d6b38] text-white shadow-md ring-2 ring-[#2d4f28] ring-offset-1 hover:bg-[#335c2e]';
  }
  if (isSun) {
    return 'bg-[#B6CEB4] text-[#2a3329] hover:bg-[#a5c2a3]';
  }
  return 'bg-white text-[#616161] hover:bg-gray-100';
}

function weekdayLabels() {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
}
</script>

<template>
  <div class="relative">
    <button
      type="button"
      class="form-control input w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-[#616161] transition-shadow hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#b6ceb4]/50"
      :aria-expanded="open"
      @click="open = !open"
    >
      {{
        selected
          ? `${String(selected.getDate()).padStart(2, '0')}-${String(selected.getMonth() + 1).padStart(2, '0')}-${selected.getFullYear()}`
          : 'Select date'
      }}
    </button>

    <transition name="fade">
      <div
        v-if="open"
        class="absolute left-0 right-0 z-[1200] mt-2 w-full min-w-[min(100%,18rem)] max-w-[22rem] rounded-[20px] border border-stone-200/80 bg-[#ebe4d8] p-3 shadow-xl sm:left-0 sm:right-auto"
      >
        <div class="rounded-[20px] bg-white p-3 shadow-sm ring-1 ring-black/5">
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <select
              v-model.number="month"
              class="min-h-[2.25rem] flex-1 rounded-xl border border-gray-200 bg-white px-2 py-1.5 text-sm text-[#616161] focus:border-[#b6ceb4] focus:outline-none focus:ring-2 focus:ring-[#b6ceb4]/30"
            >
              <option v-for="(n, i) in monthNames" :key="n" :value="i">{{ n }}</option>
            </select>
            <select
              v-model.number="year"
              class="min-h-[2.25rem] w-full min-w-[6rem] max-w-[7rem] rounded-xl border border-gray-200 bg-white px-2 py-1.5 text-sm text-[#616161] focus:border-[#b6ceb4] focus:outline-none focus:ring-2 focus:ring-[#b6ceb4]/30 sm:w-28"
            >
              <option v-for="y in yearOptions" :key="y" :value="y">{{ y }}</option>
            </select>
          </div>

          <div class="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[#616161]/75">
            <span v-for="w in weekdayLabels()" :key="w">{{ w }}</span>
          </div>

          <div v-for="(week, wi) in calendarWeeks" :key="wi" class="grid grid-cols-7 gap-1">
            <button
              v-for="(day, di) in week"
              :key="`${wi}-${di}`"
              type="button"
              class="h-9 rounded-lg text-sm font-medium transition-colors duration-150"
              :class="cellClass(day)"
              :disabled="!day"
              @click="pick(day)"
            >
              {{ day ? day.getDate() : '' }}
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
