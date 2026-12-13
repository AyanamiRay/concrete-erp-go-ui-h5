<template>
  <view class="topnav-wrap">
    <view :style="{ height: statusBarHeight + 'px' }" />
    <view class="topnav-bar">
      <view class="row-center flex-1">
        <text class="topnav-title">{{ title }}</text>
        <view class="st-chip" @tap="openStationPicker">
          <view class="st-dot" :class="stationStore.isGroupScope ? 'dot-amber' : 'dot-green'" />
          <text class="st-txt truncate">{{ stationStore.currentStationName }}</text>
          <AppIcon v-if="stationStore.canSwitch" name="chevronDown" :size="13" color="#64748b" />
        </view>
      </view>

      <view class="row-center shrink-0">
        <view v-if="showSearch" class="icon-btn" @tap="$emit('search')">
          <AppIcon name="search" :size="18" :color="searchActive ? '#2563eb' : '#475569'" />
        </view>
        <view v-if="showRefresh" class="icon-btn" @tap="$emit('refresh')">
          <AppIcon name="refresh" :size="17" :color="refreshing ? '#2563eb' : '#475569'" />
        </view>
      </view>
    </view>

    <!-- 站点切换底部抽屉 -->
    <BottomSheet v-model:visible="stationOpen" title="切换搅拌站视角">
      <view
        v-if="stationStore.groupAccess"
        class="st-option"
        :class="stationStore.currentStationId === '0' ? 'st-option-active' : ''"
        @tap="pickStation('0')"
      >
        <view class="flex-1">
          <view class="st-opt-title">集团总览（跨站只读）</view>
          <view class="st-opt-sub">汇总查看所有站点数据，派车/修改需切换具体站点</view>
        </view>
        <AppIcon v-if="stationStore.currentStationId === '0'" name="check" :size="18" color="#2563eb" />
      </view>

      <view
        v-for="s in stationStore.stations"
        :key="String(s.stationId)"
        class="st-option"
        :class="String(stationStore.currentStationId) === String(s.stationId) ? 'st-option-active' : ''"
        @tap="pickStation(s.stationId)"
      >
        <view class="flex-1">
          <view class="st-opt-title">{{ s.stationName }}</view>
          <view class="st-opt-sub">{{ s.stationCode ? `${s.stationCode} · ` : '' }}单站实时作业视角</view>
        </view>
        <AppIcon v-if="String(stationStore.currentStationId) === String(s.stationId)" name="check" :size="18" color="#2563eb" />
      </view>
    </BottomSheet>
  </view>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import BottomSheet from './BottomSheet.vue';
import { useStationStore } from '@/stores/station';

withDefaults(
  defineProps<{
    title: string;
    showSearch?: boolean;
    searchActive?: boolean;
    showRefresh?: boolean;
    refreshing?: boolean;
  }>(),
  {
    showSearch: false,
    searchActive: false,
    showRefresh: true,
    refreshing: false
  }
);

defineEmits<{
  (e: 'search'): void;
  (e: 'refresh'): void;
}>();

const stationStore = useStationStore();
const stationOpen = ref(false);
const statusBarHeight = ref(0);

onMounted(() => {
  try {
    statusBarHeight.value = uni.getSystemInfoSync()?.statusBarHeight || 0;
  } catch {
    statusBarHeight.value = 0;
  }
});

function openStationPicker() {
  if (!stationStore.canSwitch) return;
  stationOpen.value = true;
}

function pickStation(sid: string | number) {
  stationStore.switchStation(sid);
  stationOpen.value = false;
}
</script>

<style scoped lang="scss">
.topnav-wrap {
  position: sticky;
  top: 0;
  z-index: 200;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid #e2e8f0;
}

.topnav-bar {
  height: 48px;
  padding: 0 12px;
  /* #ifdef MP-WEIXIN */
  padding-right: 98px;
  /* #endif */
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.topnav-title {
  font-size: 17px;
  font-weight: 800;
  color: #0f172a;
  white-space: nowrap;
}

.st-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 150px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: #f1f5f9;
}

.st-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
}
.dot-green {
  background: #10b981;
}
.dot-amber {
  background: #f59e0b;
}

.st-txt {
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}

.icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-btn:active {
  background: #e2e8f0;
}

.st-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  margin-bottom: 10px;
}

.st-option-active {
  border-color: #2563eb;
  background: #eff6ff;
}

.st-opt-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.st-opt-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 3px;
}
</style>
