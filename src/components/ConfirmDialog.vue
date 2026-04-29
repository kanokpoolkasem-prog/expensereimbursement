<script setup>
import {
  MDBModal,
  MDBModalHeader,
  MDBModalTitle,
  MDBModalBody,
  MDBModalFooter,
  MDBBtn
} from 'mdb-vue-ui-kit';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: 'Confirm' },
  message: { type: String, default: '' },
  confirmLabel: { type: String, default: 'Yes' },
  cancelLabel: { type: String, default: 'No' },
  busy: { type: Boolean, default: false },
  danger: { type: Boolean, default: false }
});

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel']);

function onBackdropClose(open) {
  if (open || props.busy) return;
  emit('update:modelValue', false);
  emit('cancel');
}

function onCancel() {
  if (props.busy) return;
  emit('update:modelValue', false);
  emit('cancel');
}

function onConfirm() {
  emit('confirm');
}
</script>

<template>
  <MDBModal
    :model-value="modelValue"
    tabindex="-1"
    centered
    static-backdrop
    @update:model-value="onBackdropClose"
  >
    <div class="rounded-xl border-0 shadow-xl">
      <MDBModalHeader class="border-b border-gray-100 py-3">
        <MDBModalTitle class="text-base text-[#2c3e50]">{{ title }}</MDBModalTitle>
      </MDBModalHeader>
      <MDBModalBody class="py-4 text-sm text-[#616161]">
        {{ message }}
      </MDBModalBody>
      <MDBModalFooter class="border-t border-gray-100 gap-2">
        <MDBBtn color="secondary" size="sm" :disabled="busy" @click="onCancel">{{
          cancelLabel
        }}</MDBBtn>
        <MDBBtn
          size="sm"
          :color="danger ? 'danger' : 'success'"
          :disabled="busy"
          @click="onConfirm"
        >
          <span v-if="busy" class="inline-flex items-center gap-2">
            <span
              class="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"
            />
            Please wait…
          </span>
          <span v-else>{{ confirmLabel }}</span>
        </MDBBtn>
      </MDBModalFooter>
    </div>
  </MDBModal>
</template>
