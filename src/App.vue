<script setup>
import { RouterView } from 'vue-router';
import { provide } from 'vue';
import AppHeader from './components/AppHeader.vue';
import { useToast } from './composables/useToast';

const toast = useToast();
provide('toast', toast);
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <AppHeader />
    <main class="flex-1">
      <RouterView />
    </main>

    <transition name="fade">
      <div
        v-if="toast.visible.value"
        class="fixed bottom-6 right-6 z-[2000] max-w-sm rounded-lg px-4 py-3 text-sm shadow-lg"
        :class="
          toast.variant.value === 'success'
            ? 'bg-emerald-700 text-white'
            : 'bg-red-600 text-white'
        "
        role="status"
      >
        {{ toast.message.value }}
      </div>
    </transition>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
