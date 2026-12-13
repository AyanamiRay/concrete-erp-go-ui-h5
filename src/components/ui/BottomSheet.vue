<template>
  <view v-if="visible" class="bs-mask" @tap="close">
    <view class="bs-panel" @tap.stop>
      <view class="bs-handle-wrap">
        <view class="bs-handle" />
      </view>
      <view class="bs-head">
        <view class="row-center flex-1">
          <text class="bs-title truncate">{{ title }}</text>
          <slot name="title-extra" />
        </view>
        <view class="bs-close" @tap="close">
          <AppIcon name="close" :size="18" color="#64748b" />
        </view>
      </view>
      <scroll-view scroll-y class="bs-body">
        <slot />
      </scroll-view>
      <view v-if="$slots.footer" class="bs-foot">
        <slot name="footer" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import AppIcon from './AppIcon.vue';

defineProps<{
  visible: boolean;
  title: string;
}>();

const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

function close() {
  emit('update:visible', false);
}
</script>

<style scoped lang="scss">
.bs-mask {
  position: fixed;
  inset: 0;
  z-index: 900;
  background: rgba(15, 23, 42, 0.48);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.bs-panel {
  width: 100%;
  background: #ffffff;
  border-radius: 20px 20px 0 0;
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
  overflow: hidden;
  box-shadow: 0 -8px 30px rgba(15, 23, 42, 0.16);
}

/* #ifdef H5 */
@media (min-width: 520px) {
  .bs-panel {
    max-width: 430px;
    margin: 0 auto;
  }
}
/* #endif */

.bs-handle-wrap {
  padding: 8px 0 2px;
  display: flex;
  justify-content: center;
}

.bs-handle {
  width: 36px;
  height: 4px;
  border-radius: 999px;
  background: #cbd5e1;
}

.bs-head {
  padding: 8px 16px 12px;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.bs-title {
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
}

.bs-close {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.bs-body {
  padding: 14px 16px;
  flex: 1;
  max-height: 62vh;
}

.bs-foot {
  padding: 12px 16px 14px;
  border-top: 1px solid #f1f5f9;
  background: #ffffff;
}
</style>
