<template>
  <view class="app-shell login-shell">
    <view class="login-hero">
      <view class="brand-pill">CONCRETE ERP</view>
      <view class="login-title">智慧商砼移动工作台</view>
      <view class="login-sub">调度 · 工地 · 司机 · 质检 · 管理 专属移动终端</view>
    </view>

    <view class="m-card login-box">
      <view class="m-field">
        <text class="m-label">租户编号</text>
        <input v-model="form.tenantId" class="m-input tabular" placeholder="默认 000000" />
      </view>
      <view class="m-field">
        <text class="m-label">登录账号</text>
        <input v-model="form.username" class="m-input" placeholder="请输入账号" />
      </view>
      <view class="m-field">
        <text class="m-label">登录密码</text>
        <input v-model="form.password" password class="m-input" placeholder="请输入密码" @confirm="handleLogin" />
      </view>

      <!-- 进入角色快捷预选（方便多角色/演示直接进入对应工作台） -->
      <view class="m-field">
        <text class="m-label">登录进入工作台</text>
        <view class="role-pills">
          <view
            v-for="r in ROLE_LIST"
            :key="r.key"
            class="r-pill"
            :class="selectedRole === r.key ? 'r-pill-on' : ''"
            @tap="selectedRole = r.key"
          >
            {{ r.shortName }}
          </view>
        </view>
      </view>

      <view class="cta-full" :class="{ 'cta-full-disabled': submitting }" @tap="handleLogin">
        {{ submitting ? '登录中...' : '登 录' }}
      </view>

      <view class="demo-bar" @tap="fillDemo">
        <text class="demo-txt">一键填入演示账号 (admin / admin123)</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { ROLE_LIST, type MobileRoleKey, useRoleStore } from '@/stores/role';

const authStore = useAuthStore();
const stationStore = useStationStore();
const roleStore = useRoleStore();

const submitting = ref(false);
const selectedRole = ref<MobileRoleKey>(roleStore.currentRole);
const form = reactive({
  tenantId: '000000',
  username: '',
  password: ''
});

function fillDemo() {
  form.tenantId = '000000';
  form.username = 'admin';
  form.password = 'admin123';
}

async function handleLogin() {
  if (submitting.value) return;
  if (!form.username.trim() || !form.password) {
    uni.showToast({ title: '请输入账号和密码', icon: 'none' });
    return;
  }
  submitting.value = true;
  try {
    await authStore.login({
      tenantId: form.tenantId.trim() || '000000',
      username: form.username.trim(),
      password: form.password
    });
    const allowed = roleStore.resolveFromUser(authStore.roles, authStore.permissions);
    roleStore.switchRole(allowed.includes(selectedRole.value) ? selectedRole.value : allowed[0]);
    await stationStore.loadScope();
    uni.reLaunch({ url: '/pages/home/index' });
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
.login-shell {
  background: linear-gradient(180deg, #eff6ff 0%, #f4f6f9 45%, #f4f6f9 100%);
  padding: calc(56px + env(safe-area-inset-top)) 18px 32px;
}
.login-hero {
  margin-bottom: 24px;
}
.brand-pill {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  background: #2563eb;
  color: #ffffff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
}
.login-title {
  margin-top: 12px;
  font-size: 24px;
  font-weight: 900;
  color: #0f172a;
}
.login-sub {
  margin-top: 6px;
  font-size: 13px;
  color: #64748b;
}
.login-box {
  padding: 18px 16px;
}
.role-pills {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}
.r-pill {
  height: 34px;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}
.r-pill-on {
  background: #0f172a;
  color: #ffffff;
}
.demo-bar {
  margin-top: 14px;
  text-align: center;
  padding: 6px;
}
.demo-txt {
  font-size: 12px;
  color: #2563eb;
  font-weight: 600;
}
</style>
