<template>
  <view v-if="visible" class="sheet-mask" @tap="close">
    <view class="sheet-panel" @tap.stop>
      <view class="sheet-header">
        <view class="row-center">
          <text class="sheet-title">{{ isBatchMode ? `批量派车 (${selectedTruckIds.length}车)` : '极速派车发运' }}</text>
          <text v-if="task" class="tag tag-solid-primary">{{ task.printStrength || task.strengthGrade }}</text>
        </view>
        <text class="sheet-close" @tap="close">取消</text>
      </view>

      <scroll-view scroll-y class="sheet-body">
        <!-- 目标任务摘要 -->
        <view v-if="task" class="task-brief">
          <view class="row-between">
            <text class="brief-proj truncate">{{ task.projectName || '-' }}</text>
            <text class="brief-no tabular">{{ task.taskNo }}</text>
          </view>
          <view class="brief-site truncate">
            {{ task.constructionName || '-' }} · {{ task.pourPart || '-' }}
          </view>
          <view class="row-between brief-meta tabular">
            <text>{{ pourMethodLabel(task.pourMethod, task.pourMethodLabel) || '泵送' }} {{ task.slump ? `· ${task.slump}` : '' }}</text>
            <text>
              已供 <text class="text-blue">{{ Number(task.suppliedVolume || 0).toFixed(0) }}</text>/{{ Number(task.planVolume || 0).toFixed(0) }}m³（余 {{ remainVol.toFixed(0) }}m³）
            </text>
          </view>
        </view>

        <!-- 1. 选择生产产线 -->
        <view class="sec-label">
          <text>生产产线</text>
          <text v-if="recipeLinesLoading" class="sec-tip">正在核对签发配比...</text>
        </view>
        <view class="chip-grid">
          <view
            v-for="l in lineOptions"
            :key="String(l.lineId)"
            class="chip-item"
            :class="{
              'chip-active': String(selectedLineId) === String(l.lineId),
              'chip-signed': hasSignedRecipe(l.lineId)
            }"
            @tap="selectLine(l)"
          >
            <text class="chip-main">{{ shortLineName(l.lineName, l.lineId) }}</text>
            <text class="chip-sub">{{ hasSignedRecipe(l.lineId) ? '已签发' : recipeStatusText(l.lineId) }}</text>
          </view>
        </view>

        <!-- 2. 选择搅拌车（支持单选或多选连派） -->
        <view class="sec-label">
          <text>选择搅拌车（可多选连派）</text>
          <text class="sec-tip">排队中 {{ queuedTrucks.length }} 台</text>
        </view>
        <scroll-view v-if="queuedTrucks.length" scroll-x class="truck-scroll">
          <view class="truck-chip-row">
            <view
              v-for="q in queuedTrucks"
              :key="String(q.vehicleId)"
              class="truck-chip"
              :class="isTruckSelected(q.vehicleId) ? 'truck-chip-active' : ''"
              @tap="toggleTruck(q)"
            >
              <view class="row-between">
                <text class="tc-code tabular">{{ vehicleCodeOf(q) || `#${q.queueSeq || '-'}` }}</text>
                <text class="tc-cap tabular">{{ Number(q.capacityM3 || 12) }}m³</text>
              </view>
              <view class="tc-no truncate">{{ q.vehicleNo }}</view>
              <view class="tc-drv truncate">{{ q.driverName || '未排班' }}</view>
            </view>
          </view>
        </scroll-view>
        <view v-else class="warn-tip">当前暂无排队待发车辆，请先在车池放行或入队</view>

        <!-- 3. 单车方量快捷选择 + 自定义 -->
        <view class="sec-label">
          <text>单车砼方量 (m³)</text>
          <text class="sec-tip">每盘 {{ batchVolume }} m³</text>
        </view>
        <view class="vol-chips">
          <view
            v-for="v in volumePresets"
            :key="v"
            class="vol-chip tabular"
            :class="Number(concreteVolume) === v ? 'vol-chip-active' : ''"
            @tap="concreteVolume = String(v)"
          >
            {{ v }}m³
          </view>
        </view>
        <view class="input-row">
          <view class="field-box">
            <text class="field-lbl">砼方量(m³)</text>
            <input
              v-model="concreteVolume"
              type="digit"
              class="field-ipt tabular"
              placeholder="输入方量"
            />
          </view>
          <view class="field-box">
            <text class="field-lbl">润管砂浆(m³)</text>
            <input
              v-model="mortarVolume"
              type="digit"
              class="field-ipt tabular"
              placeholder="0 表示不带砂浆"
            />
          </view>
        </view>

        <!-- 4. 快捷润管砂浆与备注 -->
        <view class="quick-bar">
          <view
            class="mini-toggle"
            :class="Number(mortarVolume) > 0 ? 'mini-toggle-on' : ''"
            @tap="mortarVolume = Number(mortarVolume) > 0 ? '0' : '1'"
          >
            {{ Number(mortarVolume) > 0 ? '✓ 带 1m³ 润管砂浆' : '+ 带 1m³ 润管砂浆' }}
          </view>
          <view
            class="mini-toggle"
            :class="nightDelivery === '1' ? 'mini-toggle-on' : ''"
            @tap="nightDelivery = nightDelivery === '1' ? '0' : '1'"
          >
            {{ nightDelivery === '1' ? '✓ 夜间发运' : '夜间发运' }}
          </view>
        </view>

        <view class="field-box full-box">
          <text class="field-lbl">调度备注（选填）</text>
          <input v-model="remark" class="field-ipt" placeholder="如：工地催料优先放行、带润管砂浆" />
        </view>
      </scroll-view>

      <view class="sheet-footer">
        <view class="summary-col tabular">
          <view class="sum-main">{{ selectedTruckIds.length }} 车 · 合计 {{ totalVolume.toFixed(1) }} m³</view>
          <view class="sum-sub">{{ selectedLineName }}</view>
        </view>
        <view
          class="btn-primary submit-btn"
          :class="{ 'btn-primary-disabled': !canSubmit || submitting }"
          @tap="handleSubmit"
        >
          {{ submitting ? '派车中...' : isBatchMode ? '确认连派' : '确认派车' }}
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { batchDispatchTaskOrder, dispatchTaskOrder, listTaskRecipeLines } from '@/api/dispatch';
import { pourMethodLabel, shortLineName } from '@/utils/format';

const props = defineProps<{
  visible: boolean;
  task: any | null;
  lineOptions: any[];
  queuedTrucks: any[];
  presetLineId?: string | number | null;
  presetTruckIds?: (string | number)[];
  vehicleCodeOf: (row: any) => string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (e: 'success'): void;
}>();

const volumePresets = [8, 10, 12, 14, 16];
const selectedLineId = ref<string>('');
const selectedTruckIds = ref<string[]>([]);
const concreteVolume = ref<string>('12');
const mortarVolume = ref<string>('0');
const batchVolume = ref<number>(3);
const nightDelivery = ref<'0' | '1'>('0');
const remark = ref<string>('');
const submitting = ref(false);
const recipeLines = ref<any[]>([]);
const recipeLinesLoading = ref(false);

const remainVol = computed(() =>
  Math.max(0, Number(props.task?.planVolume || 0) - Number(props.task?.suppliedVolume || 0))
);

const isBatchMode = computed(() => selectedTruckIds.value.length >= 2);

const selectedLineName = computed(() => {
  const hit = props.lineOptions.find((l) => String(l.lineId) === selectedLineId.value);
  return hit ? `${hit.lineName}` : '请选择产线';
});

const singleTruckVol = computed(() => Math.max(0, Number(concreteVolume.value || 0)) + Math.max(0, Number(mortarVolume.value || 0)));
const totalVolume = computed(() => singleTruckVol.value * Math.max(1, selectedTruckIds.value.length));

const canSubmit = computed(
  () => Boolean(props.task?.taskId) && Boolean(selectedLineId.value) && selectedTruckIds.value.length > 0 && singleTruckVol.value > 0
);

function hasSignedRecipe(lineId: any): boolean {
  return recipeLines.value.some(
    (r) => String(r.lineId) === String(lineId) && Boolean(r.prodRecipeId) && r.runStatus === '0'
  );
}

function recipeStatusText(lineId: any): string {
  const hit = recipeLines.value.find((r) => String(r.lineId) === String(lineId));
  if (!hit) return '可选';
  if (hit.runStatus === '2') return '待签发';
  return '已配';
}

function selectLine(l: any) {
  selectedLineId.value = String(l.lineId);
  const cap = Number(l.mixerCapacity || l.batchCapacity || 3);
  batchVolume.value = cap > 0 ? cap : 3;
}

function isTruckSelected(vid: any) {
  return selectedTruckIds.value.includes(String(vid));
}

function toggleTruck(q: any) {
  const id = String(q.vehicleId);
  if (selectedTruckIds.value.includes(id)) {
    selectedTruckIds.value = selectedTruckIds.value.filter((x) => x !== id);
  } else {
    selectedTruckIds.value = [...selectedTruckIds.value, id];
    if (selectedTruckIds.value.length === 1 && q.capacityM3) {
      const cap = Math.min(Number(q.capacityM3), Math.max(1, Math.ceil(remainVol.value || Number(q.capacityM3))));
      concreteVolume.value = String(Number(cap.toFixed(1)));
    }
  }
}

watch(
  () => props.visible,
  async (open) => {
    if (!open || !props.task) return;
    remark.value = '';
    mortarVolume.value = '0';
    nightDelivery.value = '0';
    recipeLines.value = Array.isArray(props.task.recipeLines) ? props.task.recipeLines : [];

    // 默认预选车辆
    if (props.presetTruckIds && props.presetTruckIds.length > 0) {
      selectedTruckIds.value = props.presetTruckIds.map((x) => String(x));
    } else if (props.queuedTrucks.length > 0) {
      selectedTruckIds.value = [String(props.queuedTrucks[0].vehicleId)];
    } else {
      selectedTruckIds.value = [];
    }

    // 默认按首车罐容与任务余量取较小值
    const firstTruck = props.queuedTrucks.find((q) => String(q.vehicleId) === selectedTruckIds.value[0]);
    const cap = Number(firstTruck?.capacityM3 || 12);
    const suggest = remainVol.value > 0 ? Math.min(cap, remainVol.value) : cap;
    concreteVolume.value = String(Number(Math.max(1, suggest).toFixed(1)));

    // 预选产线
    if (props.presetLineId) {
      const hit = props.lineOptions.find((l) => String(l.lineId) === String(props.presetLineId));
      if (hit) selectLine(hit);
    } else if (props.lineOptions.length > 0) {
      selectLine(props.lineOptions[0]);
    }

    // 异步拉取任务真实配比签发态，自动优先切至已签发产线
    recipeLinesLoading.value = true;
    try {
      const res = await listTaskRecipeLines(props.task.taskId);
      recipeLines.value = Array.isArray(res.data) ? res.data : [];
      if (!props.presetLineId) {
        const signed = props.lineOptions.find((l) => hasSignedRecipe(l.lineId));
        if (signed) selectLine(signed);
      }
    } catch {
      // 忽略拉取异常，保留手工选线能力
    } finally {
      recipeLinesLoading.value = false;
    }
  }
);

function close() {
  emit('update:visible', false);
}

async function handleSubmit() {
  if (!canSubmit.value || submitting.value) return;
  const cVol = Math.max(0, Number(concreteVolume.value || 0));
  const mVol = Math.max(0, Number(mortarVolume.value || 0));
  if (cVol <= 0 && mVol <= 0) {
    uni.showToast({ title: '发车方量必须大于 0', icon: 'none' });
    return;
  }

  const trucks = selectedTruckIds.value
    .map((id) => props.queuedTrucks.find((q) => String(q.vehicleId) === id))
    .filter(Boolean);

  submitting.value = true;
  try {
    const payloads: Record<string, any>[] = [];
    for (const t of trucks) {
      if (cVol > 0) {
        payloads.push({
          taskId: props.task.taskId,
          lineId: selectedLineId.value,
          productType: '1',
          orderType: '1',
          vehicleId: t.vehicleId,
          vehicleNo: t.vehicleNo,
          driverId: t.driverId,
          driverName: t.driverName,
          dispatchVolume: cVol,
          batchVolume: batchVolume.value,
          nightDelivery: nightDelivery.value,
          remark: remark.value || undefined
        });
      }
      if (mVol > 0) {
        payloads.push({
          taskId: props.task.taskId,
          lineId: selectedLineId.value,
          productType: '2',
          orderType: '1',
          vehicleId: t.vehicleId,
          vehicleNo: t.vehicleNo,
          driverId: t.driverId,
          driverName: t.driverName,
          dispatchVolume: mVol,
          batchVolume: batchVolume.value,
          nightDelivery: nightDelivery.value,
          remark: remark.value || undefined
        });
      }
    }

    if (payloads.length === 1) {
      await dispatchTaskOrder(payloads[0]);
    } else {
      await batchDispatchTaskOrder(payloads);
    }

    uni.showToast({ title: `派车成功 (${trucks.length}车 · ${totalVolume.value.toFixed(1)}m³)`, icon: 'success' });
    close();
    emit('success');
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
.task-brief {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 16rpx;
  padding: 18rpx 20rpx;
  margin-bottom: 22rpx;
}
.brief-proj {
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}
.brief-no {
  font-size: 22rpx;
  color: #64748b;
}
.brief-site {
  font-size: 24rpx;
  color: #475569;
  margin-top: 6rpx;
}
.brief-meta {
  font-size: 22rpx;
  color: #64748b;
  margin-top: 8rpx;
}
.text-blue {
  color: #2563eb;
  font-weight: 700;
}

.sec-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
  margin: 18rpx 0 12rpx;
}
.sec-tip {
  font-size: 22rpx;
  font-weight: 400;
  color: #64748b;
}

.chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}
.chip-item {
  min-width: 140rpx;
  padding: 14rpx 18rpx;
  border-radius: 14rpx;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}
.chip-signed {
  border-color: #86efac;
  background: #f0fdf4;
}
.chip-active {
  border-color: #2563eb !important;
  background: #eff6ff !important;
}
.chip-main {
  font-size: 26rpx;
  font-weight: 700;
  color: #0f172a;
}
.chip-sub {
  font-size: 20rpx;
  color: #64748b;
}

.truck-scroll {
  width: 100%;
  white-space: nowrap;
}
.truck-chip-row {
  display: inline-flex;
  gap: 14rpx;
  padding-bottom: 6rpx;
}
.truck-chip {
  width: 210rpx;
  padding: 14rpx 16rpx;
  border-radius: 14rpx;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  display: inline-flex;
  flex-direction: column;
  gap: 4rpx;
}
.truck-chip-active {
  border-color: #2563eb;
  background: #eff6ff;
  box-shadow: 0 0 0 2rpx rgba(37, 99, 235, 0.16);
}
.tc-code {
  font-size: 24rpx;
  font-weight: 700;
  color: #1d4ed8;
}
.tc-cap {
  font-size: 20rpx;
  color: #64748b;
}
.tc-no {
  font-size: 24rpx;
  font-weight: 600;
  color: #0f172a;
}
.tc-drv {
  font-size: 21rpx;
  color: #64748b;
}

.warn-tip {
  padding: 18rpx;
  border-radius: 12rpx;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
  font-size: 24rpx;
}

.vol-chips {
  display: flex;
  gap: 12rpx;
  margin-bottom: 14rpx;
}
.vol-chip {
  flex: 1;
  height: 60rpx;
  border-radius: 12rpx;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
  display: flex;
  align-items: center;
  justify-content: center;
}
.vol-chip-active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.input-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14rpx;
  margin-bottom: 14rpx;
}
.field-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12rpx;
  padding: 10rpx 16rpx;
}
.full-box {
  margin-top: 12rpx;
}
.field-lbl {
  display: block;
  font-size: 21rpx;
  color: #64748b;
  margin-bottom: 4rpx;
}
.field-ipt {
  height: 48rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: #0f172a;
  width: 100%;
}

.quick-bar {
  display: flex;
  gap: 14rpx;
}
.mini-toggle {
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  color: #475569;
  font-size: 23rpx;
  font-weight: 600;
  border: 1px solid #e2e8f0;
}
.mini-toggle-on {
  background: #ecfdf5;
  color: #047857;
  border-color: #6ee7b7;
}

.summary-col {
  flex: 1;
  min-width: 0;
}
.sum-main {
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}
.sum-sub {
  font-size: 22rpx;
  color: #64748b;
}
.submit-btn {
  min-width: 220rpx;
}
</style>
