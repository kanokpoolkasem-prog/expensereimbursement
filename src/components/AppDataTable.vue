<script setup>
import { formatDDMMYYYY, parseSharePointDate } from '../utils/date';

defineProps({
  rows: { type: Array, default: () => [] },
  selectedId: { type: [Number, String, null], default: null },
  sortKey: { type: String, default: 'Id' },
  sortDir: { type: String, default: 'desc' },
  loading: { type: Boolean, default: false }
});

const emit = defineEmits(['select', 'sort']);

const columns = [
  { key: 'EmployeeId', label: 'รหัสพนักงาน' },
  { key: 'givenName', label: 'ชื่อ' },
  { key: 'surname', label: 'นามสกุล' },
  { key: 'daterequest', label: 'วันที่ร้องขอ' },
  { key: 'requirementDetails', label: 'รายละเอียด' },
  { key: 'Status', label: 'สถานะ' }
];

function statusClass(status) {
  const t = String(status ?? '').toLowerCase();
  if (t.includes('reject')) return 'text-[#f28585] font-medium';
  if (t.includes('approv')) return 'text-[#96f285] font-medium';
  return 'text-[#616161]';
}

function displayDate(val) {
  const d = parseSharePointDate(val);
  return d ? formatDDMMYYYY(d) : '';
}

function headerIcon(key, sortKey, sortDir) {
  if (sortKey !== key) return '↕';
  return sortDir === 'asc' ? '↑' : '↓';
}

function rowKey(row) {
  return row.Id ?? row.ID;
}
</script>

<template>
  <div class="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
    <div v-if="loading" class="flex items-center justify-center py-16 text-[#616161]">
      <div class="flex flex-col items-center gap-3">
        <div
          class="h-10 w-10 animate-spin rounded-full border-2 border-[#b6ceb4] border-t-transparent"
        />
        <span class="text-sm">Loading…</span>
      </div>
    </div>

    <table v-else class="min-w-full border-collapse text-left text-sm">
      <thead>
        <tr class="bg-gray-100 text-[#616161]">
          <th
            v-for="col in columns"
            :key="col.key"
            class="cursor-pointer whitespace-nowrap px-3 py-3 font-semibold transition hover:bg-[#e8f0e4] md:px-4"
            scope="col"
            @click="emit('sort', col.key)"
          >
            <span class="inline-flex items-center gap-1">
              {{ col.label }}
              <span class="text-xs opacity-70">{{
                headerIcon(col.key, sortKey, sortDir)
              }}</span>
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, idx) in rows"
          :key="rowKey(row)"
          class="cursor-pointer transition duration-200 hover:brightness-[0.98]"
          :class="[
            idx % 2 === 0 ? 'bg-[#f0f0f0]' : 'bg-[#d9e9cf]',
            selectedId === rowKey(row) ? '!bg-[#b6ceb4]' : ''
          ]"
          @click="emit('select', row)"
        >
          <td class="max-w-[10rem] truncate px-3 py-2.5 md:px-4">
            {{ row.EmployeeId ?? '' }}
          </td>
          <td class="max-w-[10rem] truncate px-3 py-2.5 md:px-4">
            {{ row.givenName ?? '' }}
          </td>
          <td class="max-w-[10rem] truncate px-3 py-2.5 md:px-4">
            {{ row.surname ?? '' }}
          </td>
          <td class="whitespace-nowrap px-3 py-2.5 md:px-4">
            {{ displayDate(row.daterequest) }}
          </td>
          <td class="max-w-[20rem] truncate px-3 py-2.5 md:px-4">
            {{ row.requirementDetails ?? '' }}
          </td>
          <td class="whitespace-nowrap px-3 py-2.5 md:px-4">
            <span :class="statusClass(row.Status)">{{ row.Status ?? '—' }}</span>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="columns.length" class="px-4 py-8 text-center text-gray-500">
            No records
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
