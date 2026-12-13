<template>
  <view class="page-wrap">
    <StationBar title="工地端" :refreshing="loading" @refresh="loadTransit" />

    <!-- 分段切换：在途签收 / 在线报料 -->
    <view class="sub-tabs">
      <view class="sub-tab" :class="activeTab === 'transit' ? 'sub-tab-active' : ''" @tap="activeTab = 'transit'">
        在途与签收 ({{ transitRows.length }})
      </view>
      <view class="sub-tab" :class="activeTab === 'order' ? 'sub-tab-active' : ''" @tap="activeTab = 'order'">
        工地在线报料
      </view>
    </view>

    <view class="body-pad">
      <!-- Tab 1: 在途车辆 ETA + 电子手写签收 -->
      <view v-if="activeTab === 'transit'">
        <view v-for="o in transitRows" :key="String(o.taskOrderId)" class="card">
          <view class="row-between top-line">
            <view class="row-center tabular">
              <text v-if="o.vehicleCode" class="tag tag-primary">{{ o.vehicleCode }}</text>
              <text class="veh-no">{{ o.vehicleNo }}</text>
              <text class="drv-txt">{{ o.driverName || '-' }}</text>
            </view>
            <text class="tag" :class="o.orderStatus === '5' ? 'tag-success' : 'tag-warning'">
              {{ o.orderStatus === '5' ? '已签收' : `预计 ${o.etaMinutes || 15} 分钟到场` }}
            </text>
          </view>

          <view class="site-proj truncate">{{ o.projectName || '-' }}</view>
          <view class="site-sub truncate">{{ o.constructionName || '-' }} · {{ o.pourPart || '-' }}</view>

          <view class="spec-line tabular">
            <text class="tag tag-solid-primary">{{ o.printStrength || o.strengthGrade }}</text>
            <text class="vol-txt">派单 {{ Number(o.dispatchVolume || 0).toFixed(1) }} m³</text>
            <text v-if="o.signVolume" class="vol-txt text-ok">实收 {{ Number(o.signVolume).toFixed(1) }} m³</text>
          </view>

          <view class="row-between foot-line">
            <text class="ord-meta tabular">{{ o.orderNo }} · {{ fmtDateMDHM(o.dispatchTime) }}</text>
            <view class="row-center">
              <text v-if="o.hasSignature" class="tag tag-success">已留签名</text>
              <view v-if="o.orderStatus !== '5'" class="btn-sm btn-sm-primary" @tap="openSign(o)">手写签收</view>
            </view>
          </view>
        </view>
        <view v-if="!loading && !transitRows.length" class="empty-box">当前暂无在途或待签收运单</view>
      </view>

      <!-- Tab 2: 工地在线报料下单 -->
      <view v-else class="card">
        <view class="form-title">提交混凝土浇筑计划</view>
        <view class="form-item">
          <text class="form-lbl">施工 / 客户单位 *</text>
          <input v-model="reqForm.customerName" class="form-ipt" placeholder="如：中建三局华东公司" />
        </view>
        <view class="form-item">
          <text class="form-lbl">工程项目 *</text>
          <input v-model="reqForm.projectName" class="form-ipt" placeholder="如：滨湖科创中心项目" />
        </view>
        <view class="form-item">
          <text class="form-lbl">施工工地 *</text>
          <input v-model="reqForm.constructionName" class="form-ipt" placeholder="如：1号地块东区工地" />
        </view>
        <view class="form-item">
          <text class="form-lbl">浇筑部位 *</text>
          <input v-model="reqForm.pourPart" class="form-ipt" placeholder="如：3#楼16层顶板" />
        </view>
        <view class="form-grid-2">
          <view class="form-item">
            <text class="form-lbl">打印强度 *</text>
            <input v-model="reqForm.strengthGrade" class="form-ipt" placeholder="如：C30P6" />
          </view>
          <view class="form-item">
            <text class="form-lbl">计划方量 (m³) *</text>
            <input v-model="reqForm.planVolume" type="digit" class="form-ipt tabular" placeholder="如：120" />
          </view>
        </view>
        <view class="form-grid-2">
          <view class="form-item">
            <text class="form-lbl">工地联系人</text>
            <input v-model="reqForm.contactName" class="form-ipt" placeholder="姓名" />
          </view>
          <view class="form-item">
            <text class="form-lbl">联系电话</text>
            <input v-model="reqForm.contactPhone" type="number" class="form-ipt tabular" placeholder="手机号" />
          </view>
        </view>
        <view class="btn-primary submit-full" :class="{ 'btn-primary-disabled': submitting }" @tap="submitRequest">
          {{ submitting ? '提交中...' : '立即提交报料计划' }}
        </view>
      </view>
    </view>

    <!-- 电子手写签收底部弹层（兼容小程序原生 canvas 与 H5 触控签名） -->
    <view v-if="signOpen" class="sheet-mask" @tap="signOpen = false">
      <view class="sheet-panel" @tap.stop>
        <view class="sheet-header">
          <text class="sheet-title">工地现场电子签收</text>
          <text class="sheet-close" @tap="signOpen = false">取消</text>
        </view>
        <view class="sheet-body">
          <view class="sign-meta tabular">
            {{ signTarget?.orderNo }} · {{ signTarget?.vehicleNo }} · {{ signTarget?.printStrength || signTarget?.strengthGrade }}
          </view>
          <view class="form-grid-2">
            <view class="form-item">
              <text class="form-lbl">实收方量 (m³) *</text>
              <input v-model="signForm.signVolume" type="digit" class="form-ipt tabular" />
            </view>
            <view class="form-item">
              <text class="form-lbl">签收人姓名 *</text>
              <input v-model="signForm.signPerson" class="form-ipt" placeholder="输入签收人" />
            </view>
          </view>

          <view class="form-item">
            <view class="row-between">
              <text class="form-lbl">手写签名区（请用手指书写）</text>
              <text class="clear-link" @tap="clearSignature">重写</text>
            </view>
            <view class="sig-box">
              <canvas
                canvas-id="sigCanvas"
                id="sigCanvas"
                class="sig-canvas"
                disable-scroll
                @touchstart="onTouchStart"
                @touchmove="onTouchMove"
                @touchend="onTouchEnd"
              />
            </view>
            <text class="sig-hint">{{ hasInk ? '已采集手写签名笔迹' : '请在上方虚线框内签名' }}</text>
          </view>
        </view>
        <view class="sheet-footer">
          <view class="btn-primary submit-full" :class="{ 'btn-primary-disabled': signing }" @tap="confirmSign">
            {{ signing ? '提交签收中...' : '确认电子签收' }}
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { getCurrentInstance, nextTick, reactive, ref, shallowRef, watch } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import StationBar from '@/components/StationBar.vue';
import { createMobileSiteOrder, listInTransitOrders, mobileSignOrder } from '@/api/mobile';
import { useStationStore } from '@/stores/station';
import { getToken } from '@/utils/auth';
import { fmtDateMDHM } from '@/utils/format';

const instance = getCurrentInstance();
const stationStore = useStationStore();

const activeTab = ref<'transit' | 'order'>('transit');
const loading = ref(false);
const submitting = ref(false);
const signing = ref(false);
const signOpen = ref(false);
const transitRows = shallowRef<any[]>([]);
const signTarget = ref<any>(null);
const hasInk = ref(false);

let canvasCtx: UniApp.CanvasContext | null = null;
let lastX = 0;
let lastY = 0;

const reqForm = reactive({
  customerName: '',
  projectName: '',
  constructionName: '',
  pourPart: '',
  strengthGrade: '',
  planVolume: '',
  contactName: '',
  contactPhone: ''
});

const signForm = reactive({
  signVolume: '10',
  signPerson: ''
});

async function loadTransit() {
  if (!getToken()) return;
  loading.value = true;
  try {
    const res = await listInTransitOrders();
    transitRows.value = res.data?.rows || [];
  } finally {
    loading.value = false;
    uni.stopPullDownRefresh();
  }
}

async function submitRequest() {
  if (submitting.value) return;
  if (!reqForm.customerName.trim() || !reqForm.projectName.trim() || !reqForm.constructionName.trim() || !reqForm.pourPart.trim()) {
    uni.showToast({ title: '请填写完整的项目、工地与浇筑部位', icon: 'none' });
    return;
  }
  if (!reqForm.strengthGrade.trim() || Number(reqForm.planVolume) <= 0) {
    uni.showToast({ title: '请填写打印强度和有效计划方量', icon: 'none' });
    return;
  }
  submitting.value = true;
  try {
    const res = await createMobileSiteOrder({
      ...reqForm,
      planVolume: Number(reqForm.planVolume)
    });
    uni.showToast({ title: `报料提交成功 ${res.data?.requestNo || ''}`, icon: 'success' });
    Object.assign(reqForm, {
      customerName: '',
      projectName: '',
      constructionName: '',
      pourPart: '',
      strengthGrade: '',
      planVolume: '',
      contactName: '',
      contactPhone: ''
    });
    activeTab.value = 'transit';
    loadTransit();
  } finally {
    submitting.value = false;
  }
}

async function openSign(o: any) {
  signTarget.value = o;
  signForm.signVolume = String(Number(o.dispatchVolume || 10));
  signForm.signPerson = o.signPerson || '';
  hasInk.value = false;
  signOpen.value = true;
  await nextTick();
  canvasCtx = uni.createCanvasContext('sigCanvas', instance?.proxy);
  clearSignature();
}

function getTouchPos(e: any) {
  const t = e.touches?.[0] || e.changedTouches?.[0] || {};
  return { x: Number(t.x ?? t.clientX ?? 0), y: Number(t.y ?? t.clientY ?? 0) };
}

function onTouchStart(e: any) {
  if (!canvasCtx) canvasCtx = uni.createCanvasContext('sigCanvas', instance?.proxy);
  const { x, y } = getTouchPos(e);
  lastX = x;
  lastY = y;
  hasInk.value = true;
  canvasCtx.setStrokeStyle('#0f172a');
  canvasCtx.setLineWidth(3);
  canvasCtx.setLineCap('round');
  canvasCtx.beginPath();
  canvasCtx.moveTo(x, y);
}

function onTouchMove(e: any) {
  if (!canvasCtx) return;
  const { x, y } = getTouchPos(e);
  canvasCtx.moveTo(lastX, lastY);
  canvasCtx.lineTo(x, y);
  canvasCtx.stroke();
  canvasCtx.draw(true);
  lastX = x;
  lastY = y;
}

function onTouchEnd() {
  // stroke committed incrementally
}

function clearSignature() {
  if (!canvasCtx) return;
  canvasCtx.setFillStyle('#ffffff');
  canvasCtx.fillRect(0, 0, 600, 300);
  canvasCtx.draw();
  hasInk.value = false;
}

function exportSignatureDataUrl(): Promise<string> {
  if (!hasInk.value) return Promise.resolve('');
  return new Promise((resolve) => {
    uni.canvasToTempFilePath(
      {
        canvasId: 'sigCanvas',
        fileType: 'png',
        success: (res) => {
          const path = res.tempFilePath || '';
          if (path.startsWith('data:image')) {
            resolve(path);
            return;
          }
          // #ifdef MP-WEIXIN
          try {
            const fs = uni.getFileSystemManager();
            const b64 = fs.readFileSync(path, 'base64') as string;
            resolve(b64 ? `data:image/png;base64,${b64}` : '');
          } catch {
            resolve('');
          }
          // #endif
          // #ifndef MP-WEIXIN
          resolve(path);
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
    const signatureDataUrl = await exportSignatureDataUrl();
    await mobileSignOrder(signTarget.value.taskOrderId, {
      signVolume: Number(signForm.signVolume || 0),
      signPerson: signForm.signPerson.trim(),
      signatureDataUrl
    });
    uni.showToast({ title: '电子签收成功', icon: 'success' });
    signOpen.value = false;
    loadTransit();
  } finally {
    signing.value = false;
  }
}

watch(() => stationStore.switchVersion, loadTransit);
onShow(loadTransit);
onPullDownRefresh(loadTransit);
</script>

<style scoped lang="scss">
.sub-tabs {
  margin: 16rpx 20rpx 0;
  padding: 6rpx;
  border-radius: 16rpx;
  background: #e2e8f0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6rpx;
}
.sub-tab {
  height: 64rpx;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  font-weight: 600;
  color: #475569;
}
.sub-tab-active {
  background: #ffffff;
  color: #2563eb;
  box-shadow: 0 2rpx 6rpx rgba(15, 23, 42, 0.08);
}

.body-pad {
  padding: 16rpx 20rpx 0;
}
.top-line {
  padding-bottom: 12rpx;
  border-bottom: 1px solid #f1f5f9;
}
.veh-no {
  font-size: 29rpx;
  font-weight: 700;
  color: #0f172a;
}
.drv-txt {
  font-size: 24rpx;
  color: #64748b;
}
.site-proj {
  margin-top: 12rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}
.site-sub {
  margin-top: 4rpx;
  font-size: 24rpx;
  color: #475569;
}
.spec-line {
  margin-top: 12rpx;
  display: flex;
  align-items: center;
  gap: 14rpx;
}
.vol-txt {
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
}
.text-ok {
  color: #059669;
}
.foot-line {
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1px solid #f1f5f9;
}
.ord-meta {
  font-size: 22rpx;
  color: #94a3b8;
}

.form-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 20rpx;
}
.form-item {
  margin-bottom: 18rpx;
}
.form-lbl {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
  margin-bottom: 8rpx;
}
.form-ipt {
  height: 76rpx;
  padding: 0 20rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  font-size: 27rpx;
  color: #0f172a;
}
.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
}
.submit-full {
  width: 100%;
  margin-top: 10rpx;
}
.sign-meta {
  font-size: 23rpx;
  color: #64748b;
  margin-bottom: 16rpx;
}
.clear-link {
  font-size: 24rpx;
  color: #dc2626;
  font-weight: 600;
}
.sig-box {
  border: 2rpx dashed #94a3b8;
  border-radius: 14rpx;
  overflow: hidden;
  background: #ffffff;
}
.sig-canvas {
  width: 100%;
  height: 260rpx;
}
.sig-hint {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #94a3b8;
}
</style>
