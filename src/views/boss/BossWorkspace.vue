<template>
  <view class="sub-page">
    <TopNav :title="pageTitle" :refreshing="loading" @refresh="loadData" />

    <view class="scroll-content">
      <!-- ==================== TAB 1: 经营驾驶舱 ==================== -->
      <view v-if="activeTab === 'boss_overview'">
        <view class="seg-bar">
          <view
            v-for="p in periodTabs"
            :key="p.value"
            class="seg-pill"
            :class="period === p.value ? 'seg-pill-active' : ''"
            @tap="changePeriod(p.value)"
          >
            {{ p.label }}
          </view>
        </view>

        <!-- 主营收与方量焦点卡 -->
        <view class="boss-hero tabular">
          <view class="row-between">
            <text class="bh-lbl">{{ periodLabel }} 混凝土出厂总方量</text>
            <text class="bh-trips">{{ overview.totalTrips || 0 }} 车次</text>
          </view>
          <view class="bh-vol">{{ fmtNum(overview.totalVolume, 1) }} <text class="bh-unit">m³</text></view>
          <view class="bh-row">
            <view class="bh-cell">
              <text class="bh-k">销售营收</text>
              <text class="bh-v">¥{{ fmtWan(overview.totalSalesAmount) }}</text>
            </view>
            <view class="bh-cell">
              <text class="bh-k">运费支出</text>
              <text class="bh-v">¥{{ fmtWan(overview.totalFreightAmount) }}</text>
            </view>
            <view class="bh-cell">
              <text class="bh-k">均价/m³</text>
              <text class="bh-v">¥{{ avgUnitPrice }}</text>
            </view>
          </view>
        </view>

        <!-- 待办预警双快捷入口 -->
        <view class="alert-grid tabular">
          <view class="m-card m-card-press alert-card" @tap="roleStore.switchTab('boss_audit')">
            <view class="row-between">
              <text class="ac-k">待我审批</text>
              <AppIcon name="chevronRight" :size="15" color="#94a3b8" />
            </view>
            <view class="ac-v" :class="todos.length ? 'text-red' : 'text-ok'">{{ todos.length }} <text class="ac-u">条</text></view>
            <text class="ac-sub">合同 / 入库 / 配比 / 退料</text>
          </view>

          <view class="m-card m-card-press alert-card" @tap="roleStore.switchTab('boss_monitor')">
            <view class="row-between">
              <text class="ac-k">低库存料仓</text>
              <AppIcon name="chevronRight" :size="15" color="#94a3b8" />
            </view>
            <view class="ac-v" :class="lowStockWarehouses.length ? 'text-amber' : 'text-ok'">
              {{ lowStockWarehouses.length }} <text class="ac-u">个</text>
            </view>
            <text class="ac-sub">共监控 {{ warehouses.length }} 个料仓</text>
          </view>
        </view>

        <!-- 热门标号方量排行 -->
        <view v-if="topGrades.length" class="m-card">
          <view class="sec-t">打印强度方量占比</view>
          <view v-for="g in topGrades" :key="g.name" class="grade-row tabular">
            <view class="row-between" style="margin-bottom: 4px;">
              <text class="gr-name">{{ g.name }}</text>
              <text class="gr-val">{{ Number(g.volume || 0).toFixed(0) }} m³ ({{ g.pct }}%)</text>
            </view>
            <view class="bar-track">
              <view class="bar-fill" :style="{ width: g.pct + '%' }" />
            </view>
          </view>
        </view>
      </view>

      <!-- ==================== TAB 2: 移动审批中心 ==================== -->
      <view v-else-if="activeTab === 'boss_audit'">
        <view v-for="a in todos" :key="String(a.auditLogId || a.bizId)" class="m-card">
          <view class="row-between">
            <view class="row-center">
              <text class="pill pill-blue">{{ moduleLabel(a.moduleCode) }}</text>
              <text class="au-no tabular">{{ a.bizNo || a.bizId }}</text>
            </view>
            <text class="pill pill-amber">待审批</text>
          </view>

          <view class="au-sub">
            提交人：{{ a.submitByName || a.createByName || '站内业务员' }} · {{ fmtDateMDHM(a.submitTime || a.createTime) }}
          </view>

          <view class="au-actions">
            <view class="action-btn action-btn-danger flex-1" @tap="openAuditDialog(a, 'reject')">驳回</view>
            <view class="action-btn action-btn-primary flex-1" @tap="openAuditDialog(a, 'approve')">通过</view>
          </view>
        </view>

        <view v-if="!loading && !todos.length" class="empty-state">
          <AppIcon name="stamp" :size="36" color="#cbd5e1" />
          <text class="empty-title">所有待办审批已清空</text>
          <text>当前没有待处理的业务审核单据</text>
        </view>
      </view>

      <!-- ==================== TAB 3: 料仓水位与红灯监控 ==================== -->
      <view v-else>
        <view v-for="w in warehouses" :key="String(w.warehouseId)" class="m-card">
          <view class="row-between">
            <view class="row-center">
              <text class="wh-name">{{ w.warehouseName }}</text>
              <text class="pill pill-gray">{{ w.materialName || '未绑料' }}</text>
            </view>
            <text class="pill tabular" :class="isLowStock(w) ? 'pill-red' : 'pill-green'">
              {{ isLowStock(w) ? '低库存预警' : '正常' }}
            </text>
          </view>

          <view class="row-between wh-nums tabular">
            <text>当前库存 <text class="wh-cur">{{ (Number(w.currentStockKg || 0) / 1000).toFixed(1) }} t</text></text>
            <text class="wh-cap">仓容 {{ (Number(w.maxCapacityKg || 100000) / 1000).toFixed(0) }} t</text>
          </view>
          <view class="bar-track" style="margin-top: 6px;">
            <view
              class="bar-fill"
              :class="isLowStock(w) ? 'bar-red' : 'bar-fill-green'"
              :style="{ width: stockPct(w) + '%' }"
            />
          </view>
        </view>

        <view v-if="!loading && !warehouses.length" class="empty-state">
          <AppIcon name="pulse" :size="36" color="#cbd5e1" />
          <text class="empty-title">暂无料仓监控数据</text>
        </view>
      </view>
    </view>

    <!-- 审批意见确认抽屉 -->
    <BottomSheet v-model:visible="auditSheetOpen" :title="auditAction === 'approve' ? '确认审核通过' : '确认驳回单据'">
      <view v-if="auditTarget" class="au-sub" style="margin-top: 0; margin-bottom: 12px;">
        {{ moduleLabel(auditTarget.moduleCode) }} · {{ auditTarget.bizNo || auditTarget.bizId }}
      </view>
      <view class="m-field" style="margin-bottom: 0;">
        <text class="m-label">审批意见{{ auditAction === 'reject' ? '（必填）' : '（选填）' }}</text>
        <input v-model="auditComment" class="m-input" :placeholder="auditAction === 'approve' ? '同意' : '请填写驳回原因'" />
      </view>
      <template #footer>
        <view
          class="cta-full"
          :class="[auditAction === 'approve' ? '' : 'cta-reject', acting ? 'cta-full-disabled' : '']"
          @tap="submitAudit"
        >
          {{ acting ? '提交中...' : auditAction === 'approve' ? '确认通过' : '确认驳回' }}
        </view>
      </template>
    </BottomSheet>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import AppIcon from '@/components/ui/AppIcon.vue';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import { approveAudit, getReportOverview, listAuditTodos, listWarehouses, rejectAudit } from '@/api/boss';
import { useRoleStore } from '@/stores/role';
import { useStationStore } from '@/stores/station';
import { fmtDateMDHM } from '@/utils/format';

const props = defineProps<{ activeTab: string }>();
const emit = defineEmits<{ (e: 'badge', payload: { key: string; count: number }): void }>();

const roleStore = useRoleStore();
const stationStore = useStationStore();

const loading = ref(false);
const acting = ref(false);
const period = ref<'today' | '7d' | '30d'>('7d');
const overview = ref<any>({});
const todos = shallowRef<any[]>([]);
const warehouses = shallowRef<any[]>([]);
const auditSheetOpen = ref(false);
const auditAction = ref<'approve' | 'reject'>('approve');
const auditTarget = ref<any>(null);
const auditComment = ref('');

const periodTabs = [
  { label: '今日', value: 'today' as const },
  { label: '近7天', value: '7d' as const },
  { label: '近30天', value: '30d' as const }
];

const periodLabel = computed(() => periodTabs.find((p) => p.value === period.value)?.label || '近7天');
const pageTitle = computed(() =>
  props.activeTab === 'boss_audit' ? '审批中心' : props.activeTab === 'boss_monitor' ? '料仓监控' : '经营看板'
);

const avgUnitPrice = computed(() => {
  const vol = Number(overview.value?.totalVolume || 0);
  const amt = Number(overview.value?.totalSalesAmount || 0);
  return vol > 0 ? (amt / vol).toFixed(0) : '0';
});

const topGrades = computed(() => {
  const list = overview.value?.strengthBreakdown || overview.value?.gradeShare || [];
  if (!Array.isArray(list) || !list.length) return [];
  const sum = list.reduce((s: number, i: any) => s + Number(i.volume || i.totalVolume || 0), 0) || 1;
  return list.slice(0, 5).map((i: any) => {
    const v = Number(i.volume || i.totalVolume || 0);
    return {
      name: i.printStrength || i.strengthGrade || i.name || '-',
      volume: v,
      pct: Math.min(100, Math.round((v / sum) * 100))
    };
  });
});

function isLowStock(w: any): boolean {
  const cur = Number(w.currentStockKg || 0);
  const warn = Number(w.minAlarmKg || w.alarmStockKg || 0);
  const cap = Number(w.maxCapacityKg || 100000);
  if (warn > 0) return cur <= warn;
  return cap > 0 && cur / cap < 0.2;
}

function stockPct(w: any): number {
  const cur = Number(w.currentStockKg || 0);
  const cap = Number(w.maxCapacityKg || 100000);
  if (cap <= 0) return 0;
  return Math.min(100, Math.max(2, Math.round((cur / cap) * 100)));
}

const lowStockWarehouses = computed(() => warehouses.value.filter(isLowStock));

function moduleLabel(code?: string) {
  const map: Record<string, string> = {
    WAREHOUSE_IN: '原材入库',
    PROD_RECIPE: '生产配比',
    STD_RECIPE: '标准配比',
    PROJECT_PRICE: '合同调价',
    PROJECT_CHANGE: '项目变更',
    PURCHASE_CONTRACT: '采购合同',
    ORDER_RETURN: '剩退料处置',
    STOCK_CHECK: '库存盘点',
    TASK: '生产任务'
  };
  return map[String(code || '')] || code || '业务审批';
}

function fmtNum(v: any, digits = 1) {
  return Number(v || 0).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function fmtWan(v: any) {
  const n = Number(v || 0);
  if (n >= 10000) return `${(n / 10000).toFixed(2)}万`;
  return n.toFixed(0);
}

function calcDateRange() {
  const now = new Date();
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const endDate = fmt(now);
  const start = new Date(now);
  if (period.value === '7d') start.setDate(start.getDate() - 6);
  else if (period.value === '30d') start.setDate(start.getDate() - 29);
  return { beginDate: fmt(start), endDate };
}

async function loadData() {
  loading.value = true;
  try {
    const { beginDate, endDate } = calcDateRange();
    const [oRes, aRes, wRes] = await Promise.all([
      getReportOverview({ beginDate, endDate }).catch(() => ({ data: {} })),
      listAuditTodos({ pageNum: 1, pageSize: 30 }).catch(() => ({ data: { rows: [] } })),
      listWarehouses({ pageNum: 1, pageSize: 50 }).catch(() => ({ data: { rows: [] } }))
    ]);
    overview.value = oRes?.data?.kpi || oRes?.data || {};
    if (oRes?.data?.strengthBreakdown) {
      overview.value = { ...overview.value, strengthBreakdown: oRes.data.strengthBreakdown };
    }
    todos.value = aRes?.data?.rows || [];
    warehouses.value = wRes?.data?.rows || [];
    emit('badge', { key: 'boss_audit', count: todos.value.length });
    emit('badge', { key: 'boss_monitor', count: lowStockWarehouses.value.length });
  } finally {
    loading.value = false;
  }
}

function changePeriod(p: 'today' | '7d' | '30d') {
  period.value = p;
  loadData();
}

function openAuditDialog(a: any, act: 'approve' | 'reject') {
  auditTarget.value = a;
  auditAction.value = act;
  auditComment.value = act === 'approve' ? '同意' : '';
  auditSheetOpen.value = true;
}

async function submitAudit() {
  if (!auditTarget.value || acting.value) return;
  if (auditAction.value === 'reject' && !auditComment.value.trim()) {
    uni.showToast({ title: '请填写驳回原因', icon: 'none' });
    return;
  }
  acting.value = true;
  try {
    const payload = {
      moduleCode: auditTarget.value.moduleCode,
      bizId: auditTarget.value.bizId,
      auditLogId: auditTarget.value.auditLogId,
      comment: auditComment.value.trim()
    };
    if (auditAction.value === 'approve') await approveAudit(payload);
    else await rejectAudit(payload);
    uni.showToast({ title: auditAction.value === 'approve' ? '已审核通过' : '已驳回', icon: 'success' });
    auditSheetOpen.value = false;
    loadData();
  } finally {
    acting.value = false;
  }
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
.boss-hero {
  background: linear-gradient(135deg, #0f172a 0%, #1e40af 100%);
  color: #ffffff;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 10px;
}
.bh-lbl {
  font-size: 12px;
  color: #cbd5e1;
}
.bh-trips {
  font-size: 12px;
  color: #93c5fd;
  font-weight: 700;
}
.bh-vol {
  font-size: 30px;
  font-weight: 900;
  margin-top: 6px;
}
.bh-unit {
  font-size: 13px;
  color: #cbd5e1;
  font-weight: 500;
}
.bh-row {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.bh-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.bh-k {
  font-size: 11px;
  color: #94a3b8;
}
.bh-v {
  font-size: 14px;
  font-weight: 800;
}

.alert-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.alert-card {
  margin-bottom: 10px;
}
.ac-k {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}
.ac-v {
  font-size: 24px;
  font-weight: 900;
  margin-top: 6px;
}
.ac-u {
  font-size: 12px;
  font-weight: 500;
  color: #64748b;
}
.ac-sub {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 2px;
  display: block;
}
.text-red {
  color: #dc2626;
}
.text-amber {
  color: #d97706;
}
.text-ok {
  color: #059669;
}

.sec-t {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 10px;
}
.grade-row {
  margin-bottom: 10px;
}
.gr-name {
  font-size: 13px;
  font-weight: 700;
  color: #1e293b;
}
.gr-val {
  font-size: 12px;
  color: #64748b;
}

.au-no {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.au-sub {
  margin-top: 8px;
  font-size: 12px;
  color: #64748b;
}
.au-actions {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
  display: flex;
  gap: 10px;
}
.cta-reject {
  background: #dc2626;
}

.wh-name {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.wh-nums {
  margin-top: 10px;
  font-size: 12px;
  color: #64748b;
}
.wh-cur {
  font-size: 15px;
  font-weight: 800;
  color: #0f172a;
}
.wh-cap {
  color: #94a3b8;
}
.bar-red {
  background: #ef4444;
}
</style>
