<template>
  <view class="page-wrap">
    <StationBar title="司机端" :refreshing="loading" @refresh="loadData" />

    <view class="body-pad">
      <!-- 搜索筛选条 -->
      <view class="search-row">
        <view class="search-box flex-1">
          <input
            v-model="driverKw"
            class="search-ipt"
            placeholder="输入司机姓名或车牌号筛选"
            confirm-type="search"
            @confirm="loadData"
          />
          <text v-if="driverKw" class="clear-btn" @tap="driverKw = ''; loadData()">✕</text>
        </view>
        <view class="btn-sm btn-sm-primary search-btn" @tap="loadData">查询</view>
      </view>

      <!-- 近 7 日 KPI 三联卡 -->
      <view class="kpi-3 tabular">
        <view class="kpi-box kpi-blue">
          <text class="kpi-lbl">近7日趟次</text>
          <view class="kpi-num">{{ summary.totalTrips }}<text class="kpi-unit">车</text></view>
        </view>
        <view class="kpi-box kpi-green">
          <text class="kpi-lbl">运输方量</text>
          <view class="kpi-num">{{ summary.totalVolume }}<text class="kpi-unit">m³</text></view>
        </view>
        <view class="kpi-box kpi-amber">
          <text class="kpi-lbl">预计运费</text>
          <view class="kpi-num">¥{{ summary.totalFreight }}</view>
        </view>
      </view>

      <!-- 电子小票运单列表 -->
      <view v-for="o in rows" :key="String(o.taskOrderId)" class="card">
        <view class="row-between top-line">
          <text class="ord-no tabular">{{ o.orderNo }}</text>
          <text class="tag" :class="o.orderStatus === '5' || o.orderStatus === '4' ? 'tag-success' : 'tag-primary'">
            {{ o.orderStatus === '5' ? '已签收' : o.orderStatus === '4' ? '已回站' : '运输中' }}
          </text>
        </view>

        <view class="proj-txt truncate">{{ o.projectName || '-' }}</view>
        <view class="site-txt truncate">{{ o.constructionName || '-' }} {{ o.pourPart ? `· ${o.pourPart}` : '' }}</view>

        <view class="meta-line tabular">
          <text v-if="o.vehicleCode" class="tag tag-primary">{{ o.vehicleCode }}</text>
          <text class="meta-strong">{{ o.vehicleNo }}</text>
          <text class="meta-sub">{{ o.driverName || '-' }}</text>
          <text class="tag tag-solid-primary">{{ o.printStrength || o.strengthGrade }}</text>
          <text class="meta-strong">{{ Number(o.dispatchVolume || 0).toFixed(1) }} m³</text>
        </view>

        <view class="row-between foot-line tabular">
          <text class="foot-time">第 {{ o.tripSeq || 1 }} 车 · {{ fmtDateMDHM(o.dispatchTime) }}</text>
          <text class="freight-val">运费 ¥{{ Number(o.freightAmount || 0).toFixed(2) }}</text>
        </view>
      </view>

      <view v-if="!loading && !rows.length" class="empty-box">暂无近 7 日电子小票记录</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref, shallowRef, watch } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import StationBar from '@/components/StationBar.vue';
import { getMobileDriverSummary } from '@/api/mobile';
import { useStationStore } from '@/stores/station';
import { getToken } from '@/utils/auth';
import { fmtDateMDHM } from '@/utils/format';

const stationStore = useStationStore();

const loading = ref(false);
const driverKw = ref('');
const rows = shallowRef<any[]>([]);
const summary = reactive({ totalTrips: 0, totalVolume: 0, totalFreight: 0 });

async function loadData() {
  if (!getToken()) return;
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
    uni.stopPullDownRefresh();
  }
}

watch(() => stationStore.switchVersion, loadData);
onShow(loadData);
onPullDownRefresh(loadData);
</script>

<style scoped lang="scss">
.body-pad {
  padding: 16rpx 20rpx 0;
}
.search-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 18rpx;
}
.search-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14rpx;
  height: 70rpx;
  padding: 0 20rpx;
  display: flex;
  align-items: center;
}
.search-ipt {
  flex: 1;
  font-size: 26rpx;
}
.clear-btn {
  font-size: 24rpx;
  color: #94a3b8;
  padding: 8rpx;
}
.search-btn {
  height: 70rpx;
  padding: 0 28rpx;
}

.kpi-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12rpx;
  margin-bottom: 18rpx;
}
.kpi-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-left: 6rpx solid #2563eb;
  border-radius: 16rpx;
  padding: 16rpx;
}
.kpi-green {
  border-left-color: #10b981;
}
.kpi-amber {
  border-left-color: #f59e0b;
}
.kpi-lbl {
  font-size: 21rpx;
  color: #64748b;
}
.kpi-num {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
  margin-top: 6rpx;
}
.kpi-unit {
  font-size: 20rpx;
  color: #64748b;
  margin-left: 4rpx;
}

.top-line {
  padding-bottom: 10rpx;
  border-bottom: 1px solid #f1f5f9;
}
.ord-no {
  font-size: 27rpx;
  font-weight: 700;
  color: #0f172a;
}
.proj-txt {
  margin-top: 10rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}
.site-txt {
  margin-top: 4rpx;
  font-size: 23rpx;
  color: #64748b;
}
.meta-line {
  margin-top: 12rpx;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}
.meta-strong {
  font-size: 24rpx;
  font-weight: 700;
  color: #1e293b;
}
.meta-sub {
  font-size: 23rpx;
  color: #64748b;
}
.foot-line {
  margin-top: 12rpx;
  padding-top: 10rpx;
  border-top: 1px solid #f1f5f9;
}
.foot-time {
  font-size: 22rpx;
  color: #94a3b8;
}
.freight-val {
  font-size: 25rpx;
  font-weight: 700;
  color: #d97706;
}
</style>
