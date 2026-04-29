<script setup>
import { computed } from 'vue';
import { formatDDMMYYYYSlash, parseSharePointDate } from '../utils/date';

const props = defineProps({
  master: { type: Object, required: true },
  details: { type: Array, default: () => [] }
});

const fullName = computed(() => {
  const g = props.master?.givenName?.trim() || '';
  const s = props.master?.surname?.trim() || '';
  return [g, s].filter(Boolean).join(' ') || '—';
});

const datePrint = computed(() => {
  const d = parseSharePointDate(props.master?.daterequest);
  return d ? formatDDMMYYYYSlash(d) : '—';
});

const firstLine = computed(() => props.details[0] ?? null);

function formatAmount(val) {
  if (val == null || val === '') return '—';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
</script>

<template>
  <div class="expense-print-preview">
    <h1 class="expense-print-preview__title">แบบฟอร์มเบิกค่าใช้จ่าย</h1>

    <div class="expense-print-preview__grid">
      <div class="expense-print-preview__cell">
        <span class="expense-print-preview__label">EmployeeId</span>
        <span class="expense-print-preview__value">{{ master.EmployeeId ?? '—' }}</span>
      </div>
      <div class="expense-print-preview__cell">
        <span class="expense-print-preview__label">Full Name</span>
        <span class="expense-print-preview__value">{{ fullName }}</span>
      </div>
      <div class="expense-print-preview__cell">
        <span class="expense-print-preview__label">mail</span>
        <span class="expense-print-preview__value">{{ master.mail ?? '—' }}</span>
      </div>

      <div class="expense-print-preview__cell">
        <span class="expense-print-preview__label">daterequest</span>
        <span class="expense-print-preview__value">{{ datePrint }}</span>
      </div>
      <div class="expense-print-preview__cell">
        <span class="expense-print-preview__label">reimbursementtype</span>
        <span class="expense-print-preview__value">{{
          firstLine?.reimbursementtype ?? '—'
        }}</span>
      </div>
      <div class="expense-print-preview__cell">
        <span class="expense-print-preview__label">paymentcode</span>
        <span class="expense-print-preview__value">{{ firstLine?.paymentcode ?? '—' }}</span>
      </div>

      <div class="expense-print-preview__cell expense-print-preview__cell--span3">
        <span class="expense-print-preview__label">requirementDetails</span>
        <span class="expense-print-preview__value expense-print-preview__value--block">{{
          master.requirementDetails ?? '—'
        }}</span>
      </div>
    </div>

    <table class="expense-print-preview__table">
      <thead>
        <tr>
          <th>reimbursementtype</th>
          <th>paymentcode</th>
          <th class="expense-print-preview__amount-head">amount</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(d, i) in details" :key="d.Id ?? i">
          <td>{{ d.reimbursementtype ?? '—' }}</td>
          <td>{{ d.paymentcode ?? '—' }}</td>
          <td
            class="expense-print-preview__amount"
            :class="{ 'expense-print-preview__amount--negative': Number(d.amount) < 0 }"
          >
            {{ formatAmount(d.amount) }}
          </td>
        </tr>
        <tr v-if="!details.length">
          <td colspan="3" class="expense-print-preview__empty">No lines</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.expense-print-preview {
  box-sizing: border-box;
  width: 100%;
  max-width: 210mm;
  min-height: 260mm;
  margin: 0 auto;
  padding: 12mm 14mm;
  background: #fff;
  color: #212121;
  font-size: 11pt;
  line-height: 1.4;
}

.expense-print-preview__title {
  margin: 0 0 16px;
  font-size: 16pt;
  font-weight: 700;
  text-align: center;
  letter-spacing: 0.02em;
}

.expense-print-preview__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px 16px;
  margin-bottom: 18px;
}

.expense-print-preview__cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  background: #fafafa;
}

.expense-print-preview__cell--span3 {
  grid-column: 1 / -1;
}

.expense-print-preview__label {
  font-size: 8pt;
  color: #757575;
  text-transform: none;
}

.expense-print-preview__value {
  font-weight: 600;
  color: #424242;
}

.expense-print-preview__value--block {
  white-space: pre-wrap;
  font-weight: 500;
}

.expense-print-preview__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10pt;
}

.expense-print-preview__table th,
.expense-print-preview__table td {
  border: 1px solid #bdbdbd;
  padding: 8px 10px;
  text-align: left;
  vertical-align: top;
}

.expense-print-preview__table thead th {
  background: #eeeeee;
  font-weight: 700;
  color: #424242;
}

.expense-print-preview__amount-head,
.expense-print-preview__amount {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.expense-print-preview__amount--negative {
  color: #b91c1c;
  font-weight: 700;
}

.expense-print-preview__empty {
  text-align: center;
  color: #757575;
  font-style: italic;
}
</style>
