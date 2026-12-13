<template>
  <view class="page-wrap">
    <StationBar title="我的" :show-refresh="false" />

    <view class="body-pad">
      <!-- 用户资料卡 -->
      <view class="card profile-card">
        <view class="avatar">{{ avatarText }}</view>
        <view class="flex-1">
          <view class="user-name">{{ authStore.user?.nickName || authStore.user?.userName || '调度员' }}</view>
          <view class="user-sub tabular">
            账号 {{ authStore.user?.userName || '-' }} · 租户 {{ authStore.tenantId }}
          </view>
        </view>
        <text class="tag tag-primary">{{ stationStore.currentStationName }}</text>
      </view>

      <!-- 站点权限与视角 -->
      <view class="card">
        <view class="sec-title">当前搅拌站权限</view>
        <view class="st-list">
          <view
            v-if="stationStore.groupAccess"
            class="st-row"
            :class="stationStore.currentStationId === '0' ? 'st-row-active' : ''"
            @tap="stationStore.switchStation('0')"
          >
            <text>集团总览（只读）</text>
            <text v-if="stationStore.currentStationId === '0'" class="st-on">当前</text>
          </view>
          <view
            v-for="s in stationStore.stations"
            :key="String(s.stationId)"
            class="st-row"
            :class="String(stationStore.currentStationId) === String(s.stationId) ? 'st-row-active' : ''"
            @tap="stationStore.switchStation(s.stationId)"
          >
            <text>{{ s.stationName }}</text>
            <text v-if="String(stationStore.currentStationId) === String(s.stationId)" class="st-on">当前</text>
          </view>
        </view>
      </view>

      <!-- 服务接口配置（便于小程序真机/私有化部署切换后端域名） -->
      <view class="card">
        <view class="sec-title">后端服务地址配置</view>
        <view class="api-tip">H5 开发默认走 /api 代理；微信小程序真机请填 HTTPS 域名</view>
        <view class="api-row">
          <input v-model="apiBase" class="api-ipt" placeholder="例如 https://erp.example.com" />
          <view class="btn-sm btn-sm-primary" @tap="saveApi">保存</view>
        </view>
      </view>

      <!-- 退出登录 -->
      <view class="logout-btn" @tap="handleLogout">退出当前账号</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import StationBar from '@/components/StationBar.vue';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { getApiBaseUrl, setApiBaseUrl } from '@/utils/auth';

const authStore = useAuthStore();
const stationStore = useStationStore();
const apiBase = ref(getApiBaseUrl());

const avatarText = computed(() => {
  const n = authStore.user?.nickName || authStore.user?.userName || '砼';
  return String(n).slice(0, 1).toUpperCase();
});

function saveApi() {
  setApiBaseUrl(apiBase.value);
  uni.showToast({ title: '服务地址已更新', icon: 'success' });
}

function handleLogout() {
  uni.showModal({
    title: '退出登录',
    content: '确认退出当前账号并返回登录页？',
    success: async (res) => {
      if (!res.confirm) return;
      await authStore.logout();
      stationStore.reset();
      uni.reLaunch({ url: '/pages/login/index' });
    }
  });
}

onShow(() => {
  apiBase.value = getApiBaseUrl();
  if (!authStore.user && authStore.token) {
    authStore.fetchUserInfo();
  }
});
</script>

<style scoped lang="scss">
.body-pad {
  padding: 18rpx 20rpx 0;
}
.profile-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
}
.avatar {
  width: 88rpx;
  height: 88rpx;
  border-radius: 999rpx;
  background: #2563eb;
  color: #ffffff;
  font-size: 36rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.user-name {
  font-size: 32rpx;
  font-weight: 700;
  color: #0f172a;
}
.user-sub {
  font-size: 23rpx;
  color: #64748b;
  margin-top: 4rpx;
}

.sec-title {
  font-size: 27rpx;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 14rpx;
}
.st-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.st-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 20rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 26rpx;
  color: #334155;
}
.st-row-active {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #1d4ed8;
  font-weight: 700;
}
.st-on {
  font-size: 22rpx;
  color: #2563eb;
}

.api-tip {
  font-size: 22rpx;
  color: #64748b;
  margin-bottom: 12rpx;
}
.api-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.api-ipt {
  flex: 1;
  height: 68rpx;
  padding: 0 18rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  font-size: 25rpx;
}

.logout-btn {
  margin-top: 24rpx;
  height: 82rpx;
  border-radius: 16rpx;
  background: #ffffff;
  border: 1px solid #fecaca;
  color: #dc2626;
  font-size: 28rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
