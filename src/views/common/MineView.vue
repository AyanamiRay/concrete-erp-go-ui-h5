<template>
  <view class="sub-page">
    <TopNav title="我的" :show-refresh="false" />

    <view class="scroll-content">
      <!-- 用户资料卡 -->
      <view class="m-card profile-row">
        <view class="avatar" :style="{ background: roleStore.roleMeta.accent }">{{ avatarChar }}</view>
        <view class="flex-1">
          <view class="p-name">{{ authStore.user?.nickName || authStore.user?.userName || '站点成员' }}</view>
          <view class="p-sub tabular">
            {{ authStore.user?.userName || '-' }} · 租户 {{ authStore.tenantId }}
          </view>
        </view>
        <text class="pill pill-blue">{{ roleStore.roleMeta.name }}</text>
      </view>

      <!-- 角色专属工作台切换（不同岗位展示完全不同的底部菜单与首页） -->
      <view class="m-card">
        <view class="row-between" style="margin-bottom: 10px;">
          <text class="sec-t">切换岗位工作台</text>
          <text class="sec-hint">不同角色专属菜单</text>
        </view>
        <view class="role-grid">
          <view
            v-for="r in availableRoles"
            :key="r.key"
            class="role-card"
            :class="roleStore.currentRole === r.key ? 'role-card-active' : ''"
            @tap="pickRole(r.key)"
          >
            <view class="row-between">
              <text class="rc-name">{{ r.name }}</text>
              <view class="rc-dot" :style="{ background: r.accent }" />
            </view>
            <text class="rc-desc">{{ r.desc }}</text>
            <view class="rc-tabs">
              <text v-for="t in r.tabs.slice(0, 3)" :key="t.key" class="rc-tab-chip">{{ t.label }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 后端接口域名设置（方便小程序真机联调/私有化部署） -->
      <view class="m-card">
        <text class="sec-t" style="display: block; margin-bottom: 6px;">服务接口地址</text>
        <text class="sec-hint" style="display: block; margin-bottom: 10px;">H5 开发默认走 /api；微信小程序真机请填 HTTPS 域名</text>
        <view class="row-center">
          <input v-model="apiBase" class="m-input flex-1" placeholder="https://erp.example.com" />
          <view class="action-btn action-btn-primary shrink-0" @tap="saveApi">保存</view>
        </view>
      </view>

      <!-- 退出登录 -->
      <view class="logout-bar" @tap="doLogout">退出当前账号</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { ROLE_CONFIGS, type MobileRoleKey, useRoleStore } from '@/stores/role';
import { getApiBaseUrl, setApiBaseUrl } from '@/utils/auth';

const authStore = useAuthStore();
const stationStore = useStationStore();
const roleStore = useRoleStore();

const apiBase = ref(getApiBaseUrl());

const avatarChar = computed(() => String(authStore.user?.nickName || authStore.user?.userName || '砼').slice(0, 1).toUpperCase());

const availableRoles = computed(() => {
  const keys = roleStore.resolveFromUser(authStore.roles, authStore.permissions);
  return keys.map((k) => ROLE_CONFIGS[k]);
});

function pickRole(key: MobileRoleKey) {
  roleStore.switchRole(key);
  uni.showToast({ title: `已切换至「${ROLE_CONFIGS[key].name}」`, icon: 'none' });
}

function saveApi() {
  setApiBaseUrl(apiBase.value);
  uni.showToast({ title: '服务地址已保存', icon: 'success' });
}

function doLogout() {
  uni.showModal({
    title: '退出登录',
    content: '确认退出当前账号？',
    success: async (res) => {
      if (!res.confirm) return;
      await authStore.logout();
      stationStore.reset();
      uni.reLaunch({ url: '/pages/login/index' });
    }
  });
}
</script>

<style scoped lang="scss">
.sub-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.profile-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.avatar {
  width: 46px;
  height: 46px;
  border-radius: 999px;
  color: #ffffff;
  font-size: 18px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.p-name {
  font-size: 16px;
  font-weight: 800;
  color: #0f172a;
}
.p-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 2px;
}

.sec-t {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.sec-hint {
  font-size: 11px;
  color: #94a3b8;
}

.role-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.role-card {
  padding: 11px 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}
.role-card-active {
  background: #eff6ff;
  border-color: #2563eb;
}
.rc-name {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.rc-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
}
.rc-desc {
  display: block;
  font-size: 11px;
  color: #64748b;
  margin-top: 3px;
}
.rc-tabs {
  display: flex;
  gap: 6px;
  margin-top: 7px;
}
.rc-tab-chip {
  padding: 2px 8px;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
}

.logout-bar {
  margin-top: 12px;
  height: 44px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #fecaca;
  color: #dc2626;
  font-size: 14px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
