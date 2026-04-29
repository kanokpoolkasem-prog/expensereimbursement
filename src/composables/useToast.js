import { ref } from 'vue';

const message = ref('');
const variant = ref('success');
const visible = ref(false);
let timer;

export function useToast() {
  const show = (msg, v = 'success', ms = 4000) => {
    message.value = msg;
    variant.value = v;
    visible.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => {
      visible.value = false;
    }, ms);
  };

  return { message, variant, visible, show };
}
