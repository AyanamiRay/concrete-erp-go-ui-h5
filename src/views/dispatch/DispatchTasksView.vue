<template>
  <view class="sub-page">
    <TopNav
      title="派车"
      :show-search="true"
      :search-active="searchOpen || Boolean(keyword)"
      :refreshing="loading"
      @search="searchOpen = !searchOpen"
      @refresh="$emit('refresh')"
    />

    <!-- 按需展开的搜索栏（不常驻侵占首屏） -->
    <view v-if="searchOpen" class="search-drawer">
      <input v-model="keyword" class="sd-ipt" placeholder="搜任务号 / 项目 / 工地 / 部位 / 强度" focus />
      <text v-if="keyword" class="sd-clear" @tap="keyword = ''">清空</text>
    </view>

    <view class="scroll-content">
      <!-- 集团只读极简提醒 -->
      <view v-if="stationStore.isGroupScope" class="readonly-tip">
        集团总览只读，点击左上角切换具体站点后可派车
      </view>

      <!-- 1 行极简产线状态胶囊条（替代占半屏的大卡片，点击产线弹出实时车位） -->
      <scroll-view v-if="lineOptions.length" scroll-x class="line-bar-scroll">
        <view class="line-bar-row">
          <view
            v-for="l in lineOptions"
            :key="String(l.lineId)"
            class="line-badge-pill"
            :class="lineOrders(l.lineId).length ? 'lbp-busy' : ''"
            @tap="openLineSheet(l)"
          >
            <view class="lbp-dot" :class="lineOrders(l.lineId).length ? 'dot-busy' : 'dot-idle'" />
            <text class="lbp-code">{{ shortLineName(l.lineName, l.lineId) }}</text>
            <text class="lbp-txt tabular">
              {{ lineOrders(l.lineId).length ? `${vehicleCodeOf(lineOrders(l.lineId)[0]) || lineOrders(l.lineId)[0].vehicleNo}` : '空闲' }}
            </text>
          </view>
          <view class="line-badge-pill lbp-stat tabular" @tap="$emit('go-trucks')">
            <text class="lbp-code">排队</text>
            <text class="lbp-num">{{ queuedTrucks.length }}台</text>
          </view>
        </view>
      </scroll-view>

      <!-- 1 行状态筛选 -->
      <view class="seg-bar">
        <view
          v-for="tab in statusTabs"
          :key="tab.value"
          class="seg-pill tabular"
          :class="statusTab === tab.value ? 'seg-pill-active' : ''"
          @tap="statusTab = tab.value"
        >
          {{ tab.label }} {{ tab.count }}
        </view>
      </view>

      <!-- 3 眼极简任务卡（一屏可览 4~5 条，点卡片看详情，点右侧按钮直接派车） -->
      <view
        v-for="t in visibleTasks"
        :key="String(t.taskId)"
        class="m-card m-card-press task-item"
        @tap="openDetail(t)"
      >
        <!-- 第 1 眼：打印强度 + 浇筑部位 + 方量进度 -->
        <view class="row-between">
          <view class="row-center flex-1">
            <text class="pill pill-brand shrink-0">{{ t.printStrength || t.strengthGrade }}</text>
            <text class="t-part truncate flex-1">{{ t.pourPart || '-' }}</text>
          </view>
          <text class="t-vol tabular shrink-0">
            <text class="t-vol-sup">{{ Number(t.suppliedVolume || 0).toFixed(0) }}</text>/{{ Number(t.planVolume || 0).toFixed(0) }}m³
          </text>
        </view>

        <!-- 第 2 眼：工地 · 项目 -->
        <view class="t-site truncate">
          {{ t.constructionName || '-' }} · {{ t.projectName || '-' }}
        </view>

        <!-- 第 3 眼：进度条 + 车次/浇筑方式 + 右侧唯一醒目派车按钮 -->
        <view class="t-bottom">
          <view class="flex-1">
            <view class="row-between t-meta tabular">
              <text>{{ Number(t.suppliedTrips || 0) }}车 · {{ pourMethodLabel(t.pourMethod, t.pourMethodLabel) || '泵送' }}</text>
              <text v-if="activeTrips(t.taskId) > 0" class="t-transit">在途 {{ activeTrips(t.taskId) }}车</text>
            </view>
            <view class="bar-track" style="margin-top: 5px;">
              <view class="bar-fill" :class="pct(t) >= 90 || t.taskStatus === '2' ? 'bar-fill-green' : ''" :style="{ width: pct(t) + '%' }" />
            </view>
          </view>

          <view
            class="action-btn shrink-0"
            :class="stationStore.isGroupScope || !isDispatchable(t) ? 'action-btn-disabled' : 'action-btn-primary'"
            @tap.stop="handleQuickDispatch(t)"
          >
            派车
          </view>
        </view>
      </view>

      <view v-if="!loading && !visibleTasks.length" class="empty-state">
        <AppIcon name="send" :size="36" color="#cbd5e1" />
        <text class="empty-title">暂无符合条件的生产任务</text>
        <text>下拉或点击右上角刷新试试</text>
      </view>
    </view>

    <!-- 任务详情抽屉（次要信息渐进披露） -->
    <BottomSheet v-model:visible="detailOpen" :title="detailTask?.taskNo || '任务详情'">
      <template #title-extra>
        <text v-if="detailTask" class="pill" :class="detailTask.taskSource === '2' ? 'pill-amber' : 'pill-blue'">
          {{ detailTask.taskSource === '2' ? '现金' : '合同' }}
        </text>
      </template>

      <view v-if="detailTask" class="detail-grid">
        <view class="dg-row"><text class="dg-k">项目名称</text><text class="dg-v">{{ detailTask.projectName || '-' }}</text></view>
        <view class="dg-row"><text class="dg-k">客户单位</text><text class="dg-v">{{ detailTask.customerName || '-' }}</text></view>
        <view class="dg-row"><text class="dg-k">施工工地</text><text class="dg-v">{{ detailTask.constructionName || '-' }}</text></view>
        <view class="dg-row"><text class="dg-k">浇筑部位</text><text class="dg-v">{{ detailTask.pourPart || '-' }}</text></view>
        <view class="dg-row"><text class="dg-k">打印强度</text><text class="dg-v dg-bold">{{ detailTask.printStrength || detailTask.strengthGrade }}</text></view>
        <view class="dg-row"><text class="dg-k">施工方式</text><text class="dg-v">{{ pourMethodLabel(detailTask.pourMethod, detailTask.pourMethodLabel) || '-' }} {{ detailTask.slump ? `· ${detailTask.slump}` : '' }}</text></view>
        <view class="dg-row"><text class="dg-k">供货进度</text><text class="dg-v tabular">{{ Number(detailTask.suppliedVolume || 0).toFixed(1) }} / {{ Number(detailTask.planVolume || 0).toFixed(1) }} m³（{{ Number(detailTask.suppliedTrips || 0) }}车）</text></view>
        <view class="dg-row"><text class="dg-k">下单站点</text><text class="dg-v">{{ detailTask.stationName || '-' }} {{ detailTask.distanceKm ? `· ${detailTask.distanceKm}km` : '' }}</text></view>
        <view v-if="detailTask.remark" class="dg-row"><text class="dg-k">任务备注</text><text class="dg-v">{{ detailTask.remark }}</text></view>
      </view>

      <template #footer>
        <view v-if="detailTask" class="row-between">
          <view
            v-if="detailTask.taskStatus === '1' || detailTask.taskStatus === '0'"
            class="action-btn action-btn-ghost"
            :class="stationStore.isGroupScope ? 'action-btn-disabled' : ''"
            @tap="doComplete(detailTask)"
          >
            完工结单
          </view>
          <view
            v-else-if="detailTask.taskStatus === '2'"
            class="action-btn action-btn-ghost"
            :class="stationStore.isGroupScope ? 'action-btn-disabled' : ''"
            @tap="doReopen(detailTask)"
          >
            重开任务
          </view>
          <view
            class="cta-full flex-1"
            :class="stationStore.isGroupScope || !isDispatchable(detailTask) ? 'cta-full-disabled' : ''"
            @tap="dispatchFromDetail"
          >
            立即派车
          </view>
        </view>
      </template>
    </BottomSheet>

    <!-- 产线实况抽屉 -->
    <BottomSheet v-model:visible="lineSheetOpen" :title="activeLine ? `${activeLine.lineName} 实况` : '产线实况'">
      <view v-if="activeLine">
        <view v-for="o in lineOrders(activeLine.lineId)" :key="String(o.taskOrderId)" class="m-card" style="background: #f8fafc;">
          <view class="row-between">
            <text class="t-part tabular">{{ vehicleCodeOf(o) ? `${vehicleCodeOf(o)} / ` : '' }}{{ o.vehicleNo }}</text>
            <text class="pill pill-blue">{{ o.printStrength || o.strengthGrade }} · {{ Number(o.dispatchVolume || 0).toFixed(0) }}m³</text>
          </view>
          <view class="t-site truncate">{{ o.constructionName || '-' }} · {{ o.pourPart || '-' }}</view>
        </view>
        <view v-if="!lineOrders(activeLine.lineId).length" class="empty-state" style="padding: 28px 0;">
          <text>该产线当前空闲，可直接排车生产</text>
        </view>
      </view>
      <template #footer>
        <view
          class="cta-full"
          :class="stationStore.isGroupScope || !dispatchableTasks.length ? 'cta-full-disabled' : ''"
          @tap="dispatchToActiveLine"
        >
          + 派车到 {{ activeLine ? shortLineName(activeLine.lineName, activeLine.lineId) : '' }}
        </view>
      </template>
    </BottomSheet>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import AppIcon from '@/components/ui/AppIcon.vue';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import { completeTask, reopenTask } from '@/api/dispatch';
import { useStationStore } from '@/stores/station';
import { pourMethodLabel, shortLineName } from '@/utils/format';

const props = defineProps<{
  loading: boolean;
  allTasks: any[];
  lineOptions: any[];
  queuedTrucks: any[];
  recentOrders: any[];
  vehicleCodeOf: (row: any) => string;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'dispatch', payload: { task: any; lineId?: any }): void;
  (e: 'go-trucks'): void;
}>();

const stationStore = useStationStore();
const searchOpen = ref(false);
const keyword = ref('');
const statusTab = ref<'1' | '0' | '2' | 'all'>('1');
const detailOpen = ref(false);
const detailTask = ref<any>(null);
const lineSheetOpen = ref(false);
const activeLine = ref<any>(null);

function isDispatchable(t: any): boolean {
  if (!t || t.taskStatus !== '1') return false;
  if (['0', '2'].includes(String(t.auditStatus ?? ''))) return false;
  return true;
}

const dispatchableTasks = computed(() => props.allTasks.filter(isDispatchable));
const pendingTasks = computed(() => props.allTasks.filter((t) => ['0', '1'].includes(t.taskStatus) && !isDispatchable(t)));
const completedTasks = computed(() => props.allTasks.filter((t) => t.taskStatus === '2'));
const nonVoidTasks = computed(() => props.allTasks.filter((t) => t.taskStatus !== '9'));

const statusTabs = computed(() => [
  { label: '可派', value: '1' as const, count: dispatchableTasks.value.length },
  { label: '待配', value: '0' as const, count: pendingTasks.value.length },
  { label: '完工', value: '2' as const, count: completedTasks.value.length },
  { label: '全部', value: 'all' as const, count: nonVoidTasks.value.length }
]);

const visibleTasks = computed(() => {
  let list =
    statusTab.value === '1'
      ? dispatchableTasks.value
      : statusTab.value === '0'
        ? pendingTasks.value
        : statusTab.value === '2'
          ? completedTasks.value
          : nonVoidTasks.value;
  const kw = keyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter((t) =>
      [t.taskNo, t.projectName, t.customerName, t.constructionName, t.pourPart, t.printStrength, t.strengthGrade].some((f) =>
        String(f || '').toLowerCase().includes(kw)
      )
    );
  }
  return list;
});

const orderStats = computed(() => {
  const byLine = new Map<string, any[]>();
  const tripsByTask = new Map<string, number>();
  for (const o of props.recentOrders) {
    const st = String(o.orderStatus ?? '');
    if (st === '0' || st === '1') {
      const lid = String(o.lineId);
      const arr = byLine.get(lid) || [];
      arr.push(o);
      byLine.set(lid, arr);
    }
    if (st === '0' || st === '1' || st === '2' || st === '3') {
      const tid = String(o.taskId);
      tripsByTask.set(tid, (tripsByTask.get(tid) || 0) + 1);
    }
  }
  return { byLine, tripsByTask };
});

const EMPTY: any[] = [];
const lineOrders = (lid: any) => orderStats.value.byLine.get(String(lid)) || EMPTY;
const activeTrips = (tid: any) => orderStats.value.tripsByTask.get(String(tid)) || 0;

function pct(t: any) {
  const p = Number(t.planVolume || 0);
  if (p <= 0) return 0;
  return Math.min(100, Math.round((Number(t.suppliedVolume || 0) / p) * 100));
}

function openDetail(t: any) {
  detailTask.value = t;
  detailOpen.value = true;
}

function handleQuickDispatch(t: any) {
  if (stationStore.isGroupScope) {
    uni.showToast({ title: '请先切换至具体站点再派车', icon: 'none' });
    return;
  }
  if (!isDispatchable(t)) return;
  emit('dispatch', { task: t });
}

function dispatchFromDetail() {
  if (!detailTask.value || stationStore.isGroupScope || !isDispatchable(detailTask.value)) return;
  const target = detailTask.value;
  detailOpen.value = false;
  emit('dispatch', { task: target });
}

function openLineSheet(l: any) {
  activeLine.value = l;
  lineSheetOpen.value = true;
}

function dispatchToActiveLine() {
  if (!activeLine.value || stationStore.isGroupScope || !dispatchableTasks.value.length) return;
  const lid = activeLine.value.lineId;
  lineSheetOpen.value = false;
  emit('dispatch', { task: dispatchableTasks.value[0], lineId: lid });
}

function doComplete(t: any) {
  if (stationStore.isGroupScope) return;
  uni.showModal({
    title: '确认完工',
    content: `确定将 ${t.taskNo}（${t.pourPart}）标记完工？`,
    success: async (res) => {
      if (!res.confirm) return;
      await completeTask(t.taskId);
      uni.showToast({ title: '已完工', icon: 'success' });
      detailOpen.value = false;
      emit('refresh');
    }
  });
}

async function doReopen(t: any) {
  if (stationStore.isGroupScope) return;
  await reopenTask(t.taskId);
  uni.showToast({ title: '已重开', icon: 'success' });
  detailOpen.value = false;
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

.readonly-tip {
  padding: 8px 12px;
  border-radius: 10px;
  background: #fffbeb;
  color: #b45309;
  font-size: 12px;
  margin-bottom: 10px;
}

.line-bar-scroll {
  width: 100%;
  white-space: nowrap;
  margin-bottom: 10px;
}
.line-bar-row {
  display: inline-flex;
  gap: 8px;
}
.line-badge-pill {
  height: 34px;
  padding: 0 11px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.lbp-busy {
  border-color: #93c5fd;
  background: #eff6ff;
}
.lbp-stat {
  border-color: #fde68a;
  background: #fffbeb;
}
.lbp-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
}
.dot-busy {
  background: #2563eb;
}
.dot-idle {
  background: #cbd5e1;
}
.lbp-code {
  font-size: 12px;
  font-weight: 800;
  color: #0f172a;
}
.lbp-txt {
  font-size: 12px;
  color: #475569;
}
.lbp-num {
  font-size: 12px;
  font-weight: 800;
  color: #d97706;
}

.t-part {
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}
.t-vol {
  font-size: 13px;
  color: #64748b;
  font-weight: 600;
}
.t-vol-sup {
  color: #2563eb;
  font-weight: 800;
}
.t-site {
  font-size: 12px;
  color: #64748b;
  margin-top: 5px;
}
.t-bottom {
  margin-top: 10px;
  display: flex;
  align-items: flex-end;
  gap: 12px;
}
.t-meta {
  font-size: 12px;
  color: #64748b;
}
.t-transit {
  color: #2563eb;
  font-weight: 700;
}

.detail-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dg-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f1f5f9;
}
.dg-k {
  color: #64748b;
  flex-shrink: 0;
}
.dg-v {
  color: #0f172a;
  text-align: right;
}
.dg-bold {
  font-weight: 800;
  color: #2563eb;
}
</style>
