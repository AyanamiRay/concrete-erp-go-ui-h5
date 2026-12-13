<template>
  <view class="sub-page">
    <TopNav
      :title="pageTitle"
      :show-search="activeTab !== 'driver_stats'"
      :search-active="searchOpen || Boolean(driverKw)"
      :refreshing="loading"
      @search="searchOpen = !searchOpen"
      @refresh="loadData"
    />

    <view v-if="searchOpen" class="search-drawer">
      <input v-model="driverKw" class="sd-ipt" placeholder="按司机姓名或车牌号筛选" confirm-type="search" @confirm="loadData" />
      <text class="sd-go" @tap="loadData">筛选</text>
    </view>

    <view class="scroll-content">
      <!-- ==================== TAB 1: 当前运单大拇指焦点卡 ==================== -->
      <view v-if="activeTab === 'driver_current'">
        <view v-if="activeOrder" class="focus-card">
          <view class="row-between">
            <text class="pill pill-amber">第 {{ activeOrder.tripSeq || 1 }} 车 · 进行中</text>
            <text class="fc-no tabular">{{ activeOrder.orderNo }}</text>
          </view>

          <view class="fc-hero tabular">
            <view class="fc-grade">{{ activeOrder.printStrength || activeOrder.strengthGrade }}</view>
            <view class="fc-vol">
              {{ Number(activeOrder.dispatchVolume || 0).toFixed(1) }}<text class="fc-unit">m³</text>
            </view>
          </view>

          <view class="fc-dest">
            <view class="row-center">
              <AppIcon name="pin" :size="16" color="#2563eb" />
              <text class="fc-site truncate flex-1">{{ activeOrder.constructionName || '-' }}</text>
            </view>
            <view class="fc-part">{{ activeOrder.pourPart || '-' }} · {{ activeOrder.projectName || '-' }}</view>
          </view>

          <view class="fc-meta-row tabular">
            <view class="fc-meta-cell">
              <text class="fcm-k">承运车辆</text>
              <text class="fcm-v">{{ activeOrder.vehicleCode ? `${activeOrder.vehicleCode}/` : '' }}{{ activeOrder.vehicleNo }}</text>
            </view>
            <view class="fc-meta-cell">
              <text class="fcm-k">当班司机</text>
              <text class="fcm-v">{{ activeOrder.driverName || '-' }}</text>
            </view>
            <view class="fc-meta-cell">
              <text class="fcm-k">本趟运费</text>
              <text class="fcm-v text-amber">¥{{ Number(activeOrder.freightAmount || 0).toFixed(0) }}</text>
            </view>
          </view>

          <!-- 进度节点步骤条 -->
          <view class="step-track">
            <view v-for="(s, idx) in nodeSteps" :key="s.code" class="st-node">
              <view class="st-dot" :class="Number(activeOrder.orderStatus || 0) >= idx + 1 ? 'st-dot-done' : ''" />
              <text class="st-lbl" :class="Number(activeOrder.orderStatus || 0) >= idx + 1 ? 'st-lbl-done' : ''">{{ s.label }}</text>
            </view>
          </view>

          <!-- 大拇指通栏状态推进按钮 -->
          <view
            v-if="nextAction"
            class="cta-full driver-big-cta"
            :class="advancing ? 'cta-full-disabled' : nextAction.cls"
            @tap="advanceCurrent(nextAction.nextStatus)"
          >
            {{ advancing ? '同步中...' : nextAction.label }}
          </view>
        </view>

        <view v-else class="m-card empty-state">
          <AppIcon name="truck" :size="40" color="#cbd5e1" />
          <text class="empty-title">当前没有在途运输任务</text>
          <text>等待调度室派发新运单，或查看「小票」历史记录</text>
        </view>

        <!-- 今日小汇总条 -->
        <view class="mini-sum tabular">
          <view class="ms-item">
            <text class="ms-v">{{ summary.totalTrips }}</text>
            <text class="ms-k">近7日车次</text>
          </view>
          <view class="ms-divider" />
          <view class="ms-item">
            <text class="ms-v">{{ summary.totalVolume }}</text>
            <text class="ms-k">运输方量(m³)</text>
          </view>
          <view class="ms-divider" />
          <view class="ms-item">
            <text class="ms-v text-amber">¥{{ summary.totalFreight }}</text>
            <text class="ms-k">预计运费</text>
          </view>
        </view>
      </view>

      <!-- ==================== TAB 2: 电子小票列表 ==================== -->
      <view v-else-if="activeTab === 'driver_tickets'">
        <view v-for="o in rows" :key="String(o.taskOrderId)" class="m-card m-card-press" @tap="openTicket(o)">
          <view class="row-between">
            <view class="row-center tabular">
              <text class="pill pill-brand">{{ o.printStrength || o.strengthGrade }}</text>
              <text class="tk-vol">{{ Number(o.dispatchVolume || 0).toFixed(1) }}m³</text>
              <text class="tk-seq">第{{ o.tripSeq || 1 }}车</text>
            </view>
            <text class="pill" :class="o.orderStatus === '5' || o.orderStatus === '4' ? 'pill-green' : 'pill-blue'">
              {{ o.orderStatus === '5' ? '已签收' : o.orderStatus === '4' ? '已回站' : '运输中' }}
            </text>
          </view>
          <view class="tk-site truncate">{{ o.constructionName || '-' }} · {{ o.pourPart || o.projectName || '-' }}</view>
          <view class="row-between tk-foot tabular">
            <text class="tk-meta">{{ o.orderNo }} · {{ fmtDateMDHM(o.dispatchTime) }}</text>
            <text class="text-amber tk-fee">¥{{ Number(o.freightAmount || 0).toFixed(0) }}</text>
          </view>
        </view>

        <view v-if="!loading && !rows.length" class="empty-state">
          <AppIcon name="receipt" :size="36" color="#cbd5e1" />
          <text class="empty-title">暂无电子小票记录</text>
        </view>
      </view>

      <!-- ==================== TAB 3: 近 7 日拉运收入统计 ==================== -->
      <view v-else>
        <view class="income-hero tabular">
          <text class="ih-lbl">近 7 日预计运费总额</text>
          <view class="ih-num">¥ {{ Number(summary.totalFreight || 0).toFixed(2) }}</view>
          <view class="row-between ih-sub">
            <text>累计拉运 {{ summary.totalTrips }} 趟</text>
            <text>累计方量 {{ summary.totalVolume }} m³</text>
          </view>
        </view>

        <view class="m-card">
          <view class="inc-head">明细流水</view>
          <view v-for="o in rows" :key="String(o.taskOrderId)" class="inc-row tabular">
            <view class="flex-1">
              <view class="inc-proj truncate">{{ o.projectName || '-' }}</view>
              <view class="inc-time">{{ fmtDateMDHM(o.dispatchTime) }} · {{ Number(o.dispatchVolume || 0).toFixed(1) }}m³</view>
            </view>
            <text class="inc-amt">+¥{{ Number(o.freightAmount || 0).toFixed(2) }}</text>
          </view>
          <view v-if="!rows.length" class="empty-state" style="padding: 24px 0;">
            <text>暂无运费结算明细</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 电子运输小票详情抽屉 -->
    <BottomSheet v-model:visible="ticketOpen" title="预拌混凝土电子运输小票">
      <view v-if="activeTicket" class="ticket-paper tabular">
        <view class="tp-row"><text class="tp-k">运输单号</text><text class="tp-v">{{ activeTicket.orderNo }}</text></view>
        <view class="tp-row"><text class="tp-k">车号 / 车牌</text><text class="tp-v">{{ activeTicket.vehicleCode ? `${activeTicket.vehicleCode} / ` : '' }}{{ activeTicket.vehicleNo }}</text></view>
        <view class="tp-row"><text class="tp-k">承运司机</text><text class="tp-v">{{ activeTicket.driverName || '-' }}</text></view>
        <view class="tp-row"><text class="tp-k">工程项目</text><text class="tp-v">{{ activeTicket.projectName || '-' }}</text></view>
        <view class="tp-row"><text class="tp-k">施工工地</text><text class="tp-v">{{ activeTicket.constructionName || '-' }}</text></view>
        <view class="tp-row"><text class="tp-k">浇筑部位</text><text class="tp-v">{{ activeTicket.pourPart || '-' }}</text></view>
        <view class="tp-row"><text class="tp-k">打印强度</text><text class="tp-v tp-strong">{{ activeTicket.printStrength || activeTicket.strengthGrade }}</text></view>
        <view class="tp-row"><text class="tp-k">本车方量</text><text class="tp-v tp-strong">{{ Number(activeTicket.dispatchVolume || 0).toFixed(2) }} m³（第 {{ activeTicket.tripSeq || 1 }} 车）</text></view>
        <view class="tp-row"><text class="tp-k">发车时间</text><text class="tp-v">{{ fmtDateMDHM(activeTicket.dispatchTime) }}</text></view>
        <view class="tp-row"><text class="tp-k">预计运费</text><text class="tp-v text-amber">¥{{ Number(activeTicket.freightAmount || 0).toFixed(2) }}</text></view>
      </view>
    </BottomSheet>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import AppIcon from '@/components/ui/AppIcon.vue';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import { getMobileDriverSummary } from '@/api/mobile';
import { advanceTaskOrderNode } from '@/api/dispatch';
import { useStationStore } from '@/stores/station';
import { fmtDateMDHM } from '@/utils/format';

const props = defineProps<{ activeTab: string }>();
const stationStore = useStationStore();

const loading = ref(false);
const advancing = ref(false);
const searchOpen = ref(false);
const driverKw = ref('');
const rows = shallowRef<any[]>([]);
const summary = reactive({ totalTrips: 0, totalVolume: 0, totalFreight: 0 });
const ticketOpen = ref(false);
const activeTicket = ref<any>(null);

const nodeSteps = [
  { code: '1', label: '生产装料' },
  { code: '2', label: '出站运输' },
  { code: '3', label: '到达工地' },
  { code: '4', label: '完成回站' }
];

const pageTitle = computed(() =>
  props.activeTab === 'driver_tickets' ? '电子小票' : props.activeTab === 'driver_stats' ? '拉运收入' : '司机接单'
);

const activeOrder = computed(() => rows.value.find((r) => ['0', '1', '2', '3'].includes(String(r.orderStatus))) || null);

const nextAction = computed(() => {
  const st = String(activeOrder.value?.orderStatus ?? '');
  if (st === '0') return { nextStatus: '1', label: '确认进位开始装料', cls: '' };
  if (st === '1') return { nextStatus: '2', label: '装料完毕 · 确认出发', cls: '' };
  if (st === '2') return { nextStatus: '3', label: '已到达施工工地', cls: 'cta-full-success' };
  if (st === '3') return { nextStatus: '4', label: '卸料完成 · 返回搅拌站', cls: 'cta-full-success' };
  return null;
});

async function loadData() {
  loading.value = true;
  try {
    const res = await getMobileDriverSummary({ driverName: driverKw.value.trim() || undefined });
    const d = res.data || ({} as any);
    summary.totalTrips = d.totalTrips || 0;
    summary.totalVolume = d.totalVolume || 0;
    summary.totalFreight = d.totalFreight || 0;
    rows.value = d.rows || [];
  } finally {
    loading.value = false;
  }
}

async function advanceCurrent(nextStatus: string) {
  if (!activeOrder.value || advancing.value) return;
  advancing.value = true;
  try {
    await advanceTaskOrderNode(activeOrder.value.taskOrderId, nextStatus);
    uni.showToast({ title: '状态已实时更新', icon: 'success' });
    loadData();
  } finally {
    advancing.value = false;
  }
}

function openTicket(o: any) {
  activeTicket.value = o;
  ticketOpen.value = true;
}

watch(() => stationStore.switchVersion, loadData);
onMounted(loadData);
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
.sd-go {
  font-size: 13px;
  color: #2563eb;
  font-weight: 700;
}

.focus-card {
  background: #ffffff;
  border-radius: 18px;
  padding: 16px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06), 0 0 0 1px #e2e8f0;
  margin-bottom: 12px;
}
.fc-no {
  font-size: 12px;
  color: #64748b;
}
.fc-hero {
  margin-top: 14px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.fc-grade {
  font-size: 28px;
  font-weight: 900;
  color: #2563eb;
  letter-spacing: -0.5px;
}
.fc-vol {
  font-size: 28px;
  font-weight: 900;
  color: #0f172a;
}
.fc-unit {
  font-size: 13px;
  color: #64748b;
  font-weight: 500;
  margin-left: 2px;
}
.fc-dest {
  margin-top: 12px;
  padding: 12px;
  border-radius: 12px;
  background: #f8fafc;
}
.fc-site {
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}
.fc-part {
  font-size: 13px;
  color: #64748b;
  margin-top: 4px;
}
.fc-meta-row {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.fc-meta-cell {
  background: #f8fafc;
  border-radius: 10px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fcm-k {
  font-size: 11px;
  color: #94a3b8;
}
.fcm-v {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}
.text-amber {
  color: #d97706;
}

.step-track {
  margin: 16px 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}
.st-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}
.st-dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: #e2e8f0;
}
.st-dot-done {
  background: #2563eb;
  box-shadow: 0 0 0 3px #dbeafe;
}
.st-lbl {
  font-size: 11px;
  color: #94a3b8;
}
.st-lbl-done {
  color: #0f172a;
  font-weight: 700;
}
.driver-big-cta {
  height: 50px;
  font-size: 16px;
}

.mini-sum {
  background: #ffffff;
  border-radius: 14px;
  padding: 14px 8px;
  display: flex;
  align-items: center;
  box-shadow: 0 0 0 1px #e2e8f0;
}
.ms-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.ms-v {
  font-size: 17px;
  font-weight: 800;
  color: #0f172a;
}
.ms-k {
  font-size: 11px;
  color: #64748b;
}
.ms-divider {
  width: 1px;
  height: 26px;
  background: #e2e8f0;
}

.tk-vol {
  font-size: 15px;
  font-weight: 800;
  color: #0f172a;
}
.tk-seq {
  font-size: 12px;
  color: #64748b;
}
.tk-site {
  margin-top: 8px;
  font-size: 13px;
  color: #334155;
  font-weight: 600;
}
.tk-foot {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #f1f5f9;
}
.tk-meta {
  font-size: 11px;
  color: #94a3b8;
}
.tk-fee {
  font-size: 14px;
  font-weight: 800;
}

.income-hero {
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
  color: #ffffff;
  border-radius: 16px;
  padding: 18px 18px 16px;
  margin-bottom: 12px;
}
.ih-lbl {
  font-size: 12px;
  color: #cbd5e1;
}
.ih-num {
  font-size: 30px;
  font-weight: 900;
  margin-top: 6px;
}
.ih-sub {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 12px;
  color: #e2e8f0;
}

.inc-head {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 8px;
}
.inc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #f1f5f9;
}
.inc-proj {
  font-size: 13px;
  font-weight: 600;
  color: #0f172a;
}
.inc-time {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 2px;
}
.inc-amt {
  font-size: 14px;
  font-weight: 800;
  color: #059669;
}

.ticket-paper {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tp-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  padding-bottom: 8px;
  border-bottom: 1px dashed #e2e8f0;
}
.tp-k {
  color: #64748b;
}
.tp-v {
  color: #0f172a;
  text-align: right;
}
.tp-strong {
  font-weight: 800;
  color: #2563eb;
}
</style>
