<template>
  <view class="stepper-wrap">
    <view class="stepper-box">
      <view class="step-btn" @tap="step(-stepSize)">−</view>
      <input
        :value="String(modelValue)"
        type="digit"
        class="step-ipt tabular"
        @input="onInput"
      />
      <view class="step-btn" @tap="step(stepSize)">+</view>
    </view>
    <view v-if="presets.length" class="preset-row tabular">
      <view
        v-for="p in presets"
        :key="p"
        class="preset-chip"
        :class="Math.abs(Number(modelValue) - p) < 0.01 ? 'preset-active' : ''"
        @tap="$emit('update:modelValue', p)"
      >
        {{ p }}{{ unit }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: number;
    min?: number;
    max?: number;
    stepSize?: number;
    unit?: string;
    presets?: number[];
  }>(),
  {
    min: 0,
    max: 50,
    stepSize: 1,
    unit: 'm³',
    presets: () => [8, 10, 12, 14, 16]
  }
);

const emit = defineEmits<{ (e: 'update:modelValue', v: number): void }>();

function step(delta: number) {
  const next = Math.min(props.max, Math.max(props.min, Number((Number(props.modelValue || 0) + delta).toFixed(1))));
  emit('update:modelValue', next);
}

function onInput(e: any) {
  const raw = Number(e?.detail?.value);
  if (!Number.isNaN(raw)) {
    emit('update:modelValue', Math.min(props.max, Math.max(props.min, raw)));
  }
}
</script>

<style scoped lang="scss">
.stepper-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stepper-box {
  display: flex;
  align-items: center;
  height: 44px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  overflow: hidden;
}

.step-btn {
  width: 48px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  color: #334155;
  background: #f1f5f9;
}

.step-btn:active {
  background: #e2e8f0;
}

.step-ipt {
  flex: 1;
  height: 44px;
  text-align: center;
  font-size: 17px;
  font-weight: 700;
  color: #0f172a;
}

.preset-row {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}

.preset-chip {
  height: 32px;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.preset-active {
  background: #2563eb;
  color: #ffffff;
}
</style>
