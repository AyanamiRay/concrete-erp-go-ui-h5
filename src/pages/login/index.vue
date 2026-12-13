<template>
  <view class="login-page">
    <view class="hero">
      <view class="brand-badge">CONCRETE ERP</view>
      <view class="brand-title">智慧商砼移动调度</view>
      <view class="brand-sub">微信小程序 & H5 双端 · 调度看板 / 工地签收 / 司机小票</view>
    </view>

    <view class="login-card">
      <view class="field">
        <text class="lbl">租户编号</text>
        <input v-model="form.tenantId" class="ipt tabular" placeholder="默认 000000" />
      </view>
      <view class="field">
        <text class="lbl">账号</text>
        <input v-model="form.username" class="ipt" placeholder="请输入登录账号" />
      </view>
      <view class="field">
        <text class="lbl">密码</text>
        <input v-model="form.password" password class="ipt" placeholder="请输入密码" @confirm="handleLogin" />
      </view>

      <view class="btn-primary login-btn" :class="{ 'btn-primary-disabled': submitting }" @tap="handleLogin">
        {{ submitting ? '登录中...' : '登 录' }}
      </view>

      <view class="demo-row">
        <text class="demo-link" @tap="fillDemo">一键填入演示账号 (admin)</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';

const authStore = useAuthStore();
const stationStore = useStationStore();

const submitting = ref(false);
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
    await stationStore.loadScope();
    uni.switchTab({ url: '/pages/dispatch/index' });
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
.login-page {
  min-height: 100vh;
  background: linear-gradient(180deg, #eff6ff 0%, #f1f5f9 45%, #f1f5f9 100%);
  padding: calc(110rpx + env(safe-area-inset-top)) 36rpx 60rpx;
}
.hero {
  margin-bottom: 48rpx;
}
.brand-badge {
  display: inline-block;
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  background: #2563eb;
  color: #ffffff;
  font-size: 21rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
}
.brand-title {
  margin-top: 20rpx;
  font-size: 46rpx;
  font-weight: 800;
  color: #0f172a;
}
.brand-sub {
  margin-top: 10rpx;
  font-size: 25rpx;
  color: #64748b;
}

.login-card {
  background: #ffffff;
  border-radius: 24rpx;
  border: 1px solid #e2e8f0;
  padding: 36rpx 32rpx;
  box-shadow: 0 12rpx 32rpx rgba(15, 23, 42, 0.06);
}
.field {
  margin-bottom: 24rpx;
}
.lbl {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
  margin-bottom: 10rpx;
}
.ipt {
  height: 84rpx;
  padding: 0 22rpx;
  border-radius: 14rpx;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  font-size: 28rpx;
  color: #0f172a;
}
.login-btn {
  width: 100%;
  height: 88rpx;
  margin-top: 16rpx;
  font-size: 30rpx;
}
.demo-row {
  margin-top: 24rpx;
  text-align: center;
}
.demo-link {
  font-size: 24rpx;
  color: #2563eb;
  font-weight: 600;
}
</style>
