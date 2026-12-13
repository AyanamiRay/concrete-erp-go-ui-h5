<template>
  <view class="app-shell">
    <!-- ==================== 1. 调度员工作台 ==================== -->
    <template v-if="roleStore.currentRole === 'dispatch'">
      <DispatchTasksView
        v-if="roleStore.activeTab === 'dispatch_tasks'"
        :loading="dispatchLoading"
        :all-tasks="allTasks"
        :line-options="lineOptions"
        :queued-trucks="queuedTrucks"
        :recent-orders="recentOrders"
        :vehicle-code-of="vehicleCodeOf"
        @refresh="loadDispatchData"
        @dispatch="openDispatchSheet"
        @go-trucks="roleStore.switchTab('dispatch_trucks')"
      />
      <DispatchTrucksView
        v-else-if="roleStore.activeTab === 'dispatch_trucks'"
        :loading="dispatchLoading"
        :queue-board="queueBoard"
        :recent-orders="recentOrders"
        :vehicle-code-of="vehicleCodeOf"
        @refresh="loadDispatchData"
        @dispatch-truck="openTruckDispatch"
        @dispatch-batch="openBatchDispatch"
      />
      <DispatchOrdersView
        v-else-if="roleStore.activeTab === 'dispatch_orders'"
        :loading="dispatchLoading"
        :recent-orders="recentOrders"
        :line-options="lineOptions"
        :vehicle-code-of="vehicleCodeOf"
        @refresh="loadDispatchData"
      />
      <MineView v-else />

      <DispatchSheet
        v-model:visible="sheetVisible"
        :task="sheetTask"
        :line-options="lineOptions"
        :queued-trucks="queuedTrucks"
        :preset-line-id="sheetLineId"
        :preset-truck-ids="sheetTruckIds"
        :vehicle-code-of="vehicleCodeOf"
        @success="loadDispatchData"
      />
    </template>

    <!-- ==================== 2. 工地端工作台 ==================== -->
    <template v-else-if="roleStore.currentRole === 'site'">
      <MineView v-if="roleStore.activeTab === 'mine'" />
      <SiteWorkspace
        v-else
        :active-tab="roleStore.activeTab"
        @badge="({ key, count }) => roleStore.setBadge(key, count)"
      />
    </template>

    <!-- ==================== 3. 司机端工作台 ==================== -->
    <template v-else-if="roleStore.currentRole === 'driver'">
      <MineView v-if="roleStore.activeTab === 'mine'" />
      <DriverWorkspace v-else :active-tab="roleStore.activeTab" />
    </template>

    <!-- ==================== 4. 质检实验室工作台 ==================== -->
    <template v-else-if="roleStore.currentRole === 'qc'">
      <MineView v-if="roleStore.activeTab === 'mine'" />
      <QcWorkspace
        v-else
        :active-tab="roleStore.activeTab"
        @badge="({ key, count }) => roleStore.setBadge(key, count)"
      />
    </template>

    <!-- ==================== 5. 站长 / 管理工作台 ==================== -->
    <template v-else-if="roleStore.currentRole === 'boss'">
      <MineView v-if="roleStore.activeTab === 'mine'" />
      <BossWorkspace
        v-else
        :active-tab="roleStore.activeTab"
        @badge="({ key, count }) => roleStore.setBadge(key, count)"
      />
    </template>

    <!-- 角色动态底部导航（0ms 无闪烁切换） -->
    <RoleTabBar />
  </view>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import RoleTabBar from '@/components/ui/RoleTabBar.vue';
import DispatchTasksView from '@/views/dispatch/DispatchTasksView.vue';
import DispatchTrucksView from '@/views/dispatch/DispatchTrucksView.vue';
import DispatchOrdersView from '@/views/dispatch/DispatchOrdersView.vue';
import DispatchSheet from '@/views/dispatch/DispatchSheet.vue';
import SiteWorkspace from '@/views/site/SiteWorkspace.vue';
import DriverWorkspace from '@/views/driver/DriverWorkspace.vue';
import QcWorkspace from '@/views/qc/QcWorkspace.vue';
import BossWorkspace from '@/views/boss/BossWorkspace.vue';
import MineView from '@/views/common/MineView.vue';
import {
  listTask,
  listTaskOrder,
  listVehicleQueueBoard,
  optionProductionLine,
  optionVehicle
} from '@/api/dispatch';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { ROLE_CONFIGS, type MobileRoleKey, useRoleStore } from '@/stores/role';
import { getToken } from '@/utils/auth';

const authStore = useAuthStore();
const stationStore = useStationStore();
const roleStore = useRoleStore();

const dispatchLoading = ref(false);
const allTasks = shallowRef<any[]>([]);
const queueBoard = shallowRef<any[]>([]);
const recentOrders = shallowRef<any[]>([]);
const lineOptions = shallowRef<any[]>([]);
const vehicleOptions = shallowRef<any[]>([]);

const sheetVisible = ref(false);
const sheetTask = ref<any>(null);
const sheetLineId = ref<any>(null);
const sheetTruckIds = ref<any[]>([]);

const queuedTrucks = computed(() =>
  queueBoard.value.filter((q) => q.queueStatus === '1').sort((a, b) => Number(a.queueSeq || 999) - Number(b.queueSeq || 999))
);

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

async function loadDispatchData() {
  if (!getToken()) return;
  dispatchLoading.value = true;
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
    roleStore.setBadge('dispatch_trucks', queuedTrucks.value.length);
  } finally {
    dispatchLoading.value = false;
  }
}

function openDispatchSheet(payload: { task: any; lineId?: any }) {
  sheetTask.value = payload.task;
  sheetLineId.value = payload.lineId || null;
  sheetTruckIds.value = [];
  sheetVisible.value = true;
}

function openTruckDispatch(q: any) {
  const firstTask = allTasks.value.find((t) => t.taskStatus === '1');
  if (!firstTask) {
    uni.showToast({ title: '暂无可派车的进行中任务', icon: 'none' });
    return;
  }
  sheetTask.value = firstTask;
  sheetLineId.value = q.preferredLineId || null;
  sheetTruckIds.value = [q.vehicleId];
  sheetVisible.value = true;
}

function openBatchDispatch(ids: string[]) {
  const firstTask = allTasks.value.find((t) => t.taskStatus === '1');
  if (!firstTask) {
    uni.showToast({ title: '暂无可派车的进行中任务', icon: 'none' });
    return;
  }
  sheetTask.value = firstTask;
  sheetLineId.value = null;
  sheetTruckIds.value = ids;
  sheetVisible.value = true;
}

async function bootstrap() {
  if (!getToken()) {
    uni.reLaunch({ url: '/pages/login/index' });
    return;
  }
  if (!authStore.user) {
    await authStore.fetchUserInfo();
  }
  const allowed = roleStore.resolveFromUser(authStore.roles, authStore.permissions);
  if (!allowed.includes(roleStore.currentRole)) {
    roleStore.switchRole(allowed[0]);
  }
  if (!stationStore.loaded) {
    await stationStore.loadScope();
  }
  if (roleStore.currentRole === 'dispatch') {
    loadDispatchData();
  }
}

onLoad((query: any) => {
  const r = String(query?.role || '') as MobileRoleKey;
  if (r && ROLE_CONFIGS[r]) {
    roleStore.switchRole(r);
  }
});

onShow(() => {
  bootstrap();
});

watch(
  () => [stationStore.switchVersion, roleStore.currentRole],
  () => {
    if (roleStore.currentRole === 'dispatch' && getToken()) {
      loadDispatchData();
    }
  }
);
</script>
