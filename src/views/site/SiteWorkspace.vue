<template>
  <view class="sub-page">
    <TopNav
      :title="pageTitle"
      :refreshing="loading"
      @refresh="loadData"
    />

    <view class="scroll-content">
      <!-- ==================== TAB 1: 在途车辆 ETA ==================== -->
      <view v-if="activeTab === 'site_transit'">
        <view v-for="o in inTransitList" :key="String(o.taskOrderId)" class="m-card">
          <view class="row-between">
            <view class="eta-badge tabular">
              <AppIcon name="clock" :size="14" color="#b45309" />
              <text>预计 {{ o.etaMinutes || 15 }} 分钟到场</text>
            </view>
            <text class="pill pill-brand">{{ o.printStrength || o.strengthGrade }}</text>
          </view>

          <view class="row-between eta-hero tabular">
            <view class="row-center">
              <text v-if="o.vehicleCode" class="pill pill-blue">{{ o.vehicleCode }}</text>
              <text class="hero-plate">{{ o.vehicleNo }}</text>
            </view>
            <text class="hero-vol">{{ Number(o.dispatchVolume || 0).toFixed(1) }} <text class="hero-unit">m³</text></text>
          </view>

          <view class="eta-site truncate">{{ o.constructionName || '-' }} · {{ o.pourPart || '-' }}</view>
          <view class="row-between eta-foot">
            <text class="eta-meta tabular">司机 {{ o.driverName || '-' }} · {{ o.orderNo }}</text>
            <view class="action-btn action-btn-success" @tap="openSign(o)">手写签收</view>
          </view>
        </view>

        <view v-if="!loading && !inTransitList.length" class="m-card empty-state">
          <AppIcon name="clock" :size="36" color="#cbd5e1" />
          <text class="empty-title">暂无在途待签收车辆</text>
          <text>所有已发车搅拌车均已完成签收，可切换「报料」提交浇筑计划</text>
        </view>
      </view>

      <!-- ==================== TAB 2: 3 步点选报料（零手打长文本） ==================== -->
      <view v-else-if="activeTab === 'site_order'">
        <view class="m-card">
          <view class="step-head">
            <text class="step-num">1</text>
            <text class="step-title">选工程项目与工地</text>
          </view>

          <view class="m-field">
            <text class="m-label">工程项目</text>
            <view class="m-input-box" @tap="projSheetOpen = true">
              <text :class="reqForm.projectName ? '' : 'placeholder-txt'" class="truncate flex-1">
                {{ reqForm.projectName || '点击选择工程项目（自动带出客户与工地）' }}
              </text>
              <AppIcon name="chevronRight" :size="16" color="#94a3b8" />
            </view>
          </view>

          <view v-if="siteOptions.length" class="m-field">
            <text class="m-label">施工工地（点选）</text>
            <view class="chip-wrap">
              <view
                v-for="c in siteOptions"
                :key="String(c.constructionId)"
                class="sel-chip"
                :class="reqForm.constructionName === c.constructionName ? 'sel-chip-on' : ''"
                @tap="reqForm.constructionName = c.constructionName"
              >
                {{ c.constructionName }}
              </view>
            </view>
          </view>
          <view v-else class="m-field">
            <text class="m-label">施工工地</text>
            <input v-model="reqForm.constructionName" class="m-input" placeholder="输入或选择项目后自动带出" />
          </view>
        </view>

        <view class="m-card">
          <view class="step-head">
            <text class="step-num">2</text>
            <text class="step-title">选浇筑部位与打印强度</text>
          </view>

          <view class="m-field">
            <text class="m-label">常用部位快选</text>
            <view class="chip-wrap">
              <view
                v-for="p in partPresets"
                :key="p"
                class="sel-chip"
                :class="reqForm.pourPart.includes(p) ? 'sel-chip-on' : ''"
                @tap="reqForm.pourPart = p"
              >
                {{ p }}
              </view>
            </view>
            <input v-model="reqForm.pourPart" class="m-input" style="margin-top: 8px;" placeholder="可补充楼号/层数，如：3#楼16层顶板" />
          </view>

          <view class="m-field">
            <text class="m-label">打印强度</text>
            <view class="chip-wrap">
              <view
                v-for="g in gradePresets"
                :key="g"
                class="sel-chip tabular"
                :class="reqForm.strengthGrade === g ? 'sel-chip-on' : ''"
                @tap="reqForm.strengthGrade = g"
              >
                {{ g }}
              </view>
            </view>
          </view>

          <view class="m-field" style="margin-bottom: 0;">
            <text class="m-label">计划方量 (m³)</text>
            <VolStepper v-model="reqForm.planVolume" :min="10" :max="2000" :step-size="10" :presets="[50, 100, 150, 200, 300]" />
          </view>
        </view>

        <view class="m-card">
          <view class="step-head">
            <text class="step-num">3</text>
            <text class="step-title">现场联系人（选填）</text>
          </view>
          <view class="grid-2">
            <input v-model="reqForm.contactName" class="m-input" placeholder="联系人姓名" />
            <input v-model="reqForm.contactPhone" type="number" class="m-input tabular" placeholder="联系电话" />
          </view>
        </view>

        <view class="cta-full cta-full-success" :class="{ 'cta-full-disabled': submitting }" @tap="submitOrder">
          {{ submitting ? '正在提交...' : '立即提交工地报料计划' }}
        </view>
      </view>

      <!-- ==================== TAB 3: 签收与报料记录 ==================== -->
      <view v-else>
        <view class="seg-bar">
          <view class="seg-pill" :class="recSubTab === 'signed' ? 'seg-pill-active' : ''" @tap="recSubTab = 'signed'">
            已签收 ({{ signedList.length }})
          </view>
          <view class="seg-pill" :class="recSubTab === 'requests' ? 'seg-pill-active' : ''" @tap="recSubTab = 'requests'">
            我的报料 ({{ siteRequests.length }})
          </view>
        </view>

        <view v-if="recSubTab === 'signed'">
          <view v-for="o in signedList" :key="String(o.taskOrderId)" class="m-card">
            <view class="row-between">
              <text class="rec-title tabular">{{ o.vehicleNo }} · {{ o.printStrength || o.strengthGrade }}</text>
              <text class="pill pill-green">已签收 {{ Number(o.signVolume || o.dispatchVolume || 0).toFixed(1) }}m³</text>
            </view>
            <view class="eta-site truncate">{{ o.constructionName || '-' }} · {{ o.pourPart || '-' }}</view>
            <view class="row-between rec-meta tabular">
              <text>签收人：{{ o.signPerson || '-' }}</text>
              <text>{{ fmtDateMDHM(o.dispatchTime) }}</text>
            </view>
          </view>
          <view v-if="!signedList.length" class="empty-state">
            <text class="empty-title">暂无历史签收记录</text>
          </view>
        </view>

        <view v-else>
          <view v-for="r in siteRequests" :key="String(r.mobileOrderId)" class="m-card">
            <view class="row-between">
              <text class="rec-title tabular">{{ r.requestNo }}</text>
              <text class="pill" :class="r.reqStatus === 'ACCEPTED' ? 'pill-green' : 'pill-amber'">
                {{ r.reqStatus === 'ACCEPTED' ? '已转任务单' : '待调度受理' }}
              </text>
            </view>
            <view class="eta-site truncate">{{ r.constructionName || '-' }} · {{ r.pourPart || '-' }}</view>
            <view class="row-between rec-meta tabular">
              <text>{{ r.printStrength || r.strengthGrade }} · {{ r.planVolume }}m³</text>
              <text v-if="r.convertedTaskNo" class="text-blue">任务 {{ r.convertedTaskNo }}</text>
            </view>
          </view>
          <view v-if="!siteRequests.length" class="empty-state">
            <text class="empty-title">暂无报料记录</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 项目选择底部抽屉 -->
    <BottomSheet v-model:visible="projSheetOpen" title="选择工程项目">
      <view v-for="p in projectOptions" :key="String(p.projectId)" class="pick-row" @tap="selectProject(p)">
        <view class="pick-title truncate">{{ p.projectName }}</view>
        <view class="pick-sub truncate">{{ p.customerName || '-' }}</view>
      </view>
      <view v-if="!projectOptions.length" class="empty-state" style="padding: 24px 0;">
        <text>暂无可选项目，可直接手动填写</text>
      </view>
    </BottomSheet>

    <!-- 沉浸手写电子签收抽屉 -->
    <BottomSheet v-model:visible="signOpen" title="工地现场电子签收">
      <template #title-extra>
        <text v-if="signTarget" class="pill pill-brand">{{ signTarget.printStrength || signTarget.strengthGrade }}</text>
      </template>

      <view v-if="signTarget" class="sign-brief tabular">
        {{ signTarget.vehicleNo }} · {{ signTarget.constructionName }} · {{ signTarget.pourPart }}
      </view>

      <view class="m-field">
        <text class="m-label">实收方量 (m³)</text>
        <VolStepper v-model="signForm.signVolume" :min="0.5" :max="30" :step-size="0.5" :presets="[8, 10, 12, 14, 16]" />
      </view>

      <view class="m-field">
        <text class="m-label">签收人姓名</text>
        <input v-model="signForm.signPerson" class="m-input" placeholder="输入现场签收人姓名" />
      </view>

      <view class="m-field" style="margin-bottom: 0;">
        <view class="row-between" style="margin-bottom: 6px;">
          <text class="m-label" style="margin-bottom: 0;">手指手写签名</text>
          <text class="clear-sig" @tap="clearSig">重写签名</text>
        </view>
        <view class="sig-pad">
          <canvas
            canvas-id="siteSigPad"
            id="siteSigPad"
            class="sig-canvas"
            disable-scroll
            @touchstart="onSigStart"
            @touchmove="onSigMove"
          />
        </view>
        <text class="sig-tip">{{ hasInk ? '已采集手写签名' : '请在上方白框内用手指签名' }}</text>
      </view>

      <template #footer>
        <view class="cta-full cta-full-success" :class="{ 'cta-full-disabled': signing }" @tap="confirmSign">
          {{ signing ? '提交签收中...' : '确认电子签收' }}
        </view>
      </template>
    </BottomSheet>
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import AppIcon from '@/components/ui/AppIcon.vue';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import VolStepper from '@/components/ui/VolStepper.vue';
import {
  createMobileSiteOrder,
  listInTransitOrders,
  listMobileSiteOrders,
  mobileSignOrder,
  optionConstructions,
  optionProjects
} from '@/api/mobile';
import { useStationStore } from '@/stores/station';
import { fmtDateMDHM } from '@/utils/format';

const props = defineProps<{ activeTab: string }>();
const emit = defineEmits<{ (e: 'badge', payload: { key: string; count: number }): void }>();

const instance = getCurrentInstance();
const stationStore = useStationStore();

const loading = ref(false);
const submitting = ref(false);
const signing = ref(false);
const recSubTab = ref<'signed' | 'requests'>('signed');
const projSheetOpen = ref(false);
const signOpen = ref(false);
const hasInk = ref(false);

const transitRows = shallowRef<any[]>([]);
const siteRequests = shallowRef<any[]>([]);
const projectOptions = shallowRef<any[]>([]);
const siteOptions = shallowRef<any[]>([]);
const signTarget = ref<any>(null);

const partPresets = ['顶板', '墙柱', '底板', '梁板', '承台', '地坪'];
const gradePresets = ['C25', 'C30', 'C35', 'C40', 'C30P6', 'C35P8', 'C30细石'];

const reqForm = reactive({
  customerName: '',
  projectName: '',
  constructionName: '',
  pourPart: '',
  strengthGrade: 'C30',
  planVolume: 100,
  contactName: '',
  contactPhone: ''
});

const signForm = reactive({ signVolume: 12, signPerson: '' });

let sigCtx: UniApp.CanvasContext | null = null;
let lastX = 0;
let lastY = 0;

const pageTitle = computed(() =>
  props.activeTab === 'site_order' ? '工地报料' : props.activeTab === 'site_records' ? '签收记录' : '在途车辆'
);

const inTransitList = computed(() => transitRows.value.filter((o) => o.orderStatus !== '5'));
const signedList = computed(() => transitRows.value.filter((o) => o.orderStatus === '5'));

async function loadData() {
  loading.value = true;
  try {
    const [tRes, rRes, pRes] = await Promise.all([
      listInTransitOrders(),
      listMobileSiteOrders(),
      optionProjects()
    ]);
    transitRows.value = tRes.data?.rows || [];
    siteRequests.value = rRes.data?.rows || [];
    projectOptions.value = Array.isArray(pRes.data) ? pRes.data : [];
    emit('badge', { key: 'site_transit', count: inTransitList.value.length });
  } finally {
    loading.value = false;
  }
}

async function selectProject(p: any) {
  reqForm.projectName = p.projectName || '';
  reqForm.customerName = p.customerName || '';
  projSheetOpen.value = false;
  try {
    const res = await optionConstructions({ projectId: p.projectId });
    siteOptions.value = Array.isArray(res.data) ? res.data : [];
    if (siteOptions.value.length > 0) {
      reqForm.constructionName = siteOptions.value[0].constructionName || '';
    }
  } catch {
    siteOptions.value = [];
  }
}

async function submitOrder() {
  if (submitting.value) return;
  if (!reqForm.projectName.trim() || !reqForm.constructionName.trim() || !reqForm.pourPart.trim()) {
    uni.showToast({ title: '请点选项目、工地和浇筑部位', icon: 'none' });
    return;
  }
  submitting.value = true;
  try {
    const res = await createMobileSiteOrder({
      ...reqForm,
      customerName: reqForm.customerName || reqForm.projectName
    });
    uni.showToast({ title: `报料成功 ${res.data?.requestNo || ''}`, icon: 'success' });
    reqForm.pourPart = '';
    loadData();
  } finally {
    submitting.value = false;
  }
}

async function openSign(o: any) {
  signTarget.value = o;
  signForm.signVolume = Number(o.dispatchVolume || 10);
  signForm.signPerson = o.signPerson || '';
  hasInk.value = false;
  signOpen.value = true;
  await nextTick();
  sigCtx = uni.createCanvasContext('siteSigPad', instance?.proxy);
  clearSig();
}

function getPt(e: any) {
  const t = e.touches?.[0] || e.changedTouches?.[0] || {};
  return { x: Number(t.x ?? t.clientX ?? 0), y: Number(t.y ?? t.clientY ?? 0) };
}
function onSigStart(e: any) {
  if (!sigCtx) sigCtx = uni.createCanvasContext('siteSigPad', instance?.proxy);
  const { x, y } = getPt(e);
  lastX = x;
  lastY = y;
  hasInk.value = true;
  sigCtx.setStrokeStyle('#0f172a');
  sigCtx.setLineWidth(3);
  sigCtx.setLineCap('round');
  sigCtx.beginPath();
  sigCtx.moveTo(x, y);
}
function onSigMove(e: any) {
  if (!sigCtx) return;
  const { x, y } = getPt(e);
  sigCtx.moveTo(lastX, lastY);
  sigCtx.lineTo(x, y);
  sigCtx.stroke();
  sigCtx.draw(true);
  lastX = x;
  lastY = y;
}
function clearSig() {
  if (!sigCtx) return;
  sigCtx.setFillStyle('#ffffff');
  sigCtx.fillRect(0, 0, 500, 260);
  sigCtx.draw();
  hasInk.value = false;
}

function exportSig(): Promise<string> {
  if (!hasInk.value) return Promise.resolve('');
  return new Promise((resolve) => {
    uni.canvasToTempFilePath(
      {
        canvasId: 'siteSigPad',
        fileType: 'png',
        success: (res) => {
          const p = res.tempFilePath || '';
          if (p.startsWith('data:image')) return resolve(p);
          // #ifdef MP-WEIXIN
          try {
            const b64 = uni.getFileSystemManager().readFileSync(p, 'base64') as string;
            return resolve(b64 ? `data:image/png;base64,${b64}` : '');
          } catch {
            return resolve('');
          }
          // #endif
          // #ifndef MP-WEIXIN
          resolve(p);
          // #endif
        },
        fail: () => resolve('')
      },
      instance?.proxy
    );
  });
}

async function confirmSign() {
  if (!signTarget.value || signing.value) return;
  if (!signForm.signPerson.trim()) {
    uni.showToast({ title: '请填写签收人姓名', icon: 'none' });
    return;
  }
  signing.value = true;
  try {
    const signatureDataUrl = await exportSig();
    await mobileSignOrder(signTarget.value.taskOrderId, {
      signVolume: Number(signForm.signVolume || 0),
      signPerson: signForm.signPerson.trim(),
      signatureDataUrl
    });
    uni.showToast({ title: '签收成功', icon: 'success' });
    signOpen.value = false;
    loadData();
  } finally {
    signing.value = false;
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
.eta-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: #fffbeb;
  color: #b45309;
  font-size: 12px;
  font-weight: 700;
}
.eta-hero {
  margin-top: 10px;
}
.hero-plate {
  font-size: 18px;
  font-weight: 800;
  color: #0f172a;
}
.hero-vol {
  font-size: 20px;
  font-weight: 800;
  color: #2563eb;
}
.hero-unit {
  font-size: 12px;
  color: #64748b;
  font-weight: 500;
}
.eta-site {
  margin-top: 6px;
  font-size: 13px;
  color: #334155;
  font-weight: 600;
}
.eta-foot {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
}
.eta-meta {
  font-size: 12px;
  color: #94a3b8;
}

.step-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.step-num {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: #059669;
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.step-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.placeholder-txt {
  color: #94a3b8;
}
.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.sel-chip {
  padding: 6px 12px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
}
.sel-chip-on {
  background: #059669;
  color: #ffffff;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.pick-row {
  padding: 12px 10px;
  border-bottom: 1px solid #f1f5f9;
}
.pick-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.pick-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 2px;
}

.rec-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.rec-meta {
  margin-top: 8px;
  font-size: 12px;
  color: #64748b;
}
.text-blue {
  color: #2563eb;
  font-weight: 700;
}

.sign-brief {
  font-size: 12px;
  color: #64748b;
  margin-bottom: 12px;
}
.clear-sig {
  font-size: 12px;
  color: #dc2626;
  font-weight: 600;
}
.sig-pad {
  border: 1.5px dashed #94a3b8;
  border-radius: 12px;
  overflow: hidden;
  background: #ffffff;
}
.sig-canvas {
  width: 100%;
  height: 140px;
}
.sig-tip {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: #94a3b8;
}
</style>
