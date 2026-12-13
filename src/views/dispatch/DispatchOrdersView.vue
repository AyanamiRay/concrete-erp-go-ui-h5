<template>
  <view class="sub-page">
    <TopNav
      title="实时运单"
      :show-search="true"
      :search-active="searchOpen || Boolean(keyword)"
      :refreshing="loading"
      @search="searchOpen = !searchOpen"
      @refresh="$emit('refresh')"
    />

    <view v-if="searchOpen" class="search-drawer">
      <input v-model="keyword" class="sd-ipt" placeholder="搜运单号 / 车牌 / 司机 / 项目" focus />
      <text v-if="keyword" class="sd-clear" @tap="keyword = ''">清空</text>
    </view>

    <view class="scroll-content">
      <view class="seg-bar">
        <view
          v-for="t in statusTabs"
          :key="t.value"
          class="seg-pill"
          :class="statusFilter === t.value ? 'seg-pill-active' : ''"
          @tap="statusFilter = t.value"
        >
          {{ t.label }}
        </view>
      </view>

      <view v-for="o in visibleOrders" :key="String(o.taskOrderId)" class="m-card">
        <!-- 第 1 行：车号/车牌/司机 + 压车预警 + 状态 -->
        <view class="row-between">
          <view class="row-center flex-1 tabular">
            <text v-if="vehicleCodeOf(o)" class="pill pill-blue">{{ vehicleCodeOf(o) }}</text>
            <text class="o-plate">{{ o.vehicleNo }}</text>
            <text class="o-drv truncate">{{ o.driverName || '-' }}</text>
          </view>
          <view class="row-center shrink-0">
            <text v-if="o.orderStatus === '3' && Number(o.waitMinutes || 0) >= 30" class="pill pill-red tabular">
              压{{ o.waitMinutes }}m
            </text>
            <text class="pill" :class="orderPillClass(o.orderStatus)">{{ orderStatusLabel(o.orderStatus) }}</text>
          </view>
        </view>

        <!-- 第 2 行：打印强度 + 方量 + 产线车次 + 时间 -->
        <view class="row-between o-spec tabular">
          <view class="row-center">
            <text class="pill pill-brand">{{ o.printStrength || o.strengthGrade }}{{ o.productType === '2' ? '·砂' : '' }}</text>
            <text class="o-vol">{{ Number(o.dispatchVolume || 0).toFixed(1) }}/{{ Number(o.cumVolume || 0).toFixed(0) }}m³</text>
            <text class="o-line">{{ shortLineName(lineMap.get(String(o.lineId)), o.lineId) }} · 第{{ o.tripSeq || 1 }}车</text>
          </view>
          <text class="o-time">{{ fmtTimeHM(o.leaveTime || o.createTime) }}</text>
        </view>

        <!-- 第 3 行：工地·部位 + 右侧单步推进按钮 -->
        <view class="row-between o-foot">
          <text class="o-site truncate flex-1">{{ o.constructionName || '-' }} · {{ o.pourPart || '-' }}</text>
          <view v-if="!stationStore.isGroupScope" class="shrink-0">
            <view v-if="o.orderStatus === '0'" class="action-btn action-btn-primary" style="height: 30px; font-size: 12px;" @tap="doAdvance(o, '1')">开始生产</view>
            <view v-else-if="o.orderStatus === '1'" class="action-btn action-btn-primary" style="height: 30px; font-size: 12px;" @tap="doAdvance(o, '2')">确认出站</view>
            <view v-else-if="o.orderStatus === '2'" class="action-btn action-btn-ghost" style="height: 30px; font-size: 12px;" @tap="doAdvance(o, '3')">到达工地</view>
            <view v-else-if="o.orderStatus === '3'" class="action-btn action-btn-success" style="height: 30px; font-size: 12px;" @tap="doAdvance(o, '4')">确认回站</view>
          </view>
        </view>
      </view>

      <view v-if="!loading && !visibleOrders.length" class="empty-state">
        <AppIcon name="list" :size="36" color="#cbd5e1" />
        <text class="empty-title">暂无实时发车运单</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import AppIcon from '@/components/ui/AppIcon.vue';
import { advanceTaskOrderNode } from '@/api/dispatch';
import { useStationStore } from '@/stores/station';
import { fmtTimeHM, orderStatusLabel, shortLineName } from '@/utils/format';

const props = defineProps<{
  loading: boolean;
  recentOrders: any[];
  lineOptions: any[];
  vehicleCodeOf: (row: any) => string;
}>();

const emit = defineEmits<{ (e: 'refresh'): void }>();

const stationStore = useStationStore();
const searchOpen = ref(false);
const keyword = ref('');
const statusFilter = ref('');

const lineMap = computed(() => new Map(props.lineOptions.map((l) => [String(l.lineId), l.lineName])));

const statusTabs = [
  { label: '全部', value: '' },
  { label: '生产中', value: '1' },
  { label: '运输中', value: '2' },
  { label: '工地内', value: '3' },
  { label: '已回站', value: '4' }
];

const visibleOrders = computed(() => {
  let list = props.recentOrders;
  if (statusFilter.value) list = list.filter((o) => String(o.orderStatus) === statusFilter.value);
  const kw = keyword.value.trim().toLowerCase();
  if (kw) {
    list = list.filter((o) =>
      [o.orderNo, props.vehicleCodeOf(o), o.vehicleNo, o.driverName, o.projectName, o.constructionName, o.pourPart].some((f) =>
        String(f || '').toLowerCase().includes(kw)
      )
    );
  }
  return list;
});

function orderPillClass(st?: string) {
  if (st === '4' || st === '5') return 'pill-green';
  if (st === '1') return 'pill-amber';
  if (st === '2' || st === '3') return 'pill-blue';
  if (st === '9') return 'pill-red';
  return 'pill-gray';
}

async function doAdvance(o: any, nextStatus: string) {
  await advanceTaskOrderNode(o.taskOrderId, nextStatus);
  uni.showToast({ title: `已更新为「${orderStatusLabel(nextStatus)}」`, icon: 'success' });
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

.o-plate {
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}
.o-drv {
  font-size: 13px;
  color: #64748b;
}
.o-spec {
  margin-top: 8px;
}
.o-vol {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}
.o-line {
  font-size: 12px;
  color: #64748b;
}
.o-time {
  font-size: 12px;
  color: #94a3b8;
}
.o-foot {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #f1f5f9;
}
.o-site {
  font-size: 12px;
  color: #64748b;
}
</style>
