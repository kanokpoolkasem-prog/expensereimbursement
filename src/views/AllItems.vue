<script setup>
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue';
import AppDataTable from '../components/AppDataTable.vue';
import AppPagination from '../components/AppPagination.vue';
import ExpenseFormModal from '../components/ExpenseFormModal.vue';
import ViewExpenseModal from '../components/ViewExpenseModal.vue';
import {
  buildApproverFilter,
  buildCurrentUserFilter,
  deleteMasterWithDetails,
  getAllDetailItems,
  getMasterItems
} from '../services/spService';
import { fetchCurrentUser, fetchUserProfile } from '../services/profileService';
import { formatDDMMYYYY, parseSharePointDate } from '../utils/date';
import { expenseSearchQuery } from '../state/expenseSearch';

const toast = inject('toast');

const rawItems = ref([]);
const sortKey = ref('Id');
const sortDir = ref('desc');
const page = ref(1);
const pageSize = ref(10);
const selectedId = ref(null);
const authorFilter = ref('');
const approverFilter = ref('');
const currentUserId = ref(0);
const currentUserProfile = ref(null);
const activeTab = ref('requests');
const tabLoading = ref(false);
const tabCache = ref({
  requests: null,
  approvals: null
});

const showNew = ref(false);
const showEdit = ref(false);
const showView = ref(false);
const showViewForApprover = ref(false);
const busyAction = ref(false);

function rowId(row) {
  return row.Id ?? row.ID;
}

const filtered = computed(() => {
  let rows = rawItems.value.slice();
  const q = expenseSearchQuery.value.trim();
  if (q.length >= 2) {
    rows = rows.filter((r) => matchesLike(r, q));
  }
  return rows;
});

function matchesLike(row, q) {
  const dateStr = formatDDMMYYYY(parseSharePointDate(row.daterequest) || null) || '';
  const hay = [
    row.EmployeeId,
    row.givenName,
    row.surname,
    row.mail,
    row.requirementDetails,
    row.Status,
    row.Approver?.title,
    row.Approver?.email,
    dateStr
  ]
    .map((x) => (x == null ? '' : String(x)).toLowerCase());
  const needle = q.toLowerCase();
  return hay.some((h) => h.includes(needle));
}

const sorted = computed(() => {
  const rows = filtered.value.slice();
  const key = sortKey.value;
  const dir = sortDir.value === 'asc' ? 1 : -1;
  rows.sort((a, b) => compareRows(a, b, key) * dir);
  return rows;
});

function compareRows(a, b, key) {
  const va = cellValue(a, key);
  const vb = cellValue(b, key);
  if (va < vb) return -1;
  if (va > vb) return 1;
  return 0;
}

function cellValue(row, key) {
  if (key === 'daterequest') {
    const d = parseSharePointDate(row.daterequest);
    return d ? d.getTime() : 0;
  }
  const v = row[key];
  if (v == null) return '';
  if (typeof v === 'number') return v;
  return String(v).toLowerCase();
}

const totalFiltered = computed(() => sorted.value.length);

const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return sorted.value.slice(start, start + pageSize.value);
});

watch([expenseSearchQuery, sortKey, sortDir, pageSize], () => {
  page.value = 1;
});

watch(totalFiltered, (t) => {
  const maxPage = Math.max(1, Math.ceil(t / pageSize.value) || 1);
  if (page.value > maxPage) page.value = maxPage;
});

async function loadItems() {
  tabLoading.value = true;
  try {
    if (!currentUserId.value) {
      const [current, profile] = await Promise.all([fetchCurrentUser(), fetchUserProfile()]);
      currentUserId.value = Number(current?.id || 0);
      currentUserProfile.value = profile || null;
      if (currentUserId.value > 0) {
        authorFilter.value = buildCurrentUserFilter(currentUserId.value);
        approverFilter.value = buildApproverFilter(currentUserId.value);
      }
    }
    const filter = activeTab.value === 'requests' ? authorFilter.value : approverFilter.value;
    const rows = await getMasterItems({
      orderBy: 'Id desc',
      filter,
      top: 5000,
      skip: 0
    });
    tabCache.value[activeTab.value] = rows;
    rawItems.value = rows;
    selectedId.value = null;
  } catch (e) {
    toast?.show(e?.message || 'Failed to load items', 'error');
  } finally {
    tabLoading.value = false;
  }
}

onMounted(() => {
  loadItems();
  window.addEventListener('expense-export', handleExportEvent);
});

onUnmounted(() => {
  window.removeEventListener('expense-export', handleExportEvent);
});

function handleExportEvent() {
  exportCsv();
}

function onSort(key) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortDir.value = 'asc';
  }
}

async function switchTab(tab) {
  if (activeTab.value === tab) return;
  activeTab.value = tab;
  page.value = 1;
  selectedId.value = null;
  const cached = tabCache.value[tab];
  if (Array.isArray(cached)) {
    rawItems.value = cached;
    return;
  }
  await loadItems();
}

function onSelectRow(row) {
  selectedId.value = rowId(row);
}

async function exportCsv() {
  busyAction.value = true;
  try {
    const masters = sorted.value;
    const details = await getAllDetailItems(5000);
    const byMaster = new Map();
    for (const d of details) {
      const mid = Number(d.expensereimbursementid);
      if (!byMaster.has(mid)) byMaster.set(mid, []);
      byMaster.get(mid).push(d);
    }
    const lines = [
      [
        'HeaderId',
        'EmployeeId',
        'givenName',
        'surname',
        'mail',
        'daterequest',
        'requirementDetails',
        'Status',
        'Approver',
        'reimbursementtype',
        'paymentcode',
        'amount'
      ].join(',')
    ];
    for (const m of masters) {
      const id = rowId(m);
      const ds = byMaster.get(Number(id)) || [];
      const base = [
        id,
        csvEscape(m.EmployeeId),
        csvEscape(m.givenName),
        csvEscape(m.surname),
        csvEscape(m.mail),
        csvEscape(formatDDMMYYYY(parseSharePointDate(m.daterequest) || null)),
        csvEscape(m.requirementDetails),
        csvEscape(m.Status),
        csvEscape(m.Approver?.title || m.Approver?.email || '')
      ];
      if (!ds.length) {
        lines.push([...base, '', '', ''].join(','));
      } else {
        for (const d of ds) {
          lines.push(
            [
              ...base,
              csvEscape(d.reimbursementtype),
              csvEscape(d.paymentcode),
              csvEscape(d.amount)
            ].join(',')
          );
        }
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `expense-reimbursement-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast?.show('Export started.', 'success');
  } catch (e) {
    toast?.show(e?.message || 'Export failed', 'error');
  } finally {
    busyAction.value = false;
  }
}

function csvEscape(s) {
  if (s == null) return '';
  const t = String(s);
  if (/[",\n]/.test(t)) return `"${t.replace(/"/g, '""')}"`;
  return t;
}

function openNew() {
  showNew.value = true;
}

function openEdit() {
  if (selectedId.value == null) {
    toast?.show('กรุณาเลือกรายการก่อน..', 'error');
    return;
  }
  showEdit.value = true;
}

function openView() {
  if (selectedId.value == null) {
    toast?.show('กรุณาเลือกรายการก่อน..', 'error');
    return;
  }
  showView.value = true;
}

function openViewForApprover() {
  if (selectedId.value == null) {
    toast?.show('กรุณาเลือกรายการก่อน..', 'error');
    return;
  }
  showViewForApprover.value = true;
}

async function removeSelected() {
  if (selectedId.value == null) {
    toast?.show('กรุณาเลือกรายการก่อน..', 'error');
    return;
  }
  if (!window.confirm('Delete this expense request and its lines?')) return;
  busyAction.value = true;
  try {
    await deleteMasterWithDetails(Number(selectedId.value));
    toast?.show('Deleted.', 'success');
    selectedId.value = null;
    tabCache.value = { requests: null, approvals: null };
    await loadItems();
  } catch (e) {
    toast?.show(e?.message || 'Delete failed', 'error');
  } finally {
    busyAction.value = false;
  }
}

function afterSaved() {
  tabCache.value = { requests: null, approvals: null };
  loadItems();
}
</script>

<template>
  <div>
    <div class="mx-auto max-w-7xl px-3 py-4 md:px-6">
      <div class="mb-3 row-two-layout">
        <div class="tab-container">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: activeTab === 'requests' }"
            @click="switchTab('requests')"
          >
            คำขอของฉัน
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: activeTab === 'approvals' }"
            @click="switchTab('approvals')"
          >
            รอการอนุมัติ
          </button>
        </div>
        <div class="action-container">
          <button
            v-if="activeTab === 'requests'"
            type="button"
            class="btn-toolbar"
            :disabled="busyAction"
            @click="openNew"
          >
            เพิ่มรายการ
          </button>
          <button
            v-if="activeTab === 'requests'"
            type="button"
            class="btn-toolbar"
            :disabled="busyAction"
            @click="openEdit"
          >
            แก้ไขรายการ
          </button>
          <button
            v-if="activeTab === 'requests'"
            type="button"
            class="btn-toolbar btn-delete"
            :disabled="busyAction"
            @click="removeSelected"
          >
            ลบรายการ
          </button>
          <button
            v-if="activeTab === 'requests'"
            type="button"
            class="btn-toolbar"
            :disabled="busyAction"
            @click="openView"
          >
            แสดงรายการ
          </button>
          <button
            v-if="activeTab === 'approvals'"
            type="button"
            class="btn-toolbar"
            :disabled="busyAction"
            @click="openViewForApprover"
          >
            View For Approver
          </button>
        </div>
      </div>

      <div class="mt-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-gray-100 md:p-4">
        <AppDataTable
          :rows="pageRows"
          :selected-id="selectedId"
          :sort-key="sortKey"
          :sort-dir="sortDir"
          :loading="tabLoading"
          @select="onSelectRow"
          @sort="onSort"
        />
        <AppPagination
          v-model:page="page"
          v-model:page-size="pageSize"
          :total="totalFiltered"
        />
      </div>

      <ExpenseFormModal
        v-model="showNew"
        mode="new"
        @saved="afterSaved"
      />
      <ExpenseFormModal
        v-model="showEdit"
        mode="edit"
        :record-id="selectedId"
        @saved="afterSaved"
      />
      <ViewExpenseModal v-model="showView" :record-id="selectedId" @updated="afterSaved" />
      <ViewExpenseModal
        v-model="showViewForApprover"
        :record-id="selectedId"
        mode="approver"
        @updated="afterSaved"
      />
    </div>
  </div>
</template>

<style scoped>
.row-two-layout {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tab-container {
  display: inline-flex;
  gap: 10px;
  background: #ececec;
  padding: 7px;
  border-radius: 999px;
}

.tab-btn {
  border: 0;
  border-radius: 14px;
  padding: 0.45rem 0.95rem;
  background: #e0e0e0;
  color: #616161;
  font-size: 0.875rem;
  transition: all 0.3s ease;
}

.tab-btn:hover {
  background: #d2d2d2;
}

.tab-btn.active {
  background: #b6ceb4;
  color: #2c3e50;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.14);
  transform: translateY(-1px);
}

.action-container {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  background: #ececec;
  padding: 7px;
  border-radius: 999px;
}
</style>
