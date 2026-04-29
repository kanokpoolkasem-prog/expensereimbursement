<script setup>
import { computed } from 'vue';

const props = defineProps({
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 10 },
  total: { type: Number, default: 0 },
  windowSize: { type: Number, default: 5 }
});

const emit = defineEmits(['update:page', 'update:pageSize']);

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize) || 1));

const pages = computed(() => {
  const tp = totalPages.value;
  const cur = props.page;
  const win = props.windowSize;
  if (tp <= win + 2) {
    return Array.from({ length: tp }, (_, i) => i + 1);
  }
  const items = [];
  items.push(1);
  let start = Math.max(2, cur - Math.floor(win / 2));
  let end = Math.min(tp - 1, start + win - 1);
  start = Math.max(2, end - win + 1);
  if (start > 2) items.push('ellipsis-start');
  for (let p = start; p <= end; p++) items.push(p);
  if (end < tp - 1) items.push('ellipsis-end');
  if (tp > 1) items.push(tp);
  return items;
});

const canPrev = computed(() => props.page > 1);
const canNext = computed(() => props.page < totalPages.value);

function go(p) {
  if (typeof p !== 'number') return;
  emit('update:page', p);
}

const pageOptions = computed(() =>
  Array.from({ length: totalPages.value }, (_, i) => i + 1)
);
</script>

<template>
  <div class="flex flex-col gap-3 border-t border-gray-200 bg-white px-3 py-3 text-[12px] sm:flex-row sm:items-center sm:justify-between md:px-4">
    <div class="flex flex-wrap items-center gap-1">
      <button
        type="button"
        class="page-btn"
        :disabled="!canPrev"
        @click="canPrev && go(page - 1)"
      >
        Prev
      </button>
      <template v-for="(item, idx) in pages" :key="`p-${idx}-${item}`">
        <span
          v-if="item === 'ellipsis-start' || item === 'ellipsis-end'"
          class="px-2 text-gray-400 select-none"
        >
          ...
        </span>
        <button
          v-else
          type="button"
          class="page-btn"
          :class="{ 'page-btn-active': item === page }"
          @click="go(item)"
        >
          {{ item }}
        </button>
      </template>
      <button
        type="button"
        class="page-btn"
        :disabled="!canNext"
        @click="canNext && go(page + 1)"
      >
        Next
      </button>
    </div>

    <div class="flex flex-wrap items-center justify-end gap-2 text-[#616161]">
      <span>Page</span>
      <select
        class="rounded-lg border border-gray-300 bg-white px-2 py-1 text-[12px] outline-none transition hover:border-gray-400"
        :value="page"
        @change="go(Number($event.target.value))"
      >
        <option v-for="n in pageOptions" :key="n" :value="n">{{ n }}</option>
      </select>
      <span>of {{ totalPages }}</span>
      <span class="hidden sm:inline">|</span>
      <label class="flex items-center gap-1">
        <span class="whitespace-nowrap">Rows</span>
        <select
          class="rounded-lg border border-gray-300 bg-white px-2 py-1 text-[12px]"
          :value="pageSize"
          @change="emit('update:pageSize', Number($event.target.value))"
        >
          <option :value="5">5</option>
          <option :value="10">10</option>
          <option :value="20">20</option>
        </select>
      </label>
    </div>
  </div>
</template>

<style scoped>
.page-btn {
  @apply min-w-[2rem] rounded-xl border border-gray-300 bg-white px-2 py-1 text-[12px] text-gray-700 transition duration-200;
}
.page-btn:hover:not(:disabled) {
  @apply shadow-sm;
}
.page-btn:active:not(:disabled) {
  transform: scale(0.96);
}
.page-btn:disabled {
  @apply cursor-not-allowed border-gray-200 text-gray-300;
}
.page-btn-active {
  background-color: #d9e9cf;
  color: #616161;
  border-color: #b6ceb4;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
}
</style>
