<template>
  <view class="tabbar-wrap">
    <view class="tabbar-inner">
      <view
        v-for="item in roleStore.currentTabs"
        :key="item.key"
        class="tab-item"
        :class="roleStore.activeTab === item.key ? 'tab-active' : ''"
        @tap="roleStore.switchTab(item.key)"
      >
        <view class="tab-icon-box">
          <AppIcon
            :name="item.icon"
            :size="21"
            :color="roleStore.activeTab === item.key ? roleStore.roleMeta.accent : '#94a3b8'"
          />
          <view v-if="(roleStore.badges[item.key] || 0) > 0" class="tab-badge tabular">
            {{ roleStore.badges[item.key] > 99 ? '99+' : roleStore.badges[item.key] }}
          </view>
        </view>
        <text
          class="tab-lbl"
          :style="{ color: roleStore.activeTab === item.key ? roleStore.roleMeta.accent : '#64748b' }"
        >
          {{ item.label }}
        </text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import AppIcon from './AppIcon.vue';
import { useRoleStore } from '@/stores/role';

const roleStore = useRoleStore();
</script>

<style scoped lang="scss">
.tabbar-wrap {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 300;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(12px);
  border-top: 1px solid #e2e8f0;
  padding-bottom: env(safe-area-inset-bottom);
}

/* #ifdef H5 */
@media (min-width: 520px) {
  .tabbar-wrap {
    max-width: 430px;
    left: 50%;
    right: auto;
    width: 100%;
    transform: translateX(-50%);
  }
}
/* #endif */

.tabbar-inner {
  height: 56px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
}

.tab-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.tab-icon-box {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 24px;
}

.tab-badge {
  position: absolute;
  top: -4px;
  right: -12px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tab-lbl {
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}
</style>
