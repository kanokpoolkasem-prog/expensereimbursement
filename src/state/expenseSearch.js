import { ref } from 'vue';

/** Shared search query for the All Items page (length ≥ 2 triggers client-side LIKE filter). */
export const expenseSearchQuery = ref('');
