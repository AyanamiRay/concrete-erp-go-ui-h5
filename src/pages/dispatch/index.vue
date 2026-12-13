<template>
  <view class="page-wrap">
    <!-- 顶部吸顶站点切换与状态栏安全区 -->
    <StationBar title="调度看板" :refreshing="loading" @refresh="loadAll" />

    <!-- 集团只读提醒 -->
    <view v-if="stationStore.isGroupScope" class="group-alert">
      当前为「集团总览」只读视角，点击顶部站点胶囊切至具体搅拌站后即可派车
    </view>

    <!-- 1. 今日调度核心 KPI 4 格 -->
    <view class="kpi-grid tabular">
      <view class="kpi-card">
        <text class="kpi-lbl">今日已供/计划</text>
        <view class="kpi-val text-blue">
          {{ totalSuppliedVol.toFixed(0) }}<text class="kpi-unit">/{{ totalPlanVol.toFixed(0) }}m³</text>
        </view>
      </view>
      <view class="kpi-card">
        <text class="kpi-lbl">在产产线</text>
        <view class="kpi-val text-emerald">
          {{ activeLineCount }}<text class="kpi-unit">/{{ lineOptions.length }}线</text>
        </view>
      </view>
      <view class="kpi-card" @tap="activeSection = 'trucks'; truckTab = 'queue'">
        <text class="kpi-lbl">排队待派</text>
        <view class="kpi-val text-amber">
          {{ queuedTrucks.length }}<text class="kpi-unit">台</text>
        </view>
      </view>
      <view class="kpi-card" @tap="activeSection = 'orders'">
        <text class="kpi-lbl">在途/工地</text>
        <view class="kpi-val">
          {{ transitSiteTrucks.length }}<text class="kpi-unit">台</text>
        </view>
      </view>
    </view>

    <!-- 2. 各产线实时生产车位横滑卡片 -->
    <view v-if="lineOptions.length" class="section-block">
      <view class="section-head">
        <text class="section-title">产线实况</text>
        <text class="section-sub">左滑查看各搅拌楼生产与候料车位</text>
      </view>
      <scroll-view scroll-x class="line-scroll">
        <view class="line-row">
          <view
            v-for="l in lineOptions"
            :key="String(l.lineId)"
            class="line-card"
            :class="lineProducingOrders(l.lineId).length ? 'line-card-busy' : ''"
          >
            <view class="row-between">
              <view class="row-center">
                <text class="line-badge">{{ shortLineName(l.lineName, l.lineId) }}</text>
                <text class="line-name truncate">{{ l.lineName }}</text>
              </view>
              <text class="tag" :class="lineProducingOrders(l.lineId).length ? 'tag-primary' : 'tag-info'">
                {{ lineProducingOrders(l.lineId).length ? '生产中' : '空闲' }}
              </text>
            </view>

            <view class="line-body">
              <view
                v-for="o in lineProducingOrders(l.lineId).slice(0, 2)"
                :key="String(o.taskOrderId)"
                class="line-order-pill tabular"
              >
                <text class="lo-veh">{{ vehicleCodeOf(o) ? `${vehicleCodeOf(o)}/` : '' }}{{ o.vehicleNo }}</text>
                <text class="lo-spec">{{ o.printStrength || o.strengthGrade }} · {{ Number(o.dispatchVolume || 0).toFixed(0) }}m³</text>
              </view>
              <view v-if="!lineProducingOrders(l.lineId).length" class="line-idle">当前无在产车辆</view>
            </view>

            <view class="line-foot">
              <view
                class="btn-sm"
                :class="stationStore.isGroupScope || !dispatchableTasks.length ? 'btn-sm-disabled' : 'btn-sm-primary'"
                @tap="openLineQuickDispatch(l.lineId)"
              >
                + 派车到此线
              </view>
            </view>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 3. 主工作区三段式切换（吸顶分段栏） -->
    <view class="main-tabs">
      <view
        class="main-tab"
        :class="activeSection === 'tasks' ? 'main-tab-active' : ''"
        @tap="activeSection = 'tasks'"
      >
        生产任务 ({{ nonVoidTasks.length }})
      </view>
      <view
        class="main-tab"
        :class="activeSection === 'trucks' ? 'main-tab-active' : ''"
        @tap="activeSection = 'trucks'"
      >
        搅拌车池 ({{ queueBoard.length }})
      </view>
      <view
        class="main-tab"
        :class="activeSection === 'orders' ? 'main-tab-active' : ''"
        @tap="activeSection = 'orders'"
      >
        实时运单 ({{ recentOrders.length }})
      </view>
    </view>

    <view class="content-body">
      <!-- ==================== TAB 1: 生产任务 ==================== -->
      <view v-if="activeSection === 'tasks'">
        <!-- 状态胶囊 + 搜索 -->
        <view class="filter-bar">
          <view class="pill-group">
            <view
              v-for="tab in taskTabs"
              :key="tab.value"
              class="pill-item"
              :class="taskTab === tab.value ? 'pill-active' : ''"
              @tap="taskTab = tab.value"
            >
              {{ tab.label }}({{ tab.count }})
            </view>
          </view>
          <view class="search-box">
            <input
              v-model="taskKeyword"
              class="search-ipt"
              placeholder="搜任务号 / 项目 / 工地 / 部位 / 强度"
              confirm-type="search"
            />
            <text v-if="taskKeyword" class="search-clear" @tap="taskKeyword = ''">✕</text>
          </view>
        </view>

        <!-- 任务卡片流 -->
        <view v-for="t in displayTasks" :key="String(t.taskId)" class="card task-card">
          <!-- 顶部：任务号 + 方式 + 站点 + 状态 -->
          <view class="row-between card-top">
            <view class="row-center flex-1">
              <text class="task-no tabular">{{ t.taskNo }}</text>
              <text class="tag" :class="t.taskSource === '2' ? 'tag-warning' : 'tag-primary'">
                {{ t.taskSource === '2' ? '现金' : '合同' }}
              </text>
              <text v-if="t.stationName" class="station-mini truncate">{{ t.stationName }}</text>
            </view>
            <text class="tag shrink-0" :class="taskStatusClass(t)">{{ taskStatusText(t) }}</text>
          </view>

          <!-- 项目 / 客户（严格 2 行单行截断） -->
          <view class="info-block">
            <view class="proj-line truncate">{{ t.projectName || '-' }}</view>
            <view class="cust-line truncate">{{ t.customerName || '-' }}</view>
          </view>

          <!-- 工地 / 部位（严格 2 行单行截断） -->
          <view class="site-box">
            <view class="row-center">
              <text class="mini-badge badge-site">工地</text>
              <text class="site-txt truncate flex-1">{{ t.constructionName || '-' }}</text>
            </view>
            <view class="row-center mt-6">
              <text class="mini-badge badge-part">部位</text>
              <text class="part-txt truncate flex-1">{{ t.pourPart || '-' }}</text>
            </view>
          </view>

          <!-- 打印强度 / 施工方式 / 坍落度 / 骨料粒径 -->
          <view class="spec-row">
            <text class="tag tag-solid-primary">{{ t.printStrength || t.strengthGrade }}</text>
            <text v-if="t.pourMethod || t.pourMethodLabel" class="tag tag-success">
              {{ pourMethodLabel(t.pourMethod, t.pourMethodLabel) }}
            </text>
            <text v-if="t.slump" class="spec-sub tabular">{{ t.slump }}</text>
            <text v-if="t.aggregateSpec" class="spec-sub">{{ t.aggregateSpec }}</text>
          </view>

          <!-- 供货进度条（左侧已供/计划，右侧已供车次 + 在途/运距） -->
          <view class="progress-wrap tabular">
            <view class="row-between prog-nums">
              <text>
                <text class="prog-sup">{{ Number(t.suppliedVolume || 0).toFixed(0) }}</text>
                <text class="prog-plan">/{{ Number(t.planVolume || 0).toFixed(0) }}m³</text>
              </text>
              <view class="row-center">
                <text v-if="activeTripsForTask(t.taskId) > 0" class="tag tag-primary">在途 {{ activeTripsForTask(t.taskId) }}车</text>
                <text class="prog-trips">{{ Number(t.suppliedTrips || 0) }}车</text>
                <text v-if="t.distanceKm" class="prog-dist">· {{ t.distanceKm }}km</text>
              </view>
            </view>
            <view class="prog-track">
              <view class="prog-fill" :class="taskPct(t) >= 90 || t.taskStatus === '2' ? 'prog-fill-ok' : ''" :style="{ width: taskPct(t) + '%' }" />
            </view>
          </view>

          <!-- 卡片底部操作区：完工/重开 + 醒目一键派车 -->
          <view class="card-actions">
            <view
              v-if="t.taskStatus === '1' || t.taskStatus === '0'"
              class="btn-sm btn-sm-outline"
              :class="stationStore.isGroupScope ? 'btn-sm-disabled' : ''"
              @tap="handleCompleteTask(t)"
            >
              完工结单
            </view>
            <view
              v-else-if="t.taskStatus === '2'"
              class="btn-sm btn-sm-outline"
              :class="stationStore.isGroupScope ? 'btn-sm-disabled' : ''"
              @tap="handleReopenTask(t)"
            >
              重新开启
            </view>
            <view
              class="btn-sm flex-1"
              :class="stationStore.isGroupScope || !isTaskDispatchable(t) ? 'btn-sm-disabled' : 'btn-sm-primary'"
              @tap="openTaskDispatch(t)"
            >
              立即派车
            </view>
          </view>
        </view>

        <view v-if="!loading && !displayTasks.length" class="empty-box">当前条件下暂无生产任务</view>
      </view>

      <!-- ==================== TAB 2: 搅拌车池 ==================== -->
      <view v-else-if="activeSection === 'trucks'">
        <view class="filter-bar">
          <view class="pill-group">
            <view
              v-for="tt in truckTabs"
              :key="tt.value"
              class="pill-item"
              :class="truckTab === tt.value ? 'pill-active' : ''"
              @tap="truckTab = tt.value"
            >
              {{ tt.label }}({{ tt.count }})
            </view>
          </view>
          <view class="search-box">
            <input v-model="truckKeyword" class="search-ipt" placeholder="搜车号 / 车牌 / 司机" />
            <text v-if="truckKeyword" class="search-clear" @tap="truckKeyword = ''">✕</text>
          </view>
        </view>

        <view
          v-for="q in filteredTrucks"
          :key="String(q.vehicleId)"
          class="card truck-card"
          :class="selectedBatchTruckIds.includes(String(q.vehicleId)) ? 'card-active' : ''"
          @tap="q.queueStatus === '1' && toggleBatchTruck(q.vehicleId)"
        >
          <view class="row-between">
            <view class="row-center flex-1">
              <text v-if="q.queueStatus === '1'" class="check-box">
                {{ selectedBatchTruckIds.includes(String(q.vehicleId)) ? '☑' : '☐' }}
              </text>
              <text v-if="vehicleCodeOf(q)" class="tag tag-primary tabular">{{ vehicleCodeOf(q) }}</text>
              <text class="truck-no tabular">{{ q.vehicleNo }}</text>
              <text class="truck-drv truncate">{{ q.driverName || '未排班' }}</text>
            </view>
            <text class="tag shrink-0" :class="queueStatusClass(q.queueStatus)">
              {{ q.queueStatus === '1' && q.queueSeq ? `#${q.queueSeq} 排队` : queueStatusLabel(q.queueStatus) }}
            </text>
          </view>

          <view class="row-between truck-sub tabular">
            <text>罐容 {{ Number(q.capacityM3 || 12) }}m³ {{ q.preferredLineId ? `· 偏好 ${shortLineName('', q.preferredLineId)}` : '' }}</text>
            <view class="row-center">
              <view
                v-if="q.queueStatus === '1'"
                class="btn-sm"
                :class="stationStore.isGroupScope || !dispatchableTasks.length ? 'btn-sm-disabled' : 'btn-sm-primary'"
                @tap.stop="openTruckDispatch(q)"
              >
                派车
              </view>
              <view
                v-else-if="q.queueStatus === '5'"
                class="btn-sm"
                :class="stationStore.isGroupScope ? 'btn-sm-disabled' : 'btn-sm-success'"
                @tap.stop="handleRequeue(q)"
              >
                回站重排
              </view>
              <view
                v-else-if="q.queueStatus === '2' && orderByIdMap.get(String(q.currentOrderId))"
                class="btn-sm btn-sm-primary"
                @tap.stop="handleAdvanceOrder(orderByIdMap.get(String(q.currentOrderId)), '2')"
              >
                确认出站
              </view>
            </view>
          </view>
        </view>

        <view v-if="!loading && !filteredTrucks.length" class="empty-box">当前状态下暂无搅拌车</view>

        <!-- 多车连派悬浮条 -->
        <view v-if="selectedBatchTruckIds.length > 0" class="batch-float">
          <text class="batch-tip">已选 {{ selectedBatchTruckIds.length }} 台排队车</text>
          <view class="row-center">
            <view class="btn-sm btn-sm-outline" @tap="selectedBatchTruckIds = []">清空</view>
            <view class="btn-sm btn-sm-primary" @tap="openBatchFromTrucks">连派发车</view>
          </view>
        </view>
      </view>

      <!-- ==================== TAB 3: 实时运单 ==================== -->
      <view v-else>
        <view class="filter-bar">
          <view class="pill-group">
            <view
              v-for="ot in orderTabs"
              :key="ot.value"
              class="pill-item"
              :class="orderStatusFilter === ot.value ? 'pill-active' : ''"
              @tap="orderStatusFilter = ot.value"
            >
              {{ ot.label }}
            </view>
          </view>
          <view class="search-box">
            <input v-model="orderKeyword" class="search-ipt" placeholder="搜运单号 / 车号 / 车牌 / 司机 / 项目" />
            <text v-if="orderKeyword" class="search-clear" @tap="orderKeyword = ''">✕</text>
          </view>
        </view>

        <view v-for="o in visibleOrders" :key="String(o.taskOrderId)" class="card order-card">
          <view class="row-between card-top">
            <view class="row-center flex-1 tabular">
              <text class="task-no">{{ o.orderNo }}</text>
              <text v-if="o.lineId" class="tag tag-info">{{ shortLineName(lineMap.get(String(o.lineId)), o.lineId) }}</text>
              <text class="trip-seq">第{{ o.tripSeq || 1 }}车</text>
            </view>
            <view class="row-center shrink-0">
              <text v-if="o.orderStatus === '3' && Number(o.waitMinutes || 0) >= 30" class="tag tag-danger tabular">
                压车{{ o.waitMinutes }}分
              </text>
              <text class="tag" :class="orderStatusClass(o.orderStatus)">{{ orderStatusLabel(o.orderStatus) }}</text>
            </view>
          </view>

          <!-- 车号 / 车牌 / 司机 + 派单/累计 -->
          <view class="row-between order-veh-row tabular">
            <view class="row-center flex-1">
              <text v-if="vehicleCodeOf(o)" class="tag tag-primary">{{ vehicleCodeOf(o) }}</text>
              <text class="truck-no">{{ o.vehicleNo }}</text>
              <text class="truck-drv truncate">{{ o.driverName || '-' }}</text>
            </view>
            <text class="order-vol">
              <text class="prog-sup">{{ Number(o.dispatchVolume || 0).toFixed(1) }}</text>/{{ Number(o.cumVolume || 0).toFixed(1) }}m³
            </text>
          </view>

          <!-- 项目/工地/部位 -->
          <view class="order-site">
            <view class="proj-line truncate">{{ o.projectName || '-' }} {{ o.customerName ? `(${o.customerName})` : '' }}</view>
            <view class="cust-line truncate">{{ o.constructionName || '-' }} · {{ o.pourPart || '-' }}</view>
          </view>

          <!-- 强度 + 施工方式 + 时间 + 节点推进 -->
          <view class="row-between order-foot">
            <view class="row-center flex-1">
              <text class="tag tag-solid-primary">{{ o.printStrength || o.strengthGrade }}{{ o.productType === '2' ? '·砂' : '' }}</text>
              <text v-if="o.pourMethod || o.pourMethodLabel" class="tag tag-success">
                {{ pourMethodLabel(o.pourMethod, o.pourMethodLabel) }}
              </text>
              <text class="order-time tabular">{{ fmtTimeHM(o.leaveTime || o.createTime) }}</text>
            </view>
            <view v-if="!stationStore.isGroupScope" class="shrink-0">
              <view v-if="o.orderStatus === '0'" class="btn-sm btn-sm-primary" @tap="handleAdvanceOrder(o, '1')">开始生产</view>
              <view v-else-if="o.orderStatus === '1'" class="btn-sm btn-sm-primary" @tap="handleAdvanceOrder(o, '2')">确认出站</view>
              <view v-else-if="o.orderStatus === '2'" class="btn-sm btn-sm-outline" @tap="handleAdvanceOrder(o, '3')">到达工地</view>
              <view v-else-if="o.orderStatus === '3'" class="btn-sm btn-sm-success" @tap="handleAdvanceOrder(o, '4')">确认回站</view>
            </view>
          </view>
        </view>

        <view v-if="!loading && !visibleOrders.length" class="empty-box">当前条件下暂无发车运单</view>
      </view>
    </view>

    <!-- 底部极速派车弹层 -->
    <QuickDispatchSheet
      v-model:visible="sheetVisible"
      :task="sheetTask"
      :line-options="lineOptions"
      :queued-trucks="queuedTrucks"
      :preset-line-id="sheetPresetLineId"
      :preset-truck-ids="sheetPresetTruckIds"
      :vehicle-code-of="vehicleCodeOf"
      @success="loadAll"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import StationBar from '@/components/StationBar.vue';
import QuickDispatchSheet from '@/components/QuickDispatchSheet.vue';
import {
  advanceTaskOrderNode,
  completeTask,
  listTask,
  listTaskOrder,
  listVehicleQueueBoard,
  optionProductionLine,
  optionVehicle,
  reopenTask,
  requeueVehicle
} from '@/api/dispatch';
import { useStationStore } from '@/stores/station';
import { getToken } from '@/utils/auth';
import {
  fmtTimeHM,
  orderStatusClass,
  orderStatusLabel,
  pourMethodLabel,
  queueStatusClass,
  queueStatusLabel,
  shortLineName
} from '@/utils/format';

const stationStore = useStationStore();

const loading = ref(false);
const activeSection = ref<'tasks' | 'trucks' | 'orders'>('tasks');
const taskTab = ref<'1' | '0' | '2' | 'all'>('1');
const taskKeyword = ref('');
const truckTab = ref<'queue' | 'loading' | 'transit' | 'return' | 'all'>('queue');
const truckKeyword = ref('');
const orderStatusFilter = ref('');
const orderKeyword = ref('');
const selectedBatchTruckIds = ref<string[]>([]);

const allTasks = shallowRef<any[]>([]);
const queueBoard = shallowRef<any[]>([]);
const recentOrders = shallowRef<any[]>([]);
const lineOptions = shallowRef<any[]>([]);
const vehicleOptions = shallowRef<any[]>([]);

// 派车弹层状态
const sheetVisible = ref(false);
const sheetTask = ref<any>(null);
const sheetPresetLineId = ref<string | number | null>(null);
const sheetPresetTruckIds = ref<(string | number)[]>([]);

const lineMap = computed(() => new Map(lineOptions.value.map((l) => [String(l.lineId), l.lineName])));
const orderByIdMap = computed(() => new Map(recentOrders.value.map((o) => [String(o.taskOrderId), o])));

const vehicleCodeIndex = computed(() => {
  const byId = new Map<string, string>();
  const byNo = new Map<string, string>();
  for (const v of vehicleOptions.value) {
    if (!v.vehicleCode) continue;
    if (v.vehicleId) byId.set(String(v.vehicleId), String(v.vehicleCode));
    if (v.vehicleNo) byNo.set(String(v.vehicleNo), String(v.vehicleCode));
  }
  return { byId, byNo };
});

function vehicleCodeOf(row: any): string {
  if (!row) return '';
  if (row.vehicleCode) return String(row.vehicleCode);
  if (row.vehicleId && vehicleCodeIndex.value.byId.has(String(row.vehicleId))) {
    return vehicleCodeIndex.value.byId.get(String(row.vehicleId)) || '';
  }
  if (row.vehicleNo && vehicleCodeIndex.value.byNo.has(String(row.vehicleNo))) {
    return vehicleCodeIndex.value.byNo.get(String(row.vehicleNo)) || '';
  }
  return '';
}

function isTaskDispatchable(t: any): boolean {
  if (!t || t.taskStatus !== '1') return false;
  if (['0', '2'].includes(String(t.auditStatus ?? ''))) return false;
  if (Array.isArray(t.recipeLines) && t.recipeLines.length > 0) {
    return t.recipeLines.some(
      (l: any) => Boolean(l?.prodRecipeId) && l.runStatus === '0' && !['0', '2'].includes(String(l.auditStatus ?? ''))
    );
  }
  return true;
}

function taskStatusText(t: any): string {
  if (t.taskStatus === '2') return '已完工';
  if (t.taskStatus === '9') return '已作废';
  if (t.auditStatus === '0') return '待审核';
  if (t.auditStatus === '2') return '已驳回';
  if (isTaskDispatchable(t)) return '可派车';
  return '待配比';
}

function taskStatusClass(t: any): string {
  if (t.taskStatus === '2') return 'tag-success';
  if (t.taskStatus === '9' || t.auditStatus === '2') return 'tag-danger';
  if (isTaskDispatchable(t)) return 'tag-primary';
  return 'tag-warning';
}

function taskPct(t: any): number {
  const plan = Number(t.planVolume || 0);
  if (plan <= 0) return 0;
  return Math.min(100, Math.round((Number(t.suppliedVolume || 0) / plan) * 100));
}

const dispatchableTasks = computed(() => allTasks.value.filter(isTaskDispatchable));
const pendingTasks = computed(() => allTasks.value.filter((t) => ['0', '1'].includes(t.taskStatus) && !isTaskDispatchable(t)));
const completedTasks = computed(() => allTasks.value.filter((t) => t.taskStatus === '2'));
const nonVoidTasks = computed(() => allTasks.value.filter((t) => t.taskStatus !== '9'));

const taskTabs = computed(() => [
  { label: '可派', value: '1' as const, count: dispatchableTasks.value.length },
  { label: '待配', value: '0' as const, count: pendingTasks.value.length },
  { label: '完工', value: '2' as const, count: completedTasks.value.length },
  { label: '全部', value: 'all' as const, count: nonVoidTasks.value.length }
]);

const displayTasks = computed(() => {
  let list =
    taskTab.value === '1'
      ? dispatchableTasks.value
      : taskTab.value === '0'
        ? pendingTasks.value
        : taskTab.value === '2'
          ? completedTasks.value
          : nonVoidTasks.value;
  const kw = taskKeyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter((t) =>
      [t.taskNo, t.projectName, t.customerName, t.constructionName, t.pourPart, t.printStrength, t.strengthGrade].some((f) =>
        String(f || '').toLowerCase().includes(kw)
      )
    );
  }
  return list;
});

const totalSuppliedVol = computed(() => dispatchableTasks.value.reduce((s, t) => s + Number(t.suppliedVolume || 0), 0));
const totalPlanVol = computed(() => dispatchableTasks.value.reduce((s, t) => s + Number(t.planVolume || 0), 0));

const lineOrdersIndex = computed(() => {
  const producing = new Map<string, any[]>();
  const tripsByTask = new Map<string, number>();
  for (const o of recentOrders.value) {
    const st = String(o.orderStatus ?? '');
    if (st === '0' || st === '1') {
      const lid = String(o.lineId);
      const arr = producing.get(lid) || [];
      arr.push(o);
      producing.set(lid, arr);
    }
    if (st === '0' || st === '1' || st === '2' || st === '3') {
      const tid = String(o.taskId);
      tripsByTask.set(tid, (tripsByTask.get(tid) || 0) + 1);
    }
  }
  return { producing, tripsByTask };
});

const EMPTY: any[] = [];
const lineProducingOrders = (lineId: any) => lineOrdersIndex.value.producing.get(String(lineId)) || EMPTY;
const activeTripsForTask = (taskId: any) => lineOrdersIndex.value.tripsByTask.get(String(taskId)) || 0;
const activeLineCount = computed(() => lineOptions.value.filter((l) => lineProducingOrders(l.lineId).length > 0).length);

const queuedTrucks = computed(() =>
  queueBoard.value.filter((q) => q.queueStatus === '1').sort((a, b) => Number(a.queueSeq || 999) - Number(b.queueSeq || 999))
);
const loadingTrucks = computed(() => queueBoard.value.filter((q) => q.queueStatus === '2'));
const transitSiteTrucks = computed(() => queueBoard.value.filter((q) => ['3', '4'].includes(q.queueStatus)));
const returningTrucks = computed(() => queueBoard.value.filter((q) => q.queueStatus === '5'));

const truckTabs = computed(() => [
  { label: '排队', value: 'queue' as const, count: queuedTrucks.value.length },
  { label: '生产', value: 'loading' as const, count: loadingTrucks.value.length },
  { label: '在途', value: 'transit' as const, count: transitSiteTrucks.value.length },
  { label: '回程', value: 'return' as const, count: returningTrucks.value.length },
  { label: '全部', value: 'all' as const, count: queueBoard.value.length }
]);

const filteredTrucks = computed(() => {
  let list =
    truckTab.value === 'queue'
      ? queuedTrucks.value
      : truckTab.value === 'loading'
        ? loadingTrucks.value
        : truckTab.value === 'transit'
          ? transitSiteTrucks.value
          : truckTab.value === 'return'
            ? returningTrucks.value
            : queueBoard.value;
  const kw = truckKeyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter((q) =>
      [vehicleCodeOf(q), q.vehicleNo, q.driverName].some((f) => String(f || '').toLowerCase().includes(kw))
    );
  }
  return list;
});

const orderTabs = [
  { label: '全部', value: '' },
  { label: '生产中', value: '1' },
  { label: '运输中', value: '2' },
  { label: '工地内', value: '3' },
  { label: '已回站', value: '4' }
];

const visibleOrders = computed(() => {
  let list = recentOrders.value;
  if (orderStatusFilter.value) {
    list = list.filter((o) => String(o.orderStatus) === orderStatusFilter.value);
  }
  const kw = orderKeyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter((o) =>
      [o.orderNo, vehicleCodeOf(o), o.vehicleNo, o.driverName, o.projectName, o.pourPart].some((f) =>
        String(f || '').toLowerCase().includes(kw)
      )
    );
  }
  return list;
});

async function loadAll() {
  if (!getToken()) {
    uni.reLaunch({ url: '/pages/login/index' });
    return;
  }
  if (!stationStore.loaded) {
    await stationStore.loadScope();
  }
  loading.value = true;
  try {
    const [tRes, qRes, oRes, lRes, vRes] = await Promise.all([
      listTask({ pageNum: 1, pageSize: 60 }),
      listVehicleQueueBoard(),
      listTaskOrder({ pageNum: 1, pageSize: 50 }),
      optionProductionLine({ status: '0' }),
      optionVehicle()
    ]);
    allTasks.value = tRes.data?.rows || [];
    queueBoard.value = Array.isArray(qRes.data) ? qRes.data : [];
    recentOrders.value = oRes.data?.rows || [];
    lineOptions.value = Array.isArray(lRes.data) ? lRes.data : [];
    vehicleOptions.value = Array.isArray(vRes.data) ? vRes.data : [];
  } finally {
    loading.value = false;
    uni.stopPullDownRefresh();
  }
}

function openTaskDispatch(t: any) {
  if (stationStore.isGroupScope) {
    uni.showToast({ title: '集团视角只读，请先切换具体搅拌站', icon: 'none' });
    return;
  }
  if (!isTaskDispatchable(t)) {
    uni.showToast({ title: '当前任务状态暂不可派车', icon: 'none' });
    return;
  }
  sheetTask.value = t;
  sheetPresetLineId.value = null;
  sheetPresetTruckIds.value = selectedBatchTruckIds.value.length ? [...selectedBatchTruckIds.value] : [];
  sheetVisible.value = true;
}

function openLineQuickDispatch(lineId: any) {
  if (stationStore.isGroupScope || !dispatchableTasks.value.length) return;
  sheetTask.value = dispatchableTasks.value[0];
  sheetPresetLineId.value = lineId;
  sheetPresetTruckIds.value = [];
  sheetVisible.value = true;
}

function openTruckDispatch(q: any) {
  if (stationStore.isGroupScope || !dispatchableTasks.value.length) {
    uni.showToast({ title: '暂无可派车任务或当前为集团只读', icon: 'none' });
    return;
  }
  sheetTask.value = dispatchableTasks.value[0];
  sheetPresetLineId.value = q.preferredLineId || null;
  sheetPresetTruckIds.value = [q.vehicleId];
  sheetVisible.value = true;
}

function toggleBatchTruck(vid: any) {
  const id = String(vid);
  if (selectedBatchTruckIds.value.includes(id)) {
    selectedBatchTruckIds.value = selectedBatchTruckIds.value.filter((x) => x !== id);
  } else {
    selectedBatchTruckIds.value = [...selectedBatchTruckIds.value, id];
  }
}

function openBatchFromTrucks() {
  if (stationStore.isGroupScope || !dispatchableTasks.value.length) {
    uni.showToast({ title: '请先切至具体站点且确保有可派车任务', icon: 'none' });
    return;
  }
  sheetTask.value = dispatchableTasks.value[0];
  sheetPresetLineId.value = null;
  sheetPresetTruckIds.value = [...selectedBatchTruckIds.value];
  sheetVisible.value = true;
}

async function handleCompleteTask(t: any) {
  if (stationStore.isGroupScope) return;
  uni.showModal({
    title: '确认完工结单',
    content: `确定将任务 ${t.taskNo}（${t.projectName}）标记为已完工？`,
    success: async (res) => {
      if (!res.confirm) return;
      await completeTask(t.taskId);
      uni.showToast({ title: '已标记完工', icon: 'success' });
      loadAll();
    }
  });
}

async function handleReopenTask(t: any) {
  if (stationStore.isGroupScope) return;
  await reopenTask(t.taskId);
  uni.showToast({ title: '任务已重开', icon: 'success' });
  loadAll();
}

async function handleRequeue(q: any) {
  if (stationStore.isGroupScope) return;
  await requeueVehicle(q.vehicleId);
  uni.showToast({ title: `${q.vehicleNo} 已回站重排`, icon: 'success' });
  loadAll();
}

async function handleAdvanceOrder(o: any, nextStatus: string) {
  if (!o) return;
  await advanceTaskOrderNode(o.taskOrderId, nextStatus);
  uni.showToast({ title: `已更新为「${orderStatusLabel(nextStatus)}」`, icon: 'success' });
  loadAll();
}

watch(
  () => stationStore.switchVersion,
  () => {
    selectedBatchTruckIds.value = [];
    loadAll();
  }
);

onShow(() => {
  loadAll();
});

onPullDownRefresh(() => {
  loadAll();
});
</script>

<style scoped lang="scss">
.group-alert {
  margin: 14rpx 20rpx 0;
  padding: 14rpx 20rpx;
  border-radius: 14rpx;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
  font-size: 23rpx;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14rpx;
  padding: 18rpx 20rpx 8rpx;
}
.kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18rpx;
  padding: 18rpx 20rpx;
}
.kpi-lbl {
  font-size: 22rpx;
  color: #64748b;
}
.kpi-val {
  font-size: 36rpx;
  font-weight: 700;
  color: #0f172a;
  margin-top: 6rpx;
}
.kpi-unit {
  font-size: 22rpx;
  font-weight: 500;
  color: #64748b;
  margin-left: 4rpx;
}
.text-blue {
  color: #2563eb;
}
.text-emerald {
  color: #059669;
}
.text-amber {
  color: #d97706;
}

.section-block {
  padding: 14rpx 0 6rpx;
}
.section-head {
  padding: 0 22rpx 12rpx;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}
.section-sub {
  font-size: 21rpx;
  color: #94a3b8;
}

.line-scroll {
  width: 100%;
  white-space: nowrap;
}
.line-row {
  display: inline-flex;
  gap: 14rpx;
  padding: 0 20rpx 6rpx;
}
.line-card {
  width: 380rpx;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18rpx;
  padding: 18rpx;
  display: inline-flex;
  flex-direction: column;
  gap: 12rpx;
  vertical-align: top;
}
.line-card-busy {
  border-color: #93c5fd;
  background: #f8fbff;
}
.line-badge {
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  background: #0f172a;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
}
.line-name {
  font-size: 25rpx;
  font-weight: 700;
  color: #0f172a;
  max-width: 180rpx;
}
.line-body {
  min-height: 76rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.line-order-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8rpx 12rpx;
  border-radius: 10rpx;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  font-size: 22rpx;
}
.lo-veh {
  font-weight: 700;
  color: #1e3a8a;
}
.lo-spec {
  color: #2563eb;
  font-weight: 600;
}
.line-idle {
  font-size: 22rpx;
  color: #94a3b8;
  padding: 14rpx 0;
}
.line-foot {
  display: flex;
  justify-content: flex-end;
}

.main-tabs {
  margin: 14rpx 20rpx 0;
  padding: 6rpx;
  background: #e2e8f0;
  border-radius: 16rpx;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6rpx;
}
.main-tab {
  height: 64rpx;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 25rpx;
  font-weight: 600;
  color: #475569;
}
.main-tab-active {
  background: #ffffff;
  color: #2563eb;
  box-shadow: 0 2rpx 6rpx rgba(15, 23, 42, 0.08);
}

.content-body {
  padding: 16rpx 20rpx 0;
}

.filter-bar {
  margin-bottom: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}
.pill-item {
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  font-size: 23rpx;
  font-weight: 600;
  color: #475569;
}
.pill-active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}
.search-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14rpx;
  padding: 0 20rpx;
  height: 68rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.search-ipt {
  flex: 1;
  font-size: 26rpx;
  color: #0f172a;
}
.search-clear {
  font-size: 24rpx;
  color: #94a3b8;
  padding: 8rpx;
}

.card-top {
  padding-bottom: 12rpx;
  border-bottom: 1px solid #f1f5f9;
}
.task-no {
  font-size: 25rpx;
  font-weight: 700;
  color: #0f172a;
}
.station-mini {
  font-size: 21rpx;
  color: #64748b;
  max-width: 180rpx;
}

.info-block {
  margin-top: 12rpx;
}
.proj-line {
  font-size: 29rpx;
  font-weight: 700;
  color: #0f172a;
}
.cust-line {
  font-size: 23rpx;
  color: #64748b;
  margin-top: 4rpx;
}

.site-box {
  margin-top: 12rpx;
  padding: 12rpx 14rpx;
  border-radius: 12rpx;
  background: #f8fafc;
}
.mt-6 {
  margin-top: 6rpx;
}
.mini-badge {
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
  font-size: 20rpx;
  font-weight: 600;
  flex-shrink: 0;
}
.badge-site {
  background: #e2e8f0;
  color: #475569;
}
.badge-part {
  background: #dbeafe;
  color: #1d4ed8;
}
.site-txt {
  font-size: 25rpx;
  font-weight: 600;
  color: #1e293b;
}
.part-txt {
  font-size: 24rpx;
  color: #475569;
}

.spec-row {
  margin-top: 12rpx;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}
.spec-sub {
  font-size: 22rpx;
  color: #64748b;
}

.progress-wrap {
  margin-top: 14rpx;
}
.prog-nums {
  font-size: 23rpx;
  margin-bottom: 8rpx;
}
.prog-sup {
  font-weight: 700;
  color: #2563eb;
}
.prog-plan {
  color: #64748b;
}
.prog-trips {
  font-weight: 700;
  color: #0f172a;
}
.prog-dist {
  color: #94a3b8;
  font-size: 21rpx;
}
.prog-track {
  height: 10rpx;
  border-radius: 999rpx;
  background: #e2e8f0;
  overflow: hidden;
}
.prog-fill {
  height: 100%;
  border-radius: 999rpx;
  background: #2563eb;
}
.prog-fill-ok {
  background: #10b981;
}

.card-actions {
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 1px solid #f1f5f9;
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.check-box {
  font-size: 30rpx;
  color: #2563eb;
}
.truck-no {
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}
.truck-drv {
  font-size: 24rpx;
  color: #64748b;
}
.truck-sub {
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1px solid #f1f5f9;
  font-size: 23rpx;
  color: #64748b;
}

.batch-float {
  position: fixed;
  left: 20rpx;
  right: 20rpx;
  bottom: calc(120rpx + env(safe-area-inset-bottom));
  background: #0f172a;
  color: #ffffff;
  border-radius: 18rpx;
  padding: 18rpx 22rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 150;
  box-shadow: 0 12rpx 32rpx rgba(15, 23, 42, 0.25);
}
.batch-tip {
  font-size: 25rpx;
  font-weight: 600;
}

.trip-seq {
  font-size: 22rpx;
  font-weight: 600;
  color: #475569;
}
.order-veh-row {
  margin-top: 12rpx;
}
.order-vol {
  font-size: 25rpx;
  font-weight: 600;
  color: #475569;
}
.order-site {
  margin-top: 10rpx;
}
.order-foot {
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1px solid #f1f5f9;
}
.order-time {
  font-size: 22rpx;
  color: #94a3b8;
}
</style>
