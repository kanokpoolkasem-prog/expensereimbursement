<script setup>
import { computed, inject, nextTick, ref, watch } from 'vue';
import {
  MDBModal,
  MDBModalHeader,
  MDBModalTitle,
  MDBModalBody,
  MDBModalFooter,
  MDBBtn
} from 'mdb-vue-ui-kit';
import ExpensePrintPreview from './ExpensePrintPreview.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import {
  getAttachmentFileHref,
  getAttachments,
  getDetailItemsByMasterId,
  getMasterItemById,
  updateMasterStatus
} from '../services/spService';
import { formatDDMMYYYY, parseSharePointDate } from '../utils/date';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  recordId: { type: [Number, String, null], default: null },
  mode: { type: String, default: 'view' }
});

const emit = defineEmits(['update:modelValue', 'updated']);

const toast = inject('toast');

const busy = ref(false);
const actionBusy = ref(false);
const master = ref(null);
const details = ref([]);
const attachments = ref([]);
const showPreview = ref(false);
const showApproveConfirm = ref(false);
const showRejectConfirm = ref(false);

async function loadRecord() {
  if (!props.recordId) return;
  busy.value = true;
  try {
    master.value = await getMasterItemById(Number(props.recordId));
    details.value = await getDetailItemsByMasterId(Number(props.recordId));
    attachments.value = await getAttachments(Number(props.recordId));
  } catch (e) {
    toast?.show(e?.message || 'Failed to load record', 'error');
  } finally {
    busy.value = false;
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) {
      showPreview.value = false;
      return;
    }
    if (!props.recordId) return;
    await loadRecord();
  }
);

function close() {
  emit('update:modelValue', false);
}

function displayDate(val) {
  const d = parseSharePointDate(val);
  return d ? formatDDMMYYYY(d) : '';
}

function formatCurrency(val) {
  if (val == null || val === '') return '—';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function attachmentHref(file) {
  return getAttachmentFileHref(file.serverRelativeUrl);
}

function handlePrint() {
  if (!master.value) return;
  nextTick(() => {
    window.print();
  });
}

function handlePreview() {
  if (!master.value) return;
  showPreview.value = true;
}

function handleApprove() {
  if (!master.value) return;
  showApproveConfirm.value = true;
}

function handleReject() {
  if (!master.value) return;
  showRejectConfirm.value = true;
}

async function confirmApprove() {
  if (!master.value) return;
  const id = Number(master.value.Id ?? master.value.ID);
  actionBusy.value = true;
  try {
    await updateMasterStatus(id, 'Approved');
    toast?.show('Status updated to Approved.', 'success');
    showApproveConfirm.value = false;
    await loadRecord();
    emit('updated');
  } catch (e) {
    toast?.show(e?.message || 'Approve failed', 'error');
  } finally {
    actionBusy.value = false;
  }
}

async function confirmReject() {
  if (!master.value) return;
  const id = Number(master.value.Id ?? master.value.ID);
  actionBusy.value = true;
  try {
    await updateMasterStatus(id, 'Rejected');
    toast?.show('Status updated to Rejected.', 'success');
    showRejectConfirm.value = false;
    await loadRecord();
    emit('updated');
  } catch (e) {
    toast?.show(e?.message || 'Reject failed', 'error');
  } finally {
    actionBusy.value = false;
  }
}

const modalTitle = computed(() =>
  props.mode === 'approver' ? 'View For Approver' : 'View expense request'
);

const isApprover = computed(() => props.mode === 'approver');
</script>

<template>
  <ConfirmDialog
    v-model="showApproveConfirm"
    title="Approve"
    message="Are you sure to approve this item?"
    confirm-label="Yes"
    cancel-label="No"
    :busy="actionBusy"
    @confirm="confirmApprove"
  />
  <ConfirmDialog
    v-model="showRejectConfirm"
    title="Reject"
    message="Are you sure to reject this item?"
    confirm-label="Yes"
    cancel-label="No"
    :busy="actionBusy"
    danger
    @confirm="confirmReject"
  />

  <!-- Offscreen duplicate for print-only (same data as preview) -->
  <div
    v-if="master"
    id="expense-reimbursement-print"
    class="view-exp-print-root"
    aria-hidden="true"
  >
    <ExpensePrintPreview :master="master" :details="details" />
  </div>

  <MDBModal
    v-model="showPreview"
    tabindex="-1"
    labelledby="previewExpTitle"
    scrollable
    centered
    dialog-classes="view-exp-modal-dialog"
  >
    <div class="view-exp-modal-card">
      <MDBModalHeader class="view-exp-modal-header border-b border-gray-200">
        <MDBModalTitle id="previewExpTitle">Preview</MDBModalTitle>
      </MDBModalHeader>
      <MDBModalBody class="view-exp-modal-body bg-slate-50/80">
        <div class="view-exp-preview-wrap">
          <ExpensePrintPreview v-if="master" :master="master" :details="details" />
        </div>
      </MDBModalBody>
      <MDBModalFooter class="view-exp-modal-footer border-t border-gray-200">
        <MDBBtn color="secondary" @click="showPreview = false">Close</MDBBtn>
        <MDBBtn
          outline="primary"
          color="secondary"
          class="view-exp-action-btn view-exp-action-btn--secondary"
          @click="handlePrint"
        >
          Print Form
        </MDBBtn>
      </MDBModalFooter>
    </div>
  </MDBModal>

  <MDBModal
    :model-value="modelValue"
    tabindex="-1"
    labelledby="viewExpTitle"
    scrollable
    centered
    dialog-classes="view-exp-modal-dialog"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="view-exp-modal-card">
      <MDBModalHeader
        class="view-exp-modal-header border-b border-gray-200 w-100 d-flex flex-wrap align-items-center justify-content-between gap-2"
      >
        <MDBModalTitle id="viewExpTitle" class="view-exp-modal-title mb-0">{{
          modalTitle
        }}</MDBModalTitle>
        <div class="view-exp-header-actions no-print">
          <MDBBtn
            v-if="!isApprover"
            color="primary"
            class="view-exp-action-btn"
            :disabled="busy || !master || actionBusy"
            @click="handlePreview"
          >
            Preview
          </MDBBtn>
          <MDBBtn
            v-if="isApprover"
            color="success"
            class="view-exp-action-btn view-exp-action-btn--approve"
            :disabled="busy || !master || actionBusy"
            @click="handleApprove"
          >
            Approval
          </MDBBtn>
          <MDBBtn
            v-if="isApprover"
            color="danger"
            class="view-exp-action-btn view-exp-action-btn--reject"
            :disabled="busy || !master || actionBusy"
            @click="handleReject"
          >
            Reject
          </MDBBtn>
          <MDBBtn
            outline="primary"
            color="secondary"
            class="view-exp-action-btn view-exp-action-btn--secondary"
            :disabled="busy || !master || actionBusy"
            @click="handlePrint"
          >
            Print Form
          </MDBBtn>
        </div>
      </MDBModalHeader>
      <MDBModalBody class="view-exp-modal-body">
        <div v-if="busy" class="view-exp-loading">Loading…</div>
        <div v-else-if="master" class="view-exp-sections">
          <section class="view-exp-section">
            <h3 class="view-exp-section-title">User Info</h3>

            <!-- View: Row1 EmployeeId + Full Name; Row2 mail + daterequest; Row3 requirement; Row4 Approver -->
            <div v-if="!isApprover" class="view-exp-user-grid view-exp-user-grid--view">
              <div class="view-exp-field">
                <span class="view-exp-label">EmployeeId</span>
                <span class="view-exp-value">{{ master.EmployeeId ?? '—' }}</span>
              </div>
              <div class="view-exp-field">
                <span class="view-exp-label">Full Name</span>
                <span class="view-exp-value">{{
                  [master.givenName, master.surname].filter(Boolean).join(' ') || '—'
                }}</span>
              </div>
              <div class="view-exp-field">
                <span class="view-exp-label">mail</span>
                <span class="view-exp-value">{{ master.mail ?? '—' }}</span>
              </div>
              <div class="view-exp-field">
                <span class="view-exp-label">daterequest</span>
                <span class="view-exp-value">{{ displayDate(master.daterequest) }}</span>
              </div>
              <div class="view-exp-field view-exp-field--full">
                <span class="view-exp-label">requirementDetails</span>
                <span class="view-exp-value view-exp-value--multiline">{{
                  master.requirementDetails ?? '—'
                }}</span>
              </div>
              <div class="view-exp-field">
                <span class="view-exp-label">Approver</span>
                <span class="view-exp-value">{{
                  master.Approver?.title || master.Approver?.email || '—'
                }}</span>
              </div>
            </div>

            <!-- Approver: Row1 EmployeeId, Full Name, daterequest; Row2 mail; Row3 requirement; Row4 Approver -->
            <div v-else class="view-exp-user-grid view-exp-user-grid--approver">
              <div class="view-exp-field">
                <span class="view-exp-label">EmployeeId</span>
                <span class="view-exp-value">{{ master.EmployeeId ?? '—' }}</span>
              </div>
              <div class="view-exp-field">
                <span class="view-exp-label">Full Name</span>
                <span class="view-exp-value">{{
                  [master.givenName, master.surname].filter(Boolean).join(' ') || '—'
                }}</span>
              </div>
              <div class="view-exp-field">
                <span class="view-exp-label">daterequest</span>
                <span class="view-exp-value">{{ displayDate(master.daterequest) }}</span>
              </div>
              <div class="view-exp-field view-exp-field--full">
                <span class="view-exp-label">mail</span>
                <span class="view-exp-value">{{ master.mail ?? '—' }}</span>
              </div>
              <div class="view-exp-field view-exp-field--full">
                <span class="view-exp-label">requirementDetails</span>
                <span class="view-exp-value view-exp-value--multiline">{{
                  master.requirementDetails ?? '—'
                }}</span>
              </div>
              <div class="view-exp-field">
                <span class="view-exp-label">Approver</span>
                <span class="view-exp-value">{{
                  master.Approver?.title || master.Approver?.email || '—'
                }}</span>
              </div>
            </div>
          </section>

          <section class="view-exp-section">
            <h3 class="view-exp-section-title">แนบไฟล์</h3>
            <div class="view-exp-table-wrap">
              <table class="view-exp-table">
                <thead>
                  <tr>
                    <th>File Name</th>
                    <th>Uploaded Date</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(f, i) in attachments" :key="`${f.fileName}-${i}`">
                    <td>
                      <a
                        v-if="attachmentHref(f)"
                        class="text-[#2e7d32] underline hover:text-[#1b5e20]"
                        :href="attachmentHref(f)"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {{ f.fileName }}
                      </a>
                      <span v-else>{{ f.fileName }}</span>
                    </td>
                    <td>{{ displayDate(f.timeLastModified) || f.timeLastModified || '—' }}</td>
                  </tr>
                  <tr v-if="!attachments.length">
                    <td colspan="2" class="view-exp-table-empty">No attachments</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="view-exp-section">
            <h3 class="view-exp-section-title">จำนวนเงินที่เบิก</h3>
            <div class="view-exp-table-wrap">
              <table class="view-exp-table">
                <thead>
                  <tr>
                    <th>reimbursementtype</th>
                    <th>paymentcode</th>
                    <th class="view-exp-th-amount">amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(d, i) in details" :key="d.Id ?? i">
                    <td>{{ d.reimbursementtype ?? '—' }}</td>
                    <td>{{ d.paymentcode ?? '—' }}</td>
                    <td
                      class="view-exp-td-amount"
                      :class="{ 'text-red-600': Number(d.amount) < 0 }"
                    >
                      {{ formatCurrency(d.amount) }}
                    </td>
                  </tr>
                  <tr v-if="!details.length">
                    <td colspan="3" class="view-exp-table-empty">No lines</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </MDBModalBody>
      <MDBModalFooter class="view-exp-modal-footer border-t border-gray-200 no-print">
        <MDBBtn color="secondary" :disabled="actionBusy" @click="close">Close</MDBBtn>
      </MDBModalFooter>
    </div>
  </MDBModal>
</template>

<style scoped>
.view-exp-modal-dialog {
  max-width: 875px;
  width: calc(100% - 2rem);
}

.view-exp-modal-card :deep(.modal-content) {
  border-radius: 12px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.12), 0 2px 12px rgba(0, 0, 0, 0.06);
  border: none;
  overflow: hidden;
}

.view-exp-modal-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 16px;
}

.view-exp-modal-title {
  margin: 0;
  flex: 1;
  min-width: 0;
}

.view-exp-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.view-exp-action-btn:hover:not(:disabled) {
  background: #d9e9cf !important;
  color: #616161 !important;
  border-color: #b6ceb4 !important;
}

.view-exp-action-btn--secondary:hover:not(:disabled) {
  background: #d9e9cf !important;
  color: #616161 !important;
}

.view-exp-action-btn--approve:hover:not(:disabled) {
  background: #96f285 !important;
  color: #2c3e50 !important;
  border-color: #7bc96a !important;
}

.view-exp-action-btn--reject:hover:not(:disabled) {
  background: #f28585 !important;
  color: #2c3e50 !important;
  border-color: #e85c5c !important;
}

.view-exp-modal-body {
  padding: 24px;
  background: #fff;
}

.view-exp-preview-wrap {
  max-height: min(70vh, 900px);
  overflow: auto;
  padding: 8px;
}

.view-exp-preview-wrap :deep(.expense-print-preview) {
  min-height: auto;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
}

.view-exp-loading {
  padding: 2.5rem;
  text-align: center;
  font-size: 0.875rem;
  color: #616161;
}

.view-exp-sections {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.view-exp-section {
  margin: 0;
}

.view-exp-section-title {
  margin: 0 0 12px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #616161;
}

.view-exp-user-grid {
  display: grid;
  gap: 12px;
}

.view-exp-user-grid--view {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.view-exp-user-grid--approver {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

@media (max-width: 640px) {
  .view-exp-user-grid--approver {
    grid-template-columns: 1fr;
  }
}

.view-exp-field {
  padding: 12px;
  border-radius: 8px;
  background: #f8f9fa;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.view-exp-field--full {
  grid-column: 1 / -1;
}

.view-exp-label {
  font-size: 0.75rem;
  color: #757575;
}

.view-exp-value {
  font-size: 0.9375rem;
  font-weight: 600;
  color: #424242;
}

.view-exp-value--multiline {
  font-weight: 600;
  white-space: pre-wrap;
}

.view-exp-table-wrap {
  width: 100%;
  overflow-x: auto;
  border-radius: 8px;
  border: 1px solid #e8e8e8;
  background: #fff;
}

.view-exp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.view-exp-table th,
.view-exp-table td {
  padding: 10px 12px;
  border-bottom: 1px solid #eeeeee;
}

.view-exp-table thead th {
  background: #eeeeee;
  font-weight: 700;
  color: #424242;
  text-align: left;
}

.view-exp-th-amount,
.view-exp-td-amount {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.view-exp-table tbody tr:last-child td {
  border-bottom: none;
}

.view-exp-table-empty {
  text-align: center;
  color: #757575;
  padding: 1.25rem !important;
}

.view-exp-modal-footer {
  padding: 16px 24px;
}

.view-exp-print-root {
  position: fixed;
  left: -9999px;
  top: 0;
  width: 210mm;
  z-index: -1;
  pointer-events: none;
}
</style>

<style>
/* Print: only A4 form; hide app chrome, modals, buttons */
@media print {
  @page {
    size: A4;
    margin: 12mm;
  }

  body {
    background: #fff !important;
  }

  body * {
    visibility: hidden;
  }

  #expense-reimbursement-print,
  #expense-reimbursement-print * {
    visibility: visible;
  }

  #expense-reimbursement-print {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    max-width: none;
    height: auto;
    overflow: visible;
    clip: auto;
    z-index: 9999;
    pointer-events: auto;
  }

  #expense-reimbursement-print .expense-print-preview {
    box-shadow: none !important;
    min-height: auto;
    padding: 0;
    max-width: none;
  }
}
</style>
