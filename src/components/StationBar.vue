<template>
  <view class="nav-wrap">
    <view class="status-spacer" :style="{ height: statusBarHeight + 'px' }" />
    <view class="nav-bar">
      <view class="nav-left">
        <text class="nav-title">{{ title }}</text>
        <view class="station-pill" @tap="openPicker">
          <view class="station-dot" :class="stationStore.isGroupScope ? 'dot-amber' : 'dot-green'" />
          <text class="station-name truncate">{{ stationStore.currentStationName }}</text>
          <text v-if="stationStore.canSwitch" class="station-arrow">▾</text>
        </view>
      </view>
      <view class="nav-right">
        <view v-if="showRefresh" class="refresh-btn" @tap="$emit('refresh')">
          <text>{{ refreshing ? '刷新中' : '刷新' }}</text>
        </view>
      </view>
    </view>

    <!-- 站点切换底部弹层 -->
    <view v-if="pickerOpen" class="sheet-mask" @tap="pickerOpen = false">
      <view class="sheet-panel" @tap.stop>
        <view class="sheet-header">
          <text class="sheet-title">切换搅拌站视角</text>
          <text class="sheet-close" @tap="pickerOpen = false">关闭</text>
        </view>
        <view class="sheet-body">
          <view
            v-if="stationStore.groupAccess"
            class="st-item"
            :class="stationStore.currentStationId === '0' ? 'st-item-active' : ''"
            @tap="selectStation('0')"
          >
            <view class="flex-1">
              <view class="st-item-title">集团总览（全部站点 · 只读）</view>
              <view class="st-item-sub">跨站汇总查看全部任务、车辆与运单，派车需切至具体站点</view>
            </view>
            <text v-if="stationStore.currentStationId === '0'" class="st-check">✓</text>
          </view>

          <view
            v-for="s in stationStore.stations"
            :key="String(s.stationId)"
            class="st-item"
            :class="String(stationStore.currentStationId) === String(s.stationId) ? 'st-item-active' : ''"
            @tap="selectStation(s.stationId)"
          >
            <view class="flex-1">
              <view class="st-item-title">{{ s.stationName }}</view>
              <view class="st-item-sub">{{ s.stationCode ? `站码 ${s.stationCode} · ` : '' }}单站调度与发运作业视角</view>
            </view>
            <text v-if="String(stationStore.currentStationId) === String(s.stationId)" class="st-check">✓</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useStationStore } from '@/stores/station';

withDefaults(
  defineProps<{
    title: string;
    showRefresh?: boolean;
    refreshing?: boolean;
  }>(),
  {
    showRefresh: true,
    refreshing: false
  }
);

defineEmits<{ (e: 'refresh'): void }>();

const stationStore = useStationStore();
const pickerOpen = ref(false);
const statusBarHeight = ref(0);

onMounted(() => {
  try {
    const info = uni.getSystemInfoSync();
    statusBarHeight.value = info?.statusBarHeight || 0;
  } catch {
    statusBarHeight.value = 0;
  }
  if (!stationStore.loaded) {
    stationStore.loadScope();
  }
});

function openPicker() {
  if (!stationStore.canSwitch) return;
  pickerOpen.value = true;
}

function selectStation(sid: string | number) {
  stationStore.switchStation(sid);
  pickerOpen.value = false;
}
</script>

<style scoped lang="scss">
.nav-wrap {
  position: sticky;
  top: 0;
  z-index: 200;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}

.nav-bar {
  height: 88rpx;
  padding: 0 24rpx;
  /* 微信小程序右上角预留胶囊按钮避让空间 */
  /* #ifdef MP-WEIXIN */
  padding-right: 196rpx;
  /* #endif */
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.nav-left {
  display: flex;
  align-items: center;
  gap: 14rpx;
  min-width: 0;
  flex: 1;
}

.nav-title {
  font-size: 34rpx;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
}

.station-pill {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  max-width: 300rpx;
  height: 50rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
}

.station-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 999rpx;
  flex-shrink: 0;
}
.dot-green {
  background: #10b981;
}
.dot-amber {
  background: #f59e0b;
}

.station-name {
  font-size: 23rpx;
  font-weight: 600;
  color: #334155;
}

.station-arrow {
  font-size: 20rpx;
  color: #64748b;
  flex-shrink: 0;
}

.refresh-btn {
  height: 52rpx;
  padding: 0 20rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 23rpx;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}

.st-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 22rpx 24rpx;
  border-radius: 16rpx;
  border: 1px solid #e2e8f0;
  margin-bottom: 16rpx;
  background: #ffffff;
}

.st-item-active {
  border-color: #2563eb;
  background: #eff6ff;
}

.st-item-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
}

.st-item-sub {
  font-size: 22rpx;
  color: #64748b;
  margin-top: 6rpx;
}

.st-check {
  font-size: 32rpx;
  font-weight: 700;
  color: #2563eb;
}
</style>
