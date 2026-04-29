<script setup>
import { computed, inject, ref, watch } from 'vue';
import {
  MDBModal,
  MDBModalHeader,
  MDBModalTitle,
  MDBModalBody,
  MDBModalFooter,
  MDBBtn,
  MDBTextarea
} from 'mdb-vue-ui-kit';
import ExpenseDatePicker from './ExpenseDatePicker.vue';
import { fetchUserProfile } from '../services/profileService';
import {
  createMasterWithDetails,
  deleteAttachment,
  getAttachments,
  getDetailItemsByMasterId,
  getMasterItemById,
  getSiteUserByEmail,
  searchSiteUsers,
  uploadAttachment,
  updateMasterWithDetails
} from '../services/spService';
import { formatDDMMYYYY, parseSharePointDate, toSharePointDateString } from '../utils/date';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  mode: { type: String, default: 'new' },
  recordId: { type: [Number, String, null], default: null }
});

const emit = defineEmits(['update:modelValue', 'saved']);

const toast = inject('toast');

const busy = ref(false);
const loadingInitial = ref(false);
const employeeId = ref('');
const givenName = ref('');
const surname = ref('');
const mail = ref('');
const dateRequest = ref(new Date());
const requirementDetails = ref('');
const approverQuery = ref('');
const approverOptions = ref([]);
const approver = ref(null);
const approverLoading = ref(false);
const filePickerRef = ref(null);
const selectedFiles = ref([]);
const attachmentRows = ref([]);
const attachmentBusy = ref(false);
const uploaderDisplayName = ref('Current User');

const expenseRows = ref([
  { reimbursementtype: 'PayIn', paymentcode: '', amount: '' }
]);
const editingCell = ref({ row: -1, field: '' });
let approverSearchToken = 0;

const fullApproverLabel = computed(() => {
  if (!approver.value) return '';
  return approver.value.email
    ? `${approver.value.title} (${approver.value.email})`
    : approver.value.title;
});

function resetNew() {
  expenseRows.value = [{ reimbursementtype: 'PayIn', paymentcode: '', amount: '' }];
  requirementDetails.value = '';
  dateRequest.value = new Date();
  approver.value = null;
  approverQuery.value = '';
  approverOptions.value = [];
  selectedFiles.value = [];
  attachmentRows.value = [];
}

async function loadProfile() {
  const p = await fetchUserProfile();
  employeeId.value = p.employeeId;
  givenName.value = p.givenName;
  surname.value = p.surname;
  mail.value = p.mail;
  uploaderDisplayName.value =
    [p.givenName, p.surname].filter(Boolean).join(' ').trim() || p.mail || 'Current User';
  const managerEmail = p.raw?.Manager || p.raw?.ManagerEmail || '';
  if (managerEmail) {
    const manager = await getSiteUserByEmail(managerEmail);
    if (manager) {
      approver.value = manager;
      approverQuery.value = manager.email || manager.title;
    }
  }
}

async function loadEdit() {
  const id = Number(props.recordId);
  const master = await getMasterItemById(id);
  employeeId.value = master.EmployeeId ?? '';
  givenName.value = master.givenName ?? '';
  surname.value = master.surname ?? '';
  mail.value = master.mail ?? '';
  requirementDetails.value = master.requirementDetails ?? '';
  approver.value = master.Approver ?? null;
  approverQuery.value = master.Approver?.email || master.Approver?.title || '';
  const dr = parseSharePointDate(master.daterequest);
  dateRequest.value = dr || new Date();
  const details = await getDetailItemsByMasterId(id);
  expenseRows.value =
    details.length > 0
      ? details.map((d) => ({
          reimbursementtype: d.reimbursementtype || 'PayIn',
          paymentcode: String(d.paymentcode ?? ''),
          amount: d.amount != null ? String(d.amount) : ''
        }))
      : [{ reimbursementtype: 'PayIn', paymentcode: '', amount: '' }];
  attachmentRows.value = await getAttachments(id);
  selectedFiles.value = [];
  try {
    const p = await fetchUserProfile();
    uploaderDisplayName.value =
      [p.givenName, p.surname].filter(Boolean).join(' ').trim() || p.mail || 'Current User';
  } catch {
    uploaderDisplayName.value = 'Current User';
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    loadingInitial.value = true;
    try {
      if (props.mode === 'new') {
        resetNew();
        await loadProfile();
      } else if (props.mode === 'edit' && props.recordId) {
        await loadEdit();
      }
    } catch (e) {
      toast?.show(e?.message || 'Failed to load form', 'error');
    } finally {
      loadingInitial.value = false;
    }
  }
);

function close() {
  emit('update:modelValue', false);
}

watch(
  approverQuery,
  async (value) => {
    const term = String(value || '').trim();
    if (term.length < 2) {
      approverOptions.value = [];
      return;
    }
    const token = ++approverSearchToken;
    approverLoading.value = true;
    try {
      const users = await searchSiteUsers(term);
      if (token === approverSearchToken) {
        approverOptions.value = users;
      }
    } catch {
      if (token === approverSearchToken) {
        approverOptions.value = [];
      }
    } finally {
      if (token === approverSearchToken) {
        approverLoading.value = false;
      }
    }
  }
);

function chooseApprover(user) {
  approver.value = user;
  approverQuery.value = user.email || user.title;
  approverOptions.value = [];
}

function pickFiles() {
  filePickerRef.value?.click();
}

async function handleFileSelect(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  event.target.value = '';
  const allowed = files.filter((f) => f.size <= 10 * 1024 * 1024);
  const rejected = files.length - allowed.length;
  if (rejected > 0) {
    toast?.show(`${rejected} file(s) skipped. Max size is 10MB.`, 'error');
  }

  if (props.mode === 'edit' && props.recordId) {
    attachmentBusy.value = true;
    try {
      for (const file of allowed) {
        await uploadAttachment(Number(props.recordId), file);
      }
      attachmentRows.value = await getAttachments(Number(props.recordId));
      toast?.show('Files uploaded.', 'success');
    } catch (e) {
      toast?.show(e?.message || 'Upload failed', 'error');
    } finally {
      attachmentBusy.value = false;
    }
    return;
  }

  const existingNames = new Set(selectedFiles.value.map((f) => f.name.toLowerCase()));
  for (const file of allowed) {
    if (!existingNames.has(file.name.toLowerCase())) {
      selectedFiles.value.push(file);
    }
  }
}

function removePendingFile(index) {
  selectedFiles.value.splice(index, 1);
}

async function removeUploadedFile(fileName) {
  if (!props.recordId) return;
  if (!window.confirm(`Delete attachment "${fileName}"?`)) return;
  attachmentBusy.value = true;
  try {
    await deleteAttachment(Number(props.recordId), fileName);
    attachmentRows.value = await getAttachments(Number(props.recordId));
    toast?.show('Attachment deleted.', 'success');
  } catch (e) {
    toast?.show(e?.message || 'Delete attachment failed', 'error');
  } finally {
    attachmentBusy.value = false;
  }
}

function addRow() {
  expenseRows.value.push({ reimbursementtype: 'PayIn', paymentcode: '', amount: '' });
}

function removeRow(i) {
  if (expenseRows.value.length <= 1) return;
  if (!window.confirm('Delete this row?')) return;
  expenseRows.value.splice(i, 1);
}

function normalizePaymentCode(i) {
  const row = expenseRows.value[i];
  row.paymentcode = String(row.paymentcode || '')
    .replace(/\D/g, '')
    .slice(0, 6);
}

function startEdit(i, field) {
  editingCell.value = { row: i, field };
}

function finishEdit(i, field) {
  if (field === 'paymentcode') normalizePaymentCode(i);
  editingCell.value = { row: -1, field: '' };
}

function isEditing(i, field) {
  return editingCell.value.row === i && editingCell.value.field === field;
}

function onCellEnter(i, field) {
  finishEdit(i, field);
}

function displayCell(value) {
  const text = String(value ?? '').trim();
  return text || 'Click to edit';
}

function formatAttachmentDate(val) {
  const d = parseSharePointDate(val);
  return d ? formatDDMMYYYY(d) : String(val || '—');
}

function validate() {
  for (const row of expenseRows.value) {
    if (String(row.paymentcode || '').length > 6 || /\D/.test(String(row.paymentcode || ''))) {
      return 'Payment code must be numeric, max 6 digits.';
    }
    const amt = String(row.amount ?? '').trim();
    if (!/^-?\d+(\.\d+)?$/.test(amt) || Number.isNaN(Number(amt))) {
      return 'Amount must be a valid decimal number.';
    }
  }
  if (!requirementDetails.value.trim()) {
    return 'Requirement details are required.';
  }
  if (!approver.value?.id) {
    return 'Approver is required.';
  }
  return null;
}

async function submit() {
  const err = validate();
  if (err) {
    toast?.show(err, 'error');
    return;
  }
  busy.value = true;
  try {
    const masterPayload = {
      EmployeeId: employeeId.value,
      givenName: givenName.value,
      surname: surname.value,
      mail: mail.value,
      daterequest: toSharePointDateString(dateRequest.value),
      requirementDetails: requirementDetails.value,
      ApproverId: approver.value.id
    };
    const details = expenseRows.value.map((r) => ({
      reimbursementtype: r.reimbursementtype,
      paymentcode: r.paymentcode,
      amount: Number(r.amount)
    }));

    if (props.mode === 'new') {
      const masterId = await createMasterWithDetails(
        { ...masterPayload, Status: 'Pending' },
        details
      );
      for (const file of selectedFiles.value) {
        await uploadAttachment(masterId, file);
      }
      toast?.show('Expense request saved.', 'success');
    } else if (props.recordId) {
      await updateMasterWithDetails(Number(props.recordId), masterPayload, details);
      toast?.show('Expense request updated.', 'success');
    }
    emit('saved');
    close();
  } catch (e) {
    toast?.show(e?.message || 'Save failed', 'error');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <MDBModal
    :model-value="modelValue"
    tabindex="-1"
    labelledby="expFormTitle"
    size="xl"
    scrollable
    centered
    @update:model-value="emit('update:modelValue', $event)"
  >
    <MDBModalHeader class="border-b border-gray-200">
      <MDBModalTitle id="expFormTitle">
        {{ mode === 'new' ? 'เพิ่มใบคำร้อง' : 'แก้ไขใบคำร้อง' }}
      </MDBModalTitle>
    </MDBModalHeader>
    <MDBModalBody class="bg-slate-50/90 px-3 py-4 sm:px-4">
      <div v-if="loadingInitial" class="py-6 text-center text-sm text-[#616161]">Loading…</div>
      <div v-else class="mx-auto max-w-5xl space-y-5">
        <section class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
          <div
            v-if="mode === 'new'">
          </div>

          <!-- Row 1: EmployeeId, givenName, surname -->
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-medium text-[#616161]">รหัสพนักงาน</label>
              <input v-model="employeeId" type="text" autocomplete="username" class="form-control input w-full" />
            </div>
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-medium text-[#616161]">ชื่อ</label>
              <input v-model="givenName" type="text" readonly class="form-control input input-readonly w-full" />
            </div>
            <div class="min-w-0 sm:col-span-2 lg:col-span-1">
              <label class="mb-1 block text-xs font-medium text-[#616161]">นามสกุล</label>
              <input v-model="surname" type="text" readonly class="form-control input input-readonly w-full" />
            </div>
          </div>

          <!-- Row 2: mail, date request (DD-MM-YYYY) -->
          <div class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-medium text-[#616161]">Mail</label>
              <input v-model="mail" type="email" readonly class="form-control w-full" />
            </div>
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-medium text-[#616161]">วันที่ร้องขอ</label>
              <ExpenseDatePicker v-model="dateRequest" />
              <p class="mt-1 text-xs text-[#616161]/70">Format: DD-MM-YYYY (today is selected by default for new requests.)</p>
            </div>
          </div>

          <!-- Row 3: requirement details -->
          <div class="mt-4">
            <label class="mb-1 block text-xs font-medium text-[#616161]">รายละเอียด</label>
            <MDBTextarea v-model="requirementDetails" rows="3" class="form-control input w-full" />
          </div>

          <div class="mt-4">
            <label class="mb-1 block text-xs font-medium text-[#616161]">ผู้อนุมัติ</label>
            <div class="relative">
              <input
                v-model="approverQuery"
                type="text"
                class="form-control input w-full"
                placeholder="Search by approver name or email"
              />
              <div
                v-if="fullApproverLabel"
                class="mt-2 rounded-xl border border-[#d9e9cf] bg-[#f8fbf5] px-3 py-2 text-sm text-[#616161]"
              >
                Selected: {{ fullApproverLabel }}
              </div>
              <div
                v-if="approverLoading"
                class="mt-2 rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs text-[#616161]"
              >
                Searching users...
              </div>
              <div
                v-else-if="approverOptions.length"
                class="absolute z-20 mt-2 max-h-56 w-full overflow-y-auto rounded-2xl border border-gray-100 bg-white p-1 shadow-lg"
              >
                <button
                  v-for="user in approverOptions"
                  :key="user.id"
                  type="button"
                  class="flex w-full flex-col rounded-xl px-3 py-2 text-left transition hover:bg-[#d9e9cf]"
                  @click="chooseApprover(user)"
                >
                  <span class="text-sm font-medium text-[#374151]">{{ user.title }}</span>
                  <span class="text-xs text-[#616161]">{{ user.email || user.loginName }}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- Row 4: expense lines -->
        <section class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
          <div class="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <h3 class="text-sm font-semibold text-[#374151]">จำนวนเงินที่เบิก</h3>
            <button type="button" class="btn-toolbar" :disabled="busy || loadingInitial" @click="addRow">
              เพิ่มรายการเบิก
            </button>
          </div>
          <div class="overflow-x-auto rounded-2xl border border-gray-100">
            <table class="min-w-full table-auto border-collapse text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-[#616161]/85">
                <tr>
                  <th class="px-3 py-2 text-left font-semibold">ประเภทการเบิก<</th>
                  <th class="px-3 py-2 text-left font-semibold">รหัสการเบิก</th>
                  <th class="px-3 py-2 text-left font-semibold">จำนวนเงิน</th>
                  <th class="w-20 px-3 py-2 text-center font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, i) in expenseRows"
                  :key="`exp-row-${i}`"
                  class="border-t border-gray-100 transition-colors duration-150 hover:bg-slate-50/70"
                >
                  <td
                    class="px-3 py-2 align-middle transition-colors"
                    :class="isEditing(i, 'reimbursementtype') ? 'bg-blue-50/50 ring-2 ring-inset ring-blue-300' : ''"
                  >
                    <div
                      v-if="!isEditing(i, 'reimbursementtype')"
                      class="cursor-text rounded-lg border border-transparent px-2 py-1.5 text-[#374151] transition-colors hover:border-gray-200"
                      @click="startEdit(i, 'reimbursementtype')"
                    >
                      {{ displayCell(row.reimbursementtype) }}
                    </div>
                    <select
                      v-else
                      v-model="row.reimbursementtype"
                      class="form-control input w-full rounded-lg text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-200"
                      @blur="finishEdit(i, 'reimbursementtype')"
                      @keydown.enter.prevent="onCellEnter(i, 'reimbursementtype')"
                    >
                      <option value="PayIn">PayIn</option>
                      <option value="PayOut">PayOut</option>
                    </select>
                  </td>

                  <td
                    class="px-3 py-2 align-middle transition-colors"
                    :class="isEditing(i, 'paymentcode') ? 'bg-blue-50/50 ring-2 ring-inset ring-blue-300' : ''"
                  >
                    <div
                      v-if="!isEditing(i, 'paymentcode')"
                      class="cursor-text rounded-lg border border-transparent px-2 py-1.5 text-[#374151] transition-colors hover:border-gray-200"
                      @click="startEdit(i, 'paymentcode')"
                    >
                      {{ displayCell(row.paymentcode) }}
                    </div>
                    <input
                      v-else
                      v-model="row.paymentcode"
                      type="text"
                      maxlength="6"
                      class="form-control input w-full rounded-lg text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-200"
                      @input="normalizePaymentCode(i)"
                      @blur="finishEdit(i, 'paymentcode')"
                      @keydown.enter.prevent="onCellEnter(i, 'paymentcode')"
                    />
                  </td>

                  <td
                    class="px-3 py-2 align-middle transition-colors"
                    :class="isEditing(i, 'amount') ? 'bg-blue-50/50 ring-2 ring-inset ring-blue-300' : ''"
                  >
                    <div
                      v-if="!isEditing(i, 'amount')"
                      class="cursor-text rounded-lg border border-transparent px-2 py-1.5 transition-colors hover:border-gray-200"
                      :class="Number(row.amount) < 0 ? 'text-red-600' : 'text-[#374151]'"
                      @click="startEdit(i, 'amount')"
                    >
                      {{ displayCell(row.amount) }}
                    </div>
                    <input
                      v-else
                      v-model="row.amount"
                      type="number"
                      step="0.01"
                      class="form-control input w-full rounded-lg text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-200"
                      @blur="finishEdit(i, 'amount')"
                      @keydown.enter.prevent="onCellEnter(i, 'amount')"
                    />
                  </td>

                  <td class="px-3 py-2 text-center align-middle">
                    <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors duration-150 hover:bg-red-300 focus:outline-none focus:ring-2 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      :disabled="expenseRows.length <= 1"
                      aria-label="Delete row"
                      @click="removeRow(i)"
                    >
                      <span aria-hidden="true">🗑</span>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
          <div class="mb-3 flex items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-[#374151]">แนวไฟล์</h3>
            <button
              type="button"
              class="btn-toolbar inline-flex items-center gap-2"
              :disabled="attachmentBusy || busy || loadingInitial"
              @click="pickFiles"
            >
              <i class="bi bi-upload" aria-hidden="true" />
              อัปโหลดไฟล์
            </button>
            <input
              ref="filePickerRef"
              type="file"
              multiple
              class="hidden"
              @change="handleFileSelect"
            />
          </div>

          <div v-if="attachmentBusy" class="mb-3 text-xs text-[#616161]">อัปโหลดไฟล์...</div>

          <div class="overflow-x-auto rounded-2xl border border-gray-100">
            <table class="min-w-full text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-[#616161]/85">
                <tr>
                  <th class="px-3 py-2 text-left">ชื่อไฟล์</th>
                  <th class="px-3 py-2 text-left">วันที่อัปโหลด</th>
                  <th class="px-3 py-2 text-left">อัปโหลดโดย</th>
                  <th class="px-3 py-2 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(file, idx) in selectedFiles" :key="`pending-${idx}-${file.name}`" class="border-t border-gray-100">
                  <td class="px-3 py-2">{{ file.name }}</td>
                  <td class="px-3 py-2">Pending</td>
                  <td class="px-3 py-2">{{ uploaderDisplayName }}</td>
                  <td class="px-3 py-2 text-center">
                    <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors duration-150 hover:bg-red-300 focus:outline-none focus:ring-2 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      :disabled="expenseRows.length <= 1"
                      aria-label="Delete row"
                      @click="removePendingFile(idx)"
                    >
                      <span aria-hidden="true">🗑</span>
                    </button>
                  </td>
                </tr>
                <tr v-for="file in attachmentRows" :key="`saved-${file.fileName}`" class="border-t border-gray-100">
                  <td class="px-3 py-2">{{ file.fileName }}</td>
                  <td class="px-3 py-2">{{ formatAttachmentDate(file.timeLastModified) }}</td>
                  <td class="px-3 py-2">—</td>
                  <td class="px-3 py-2 text-center">
                     <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors duration-150 hover:bg-red-300 focus:outline-none focus:ring-2 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      :disabled="attachmentBusy"
                      aria-label="Delete row"
                      @click="removeUploadedFile(file.fileName)"
                    >
                      <span aria-hidden="true">🗑</span>
                    </button>
                  </td>
                </tr>
                <tr v-if="!selectedFiles.length && !attachmentRows.length">
                  <td colspan="4" class="px-3 py-3 text-center text-[#fa6161]">No attachments</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </MDBModalBody>
    <MDBModalFooter class="border-t border-gray-200">
      <MDBBtn outline="primary" :disabled="busy || loadingInitial" @click="close">Cancel</MDBBtn>
      <MDBBtn color="primary" :disabled="busy || loadingInitial" @click="submit">
        <span v-if="busy" class="inline-flex items-center gap-2">
          <span
            class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
          />
          Saving…
        </span>
        <span v-else>Save</span>
      </MDBBtn>
    </MDBModalFooter>
  </MDBModal>
</template>
