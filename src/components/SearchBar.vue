<script setup>
import { computed } from 'vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  /** strip: teal bar (#B6CEB4). mint: light green (#D9E9CF). */
  tone: { type: String, default: 'mint' }
});

const emit = defineEmits(['update:modelValue']);

const local = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
});

const barClass = computed(() =>
  props.tone === 'strip' ? 'bg-[#B6CEB4]' : 'bg-[#D9E9CF]'
);
</script>

<template>
  <div
    class="search-bar-wrap w-full py-2 sm:py-2.5 bg-[#ffffff]"
    :class="barClass"
    role="search"
    aria-label="Search expenses"
  >
    <div class="flex w-full justify-end ps-2 pe-0 sm:ps-3 sm:pe-1">
      <div class="relative w-full min-w-0 max-w-full sm:max-w-md md:max-w-lg lg:max-w-xl">
        <input
          v-model="local"
          type="search"
          aria-label="Search by Name"
          autocomplete="off"
          placeholder="Search by Name"
          class="search-input min-h-[2.75rem] w-full rounded-xl border border-gray-200/90 bg-white py-2.5 pl-4 pr-11 text-sm text-[#616161] shadow-sm outline-none transition-[box-shadow,border-color] duration-200 placeholder:text-[#616161]/50 sm:min-h-[2.875rem]"
        />
        <span
          class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#616161]/55"
          aria-hidden="true"
        >
          <svg class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path
              d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
            />
          </svg>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-input:focus {
  border-color: #7a9e72;
  box-shadow:
    0 0 0 3px rgba(122, 158, 114, 0.35),
    0 4px 14px rgba(0, 0, 0, 0.08);
}
</style>
