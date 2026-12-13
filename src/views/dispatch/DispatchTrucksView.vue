<template>
  <view class="sub-page">
    <TopNav
      title="搅拌车池"
      :show-search="true"
      :search-active="searchOpen || Boolean(keyword)"
      :refreshing="loading"
      @search="searchOpen = !searchOpen"
      @refresh="$emit('refresh')"
    />

    <view v-if="searchOpen" class="search-drawer">
      <input v-model="keyword" class="sd-ipt" placeholder="搜车号 / 车牌 / 司机" focus />
      <text v-if="keyword" class="sd-clear" @tap="keyword = ''">清空</text>
    </view>

    <view class="scroll-content">
      <view class="seg-bar">
        <view
          v-for="t in tabs"
          :key="t.value"
          class="seg-pill tabular"
          :class="activeTab === t.value ? 'seg-pill-active' : ''"
          @tap="activeTab = t.value"
        >
          {{ t.label }} {{ t.count }}
        </view>
      </view>

      <view
        v-for="q in visibleTrucks"
        :key="String(q.vehicleId)"
        class="m-card truck-row-card"
        :class="selectedIds.includes(String(q.vehicleId)) ? 'truck-selected' : ''"
        @tap="q.queueStatus === '1' && toggleSelect(q.vehicleId)"
      >
        <view class="row-between">
          <view class="row-center flex-1 tabular">
            <view v-if="q.queueStatus === '1'" class="sel-dot" :class="selectedIds.includes(String(q.vehicleId)) ? 'sel-dot-on' : ''" />
            <text v-if="vehicleCodeOf(q)" class="pill pill-blue">{{ vehicleCodeOf(q) }}</text>
            <text class="v-plate">{{ q.vehicleNo }}</text>
            <text class="v-drv truncate">{{ q.driverName || '未排班' }}</text>
          </view>
          <text class="pill shrink-0" :class="queuePillClass(q.queueStatus)">
            {{ q.queueStatus === '1' && q.queueSeq ? `#${q.queueSeq}` : queueStatusLabel(q.queueStatus) }}
          </text>
        </view>

        <view class="row-between v-foot tabular">
          <text class="v-meta">罐容 {{ Number(q.capacityM3 || 12) }}m³</text>
          <view v-if="!stationStore.isGroupScope" class="shrink-0">
            <view
              v-if="q.queueStatus === '1'"
              class="action-btn action-btn-primary"
              style="height: 32px; font-size: 12px;"
              @tap.stop="$emit('dispatch-truck', q)"
            >
              派车
            </view>
            <view
              v-else-if="q.queueStatus === '5'"
              class="action-btn action-btn-success"
              style="height: 32px; font-size: 12px;"
              @tap.stop="doRequeue(q)"
            >
              回站重排
            </view>
            <view
              v-else-if="q.queueStatus === '2' && orderByIdMap.get(String(q.currentOrderId))"
              class="action-btn action-btn-primary"
              style="height: 32px; font-size: 12px;"
              @tap.stop="doAdvance(orderByIdMap.get(String(q.currentOrderId)), '2')"
            >
              确认出站
            </view>
          </view>
        </view>
      </view>

      <view v-if="!loading && !visibleTrucks.length" class="empty-state">
        <AppIcon name="truck" :size="36" color="#cbd5e1" />
        <text class="empty-title">当前状态下暂无车辆</text>
      </view>
    </view>

    <!-- 多选连派浮动条 -->
    <view v-if="selectedIds.length > 0" class="batch-bar">
      <text class="bb-txt tabular">已选 {{ selectedIds.length }} 台排队车</text>
      <view class="row-center">
        <view class="bb-clear" @tap="selectedIds = []">取消</view>
        <view class="action-btn action-btn-primary" style="height: 34px;" @tap="triggerBatch">一键连派</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import AppIcon from '@/components/ui/AppIcon.vue';
import { advanceTaskOrderNode, requeueVehicle } from '@/api/dispatch';
import { useStationStore } from '@/stores/station';
import { queueStatusLabel } from '@/utils/format';

const props = defineProps<{
  loading: boolean;
  queueBoard: any[];
  recentOrders: any[];
  vehicleCodeOf: (row: any) => string;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'dispatch-truck', q: any): void;
  (e: 'dispatch-batch', ids: string[]): void;
}>();

const stationStore = useStationStore();
const searchOpen = ref(false);
const keyword = ref('');
const activeTab = ref<'queue' | 'loading' | 'transit' | 'return' | 'all'>('queue');
const selectedIds = ref<string[]>([]);

const orderByIdMap = computed(() => new Map(props.recentOrders.map((o) => [String(o.taskOrderId), o])));
const queued = computed(() => props.queueBoard.filter((q) => q.queueStatus === '1').sort((a, b) => Number(a.queueSeq || 999) - Number(b.queueSeq || 999)));
const producing = computed(() => props.queueBoard.filter((q) => q.queueStatus === '2'));
const transit = computed(() => props.queueBoard.filter((q) => ['3', '4'].includes(q.queueStatus)));
const returning = computed(() => props.queueBoard.filter((q) => q.queueStatus === '5'));

const tabs = computed(() => [
  { label: '排队', value: 'queue' as const, count: queued.value.length },
  { label: '生产', value: 'loading' as const, count: producing.value.length },
  { label: '在途', value: 'transit' as const, count: transit.value.length },
  { label: '回程', value: 'return' as const, count: returning.value.length },
  { label: '全部', value: 'all' as const, count: props.queueBoard.length }
]);

const visibleTrucks = computed(() => {
  let list =
    activeTab.value === 'queue'
      ? queued.value
      : activeTab.value === 'loading'
        ? producing.value
        : activeTab.value === 'transit'
          ? transit.value
          : activeTab.value === 'return'
            ? returning.value
            : props.queueBoard;
  const kw = keyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter((q) =>
      [props.vehicleCodeOf(q), q.vehicleNo, q.driverName].some((f) => String(f || '').toLowerCase().includes(kw))
    );
  }
  return list;
});

function queuePillClass(st?: string) {
  if (st === '1') return 'pill-green';
  if (st === '2' || st === '3') return 'pill-blue';
  if (st === '4') return 'pill-amber';
  return 'pill-gray';
}

function toggleSelect(vid: any) {
  const id = String(vid);
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((x) => x !== id)
    : [...selectedIds.value, id];
}

function triggerBatch() {
  const ids = [...selectedIds.value];
  selectedIds.value = [];
  emit('dispatch-batch', ids);
}

async function doRequeue(q: any) {
  await requeueVehicle(q.vehicleId);
  uni.showToast({ title: '已回站重排', icon: 'success' });
  emit('refresh');
}

async function doAdvance(o: any, nextStatus: string) {
  await advanceTaskOrderNode(o.taskOrderId, nextStatus);
  uni.showToast({ title: '已确认出站', icon: 'success' });
  emit('refresh');
}
</script>

<style scoped lang="scss">
.sub-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.search-drawer {
  background: #ffffff;
  padding: 8px 12px;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  gap: 10px;
}
.sd-ipt {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  background: #f1f5f9;
  font-size: 13px;
}
.sd-clear {
  font-size: 13px;
  color: #2563eb;
  font-weight: 600;
}

.truck-selected {
  box-shadow: 0 0 0 1.5px #2563eb inset;
  background: #f8fbff;
}
.sel-dot {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  border: 1.5px solid #cbd5e1;
  flex-shrink: 0;
}
.sel-dot-on {
  border-color: #2563eb;
  background: #2563eb;
  box-shadow: 0 0 0 3px #dbeafe inset;
}
.v-plate {
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}
.v-drv {
  font-size: 13px;
  color: #64748b;
}
.v-foot {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #f1f5f9;
}
.v-meta {
  font-size: 12px;
  color: #64748b;
}

.batch-bar {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(66px + env(safe-area-inset-bottom));
  z-index: 250;
  background: #0f172a;
  color: #ffffff;
  border-radius: 14px;
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.28);
}
/* #ifdef H5 */
@media (min-width: 520px) {
  .batch-bar {
    max-width: 406px;
    left: 50%;
    right: auto;
    width: 100%;
    transform: translateX(-50%);
  }
}
/* #endif */
.bb-txt {
  font-size: 13px;
  font-weight: 600;
}
.bb-clear {
  font-size: 12px;
  color: #cbd5e1;
  padding: 6px 10px;
}
</style>
