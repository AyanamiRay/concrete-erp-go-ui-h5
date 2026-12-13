<template>
  <BottomSheet :visible="visible" :title="isBatch ? `批量派车 (${selectedTruckIds.length}车)` : '一键派车'" @update:visible="(v) => $emit('update:visible', v)">
    <template #title-extra>
      <text v-if="task" class="pill pill-brand">{{ task.printStrength || task.strengthGrade }}</text>
    </template>

    <!-- 任务 2 行速览 -->
    <view v-if="task" class="brief-box">
      <view class="row-between">
        <text class="brief-main truncate flex-1">{{ task.pourPart || '-' }}</text>
        <text class="brief-rem tabular">余 {{ remainVol.toFixed(0) }}m³</text>
      </view>
      <view class="brief-sub truncate">{{ task.constructionName || '-' }} · {{ task.projectName || '-' }}</view>
    </view>

    <!-- 1. 选产线 -->
    <view class="sec-h">
      <text>选择产线</text>
      <text v-if="loadingLines" class="sec-muted">核对配比...</text>
    </view>
    <view class="line-grid">
      <view
        v-for="l in lineOptions"
        :key="String(l.lineId)"
        class="line-pill"
        :class="{
          'line-pill-signed': isSigned(l.lineId),
          'line-pill-active': String(selectedLineId) === String(l.lineId)
        }"
        @tap="pickLine(l)"
      >
        <text class="lp-code">{{ shortLineName(l.lineName, l.lineId) }}</text>
        <text class="lp-st">{{ isSigned(l.lineId) ? '已签发' : '可选' }}</text>
      </view>
    </view>

    <!-- 2. 选车辆（支持多选连派） -->
    <view class="sec-h">
      <text>排队车辆（可多选连派）</text>
      <text class="sec-muted">{{ queuedTrucks.length }}台待发</text>
    </view>
    <scroll-view v-if="queuedTrucks.length" scroll-x class="truck-scroll">
      <view class="truck-strip">
        <view
          v-for="q in queuedTrucks"
          :key="String(q.vehicleId)"
          class="t-chip"
          :class="selectedTruckIds.includes(String(q.vehicleId)) ? 't-chip-on' : ''"
          @tap="toggleTruck(q)"
        >
          <view class="row-between">
            <text class="tc-id tabular">{{ vehicleCodeOf(q) || `#${q.queueSeq || 1}` }}</text>
            <text class="tc-cap tabular">{{ Number(q.capacityM3 || 12) }}m³</text>
          </view>
          <view class="tc-plate truncate tabular">{{ q.vehicleNo }}</view>
          <view class="tc-drv truncate">{{ q.driverName || '未排班' }}</view>
        </view>
      </view>
    </scroll-view>
    <view v-else class="warn-bar">暂无排队车辆，请先在「车池」入队或回站重排</view>

    <!-- 3. 大拇指步进器调方量 -->
    <view class="sec-h">
      <text>单车砼方量</text>
      <text class="sec-muted tabular">每盘 {{ batchVolume }}m³</text>
    </view>
    <VolStepper v-model="concreteVolume" :min="0" :max="30" :step-size="1" />

    <!-- 4. 润管砂浆与夜间快捷开关 -->
    <view class="toggle-row">
      <view class="opt-toggle" :class="mortarOn ? 'opt-toggle-on' : ''" @tap="mortarOn = !mortarOn">
        {{ mortarOn ? '已含 1m³ 润管砂浆' : '+ 带 1m³ 润管砂浆' }}
      </view>
      <view class="opt-toggle" :class="nightOn ? 'opt-toggle-on' : ''" @tap="nightOn = !nightOn">
        {{ nightOn ? '夜间发运' : '常规白班' }}
      </view>
    </view>

    <view class="m-field" style="margin-top: 10px; margin-bottom: 0;">
      <input v-model="remark" class="m-input" placeholder="调度备注（选填，如：催料优先）" />
    </view>

    <template #footer>
      <view class="cta-full" :class="{ 'cta-full-disabled': !canSubmit || submitting }" @tap="submit">
        <text class="tabular">
          {{ submitting ? '正在下发...' : `确认发车 · ${selectedTruckIds.length}车 ${totalVol.toFixed(1)}m³` }}
        </text>
      </view>
    </template>
  </BottomSheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import VolStepper from '@/components/ui/VolStepper.vue';
import { batchDispatchTaskOrder, dispatchTaskOrder, listTaskRecipeLines } from '@/api/dispatch';
import { shortLineName } from '@/utils/format';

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

const selectedLineId = ref('');
const selectedTruckIds = ref<string[]>([]);
const concreteVolume = ref(12);
const mortarOn = ref(false);
const nightOn = ref(false);
const batchVolume = ref(3);
const remark = ref('');
const submitting = ref(false);
const loadingLines = ref(false);
const recipeLines = ref<any[]>([]);

const remainVol = computed(() => Math.max(0, Number(props.task?.planVolume || 0) - Number(props.task?.suppliedVolume || 0)));
const isBatch = computed(() => selectedTruckIds.value.length >= 2);
const singleVol = computed(() => Number(concreteVolume.value || 0) + (mortarOn.value ? 1 : 0));
const totalVol = computed(() => singleVol.value * Math.max(1, selectedTruckIds.value.length));
const canSubmit = computed(() => Boolean(props.task?.taskId) && Boolean(selectedLineId.value) && selectedTruckIds.value.length > 0 && singleVol.value > 0);

function isSigned(lineId: any) {
  return recipeLines.value.some((r) => String(r.lineId) === String(lineId) && Boolean(r.prodRecipeId) && r.runStatus === '0');
}

function pickLine(l: any) {
  selectedLineId.value = String(l.lineId);
  const cap = Number(l.mixerCapacity || l.batchCapacity || 3);
  batchVolume.value = cap > 0 ? cap : 3;
}

function toggleTruck(q: any) {
  const id = String(q.vehicleId);
  if (selectedTruckIds.value.includes(id)) {
    selectedTruckIds.value = selectedTruckIds.value.filter((x) => x !== id);
  } else {
    selectedTruckIds.value = [...selectedTruckIds.value, id];
    if (selectedTruckIds.value.length === 1 && q.capacityM3) {
      const cap = Number(q.capacityM3);
      concreteVolume.value = Number(Math.max(1, remainVol.value > 0 ? Math.min(cap, remainVol.value) : cap).toFixed(1));
    }
  }
}

watch(
  () => props.visible,
  async (open) => {
    if (!open || !props.task) return;
    mortarOn.value = false;
    nightOn.value = false;
    remark.value = '';
    recipeLines.value = Array.isArray(props.task.recipeLines) ? props.task.recipeLines : [];

    if (props.presetTruckIds?.length) {
      selectedTruckIds.value = props.presetTruckIds.map((x) => String(x));
    } else if (props.queuedTrucks.length) {
      selectedTruckIds.value = [String(props.queuedTrucks[0].vehicleId)];
    } else {
      selectedTruckIds.value = [];
    }

    const firstTruck = props.queuedTrucks.find((q) => String(q.vehicleId) === selectedTruckIds.value[0]);
    const cap = Number(firstTruck?.capacityM3 || 12);
    concreteVolume.value = Number(Math.max(1, remainVol.value > 0 ? Math.min(cap, remainVol.value) : cap).toFixed(1));

    if (props.presetLineId) {
      const hit = props.lineOptions.find((l) => String(l.lineId) === String(props.presetLineId));
      if (hit) pickLine(hit);
    } else if (props.lineOptions.length) {
      pickLine(props.lineOptions[0]);
    }

    loadingLines.value = true;
    try {
      const res = await listTaskRecipeLines(props.task.taskId);
      recipeLines.value = Array.isArray(res.data) ? res.data : [];
      if (!props.presetLineId) {
        const signed = props.lineOptions.find((l) => isSigned(l.lineId));
        if (signed) pickLine(signed);
      }
    } catch {
      // ignore
    } finally {
      loadingLines.value = false;
    }
  }
);

async function submit() {
  if (!canSubmit.value || submitting.value) return;
  const trucks = selectedTruckIds.value
    .map((id) => props.queuedTrucks.find((q) => String(q.vehicleId) === id))
    .filter(Boolean);

  submitting.value = true;
  try {
    const payloads: Record<string, any>[] = [];
    for (const t of trucks) {
      if (concreteVolume.value > 0) {
        payloads.push({
          taskId: props.task.taskId,
          lineId: selectedLineId.value,
          productType: '1',
          orderType: '1',
          vehicleId: t.vehicleId,
          vehicleNo: t.vehicleNo,
          driverId: t.driverId,
          driverName: t.driverName,
          dispatchVolume: Number(concreteVolume.value),
          batchVolume: batchVolume.value,
          nightDelivery: nightOn.value ? '1' : '0',
          remark: remark.value || undefined
        });
      }
      if (mortarOn.value) {
        payloads.push({
          taskId: props.task.taskId,
          lineId: selectedLineId.value,
          productType: '2',
          orderType: '1',
          vehicleId: t.vehicleId,
          vehicleNo: t.vehicleNo,
          driverId: t.driverId,
          driverName: t.driverName,
          dispatchVolume: 1,
          batchVolume: batchVolume.value,
          nightDelivery: nightOn.value ? '1' : '0',
          remark: remark.value || undefined
        });
      }
    }
    if (payloads.length === 1) await dispatchTaskOrder(payloads[0]);
    else await batchDispatchTaskOrder(payloads);

    uni.showToast({ title: `已派发 ${trucks.length} 车`, icon: 'success' });
    emit('update:visible', false);
    emit('success');
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
.brief-box {
  background: #f8fafc;
  border-radius: 12px;
  padding: 10px 12px;
  border: 1px solid #e2e8f0;
  margin-bottom: 12px;
}
.brief-main {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.brief-rem {
  font-size: 12px;
  font-weight: 700;
  color: #2563eb;
}
.brief-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 3px;
}

.sec-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
  color: #334155;
  margin: 12px 0 8px;
}
.sec-muted {
  font-size: 11px;
  font-weight: 500;
  color: #94a3b8;
}

.line-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.line-pill {
  padding: 8px 6px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.line-pill-signed {
  border-color: #a7f3d0;
  background: #ecfdf5;
}
.line-pill-active {
  border-color: #2563eb !important;
  background: #eff6ff !important;
}
.lp-code {
  font-size: 14px;
  font-weight: 800;
  color: #0f172a;
}
.lp-st {
  font-size: 10px;
  color: #64748b;
}

.truck-scroll {
  width: 100%;
  white-space: nowrap;
}
.truck-strip {
  display: inline-flex;
  gap: 8px;
}
.t-chip {
  width: 110px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
}
.t-chip-on {
  border-color: #2563eb;
  background: #eff6ff;
  box-shadow: 0 0 0 1px #2563eb inset;
}
.tc-id {
  font-size: 12px;
  font-weight: 800;
  color: #2563eb;
}
.tc-cap {
  font-size: 10px;
  color: #64748b;
}
.tc-plate {
  font-size: 12px;
  font-weight: 700;
  color: #0f172a;
}
.tc-drv {
  font-size: 11px;
  color: #64748b;
}

.warn-bar {
  padding: 10px 12px;
  border-radius: 10px;
  background: #fffbeb;
  color: #b45309;
  font-size: 12px;
}

.toggle-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.opt-toggle {
  flex: 1;
  height: 36px;
  border-radius: 10px;
  background: #f1f5f9;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}
.opt-toggle-on {
  background: #ecfdf5;
  color: #047857;
  box-shadow: 0 0 0 1px #6ee7b7 inset;
}
</style>
