import { defineStore } from 'pinia';
import { computed, reactive, ref } from 'vue';

export type MobileRoleKey = 'dispatch' | 'site' | 'driver' | 'qc' | 'boss';

export interface RoleTabDef {
  key: string;
  label: string;
  icon: string;
}

export interface RoleMeta {
  key: MobileRoleKey;
  name: string;
  shortName: string;
  desc: string;
  accent: string;
  tabs: RoleTabDef[];
}

export const ROLE_CONFIGS: Record<MobileRoleKey, RoleMeta> = {
  dispatch: {
    key: 'dispatch',
    name: '调度员',
    shortName: '调度',
    desc: '产线车位监控 · 任务一键派车 · 车池与运单推进',
    accent: '#2563eb',
    tabs: [
      { key: 'dispatch_tasks', label: '派车', icon: 'send' },
      { key: 'dispatch_trucks', label: '车池', icon: 'truck' },
      { key: 'dispatch_orders', label: '运单', icon: 'list' },
      { key: 'mine', label: '我的', icon: 'user' }
    ]
  },
  site: {
    key: 'site',
    name: '工地端',
    shortName: '工地',
    desc: '在途车辆 ETA · 现场手写签收 · 一键点选报料',
    accent: '#059669',
    tabs: [
      { key: 'site_transit', label: '在途', icon: 'clock' },
      { key: 'site_order', label: '报料', icon: 'plus' },
      { key: 'site_records', label: '签收', icon: 'check' },
      { key: 'mine', label: '我的', icon: 'user' }
    ]
  },
  driver: {
    key: 'driver',
    name: '司机端',
    shortName: '司机',
    desc: '当前运单大按钮推进 · 电子小票 · 近7日运费统计',
    accent: '#d97706',
    tabs: [
      { key: 'driver_current', label: '接单', icon: 'truck' },
      { key: 'driver_tickets', label: '小票', icon: 'receipt' },
      { key: 'driver_stats', label: '收入', icon: 'chart' },
      { key: 'mine', label: '我的', icon: 'user' }
    ]
  },
  qc: {
    key: 'qc',
    name: '质检实验室',
    shortName: '质检',
    desc: '生产配比一键签发 · 试块 7d/28d 评定 · 出厂合格证',
    accent: '#7c3aed',
    tabs: [
      { key: 'qc_recipe', label: '配比', icon: 'flask' },
      { key: 'qc_specimen', label: '试块', icon: 'cube' },
      { key: 'qc_cert', label: '合格证', icon: 'shield' },
      { key: 'mine', label: '我的', icon: 'user' }
    ]
  },
  boss: {
    key: 'boss',
    name: '站长 / 管理',
    shortName: '管理',
    desc: '今日经营快报 · 移动审批中心 · 站内生产与仓位监控',
    accent: '#0f172a',
    tabs: [
      { key: 'boss_overview', label: '经营', icon: 'chart' },
      { key: 'boss_audit', label: '审批', icon: 'stamp' },
      { key: 'boss_monitor', label: '监控', icon: 'pulse' },
      { key: 'mine', label: '我的', icon: 'user' }
    ]
  }
};

export const ROLE_LIST: RoleMeta[] = [
  ROLE_CONFIGS.dispatch,
  ROLE_CONFIGS.site,
  ROLE_CONFIGS.driver,
  ROLE_CONFIGS.qc,
  ROLE_CONFIGS.boss
];

const ROLE_STORAGE_KEY = 'concrete-erp-h5:active-role';

export const useRoleStore = defineStore('role', () => {
  const saved = String(uni.getStorageSync(ROLE_STORAGE_KEY) || '') as MobileRoleKey;
  const currentRole = ref<MobileRoleKey>(ROLE_CONFIGS[saved] ? saved : 'dispatch');
  const activeTab = ref<string>(ROLE_CONFIGS[currentRole.value].tabs[0].key);
  const badges = reactive<Record<string, number>>({});

  const roleMeta = computed(() => ROLE_CONFIGS[currentRole.value]);
  const currentTabs = computed(() => roleMeta.value.tabs);

  /** 根据后端返回的角色/权限自动推导允许的角色列表与默认工作台 */
  function resolveFromUser(roles: string[] = [], perms: string[] = []): MobileRoleKey[] {
    const rSet = new Set(roles.map((r) => String(r).toLowerCase()));
    const isAdmin =
      rSet.has('admin') ||
      rSet.has('superadmin') ||
      rSet.has('group_admin') ||
      perms.includes('*:*:*');

    if (isAdmin) {
      return ['dispatch', 'site', 'driver', 'qc', 'boss'];
    }
    const allowed: MobileRoleKey[] = [];
    if (rSet.has('dispatcher') || perms.some((p) => p.includes('taskOrder:dispatch'))) allowed.push('dispatch');
    if (rSet.has('site') || rSet.has('customer') || perms.some((p) => p.includes('mobile'))) allowed.push('site');
    if (rSet.has('driver')) allowed.push('driver');
    if (rSet.has('qc') || rSet.has('lab') || perms.some((p) => p.includes('quality') || p.includes('prodRecipe'))) allowed.push('qc');
    if (rSet.has('boss') || rSet.has('manager') || perms.some((p) => p.includes('report:overview') || p.includes('audit'))) allowed.push('boss');
    return allowed.length ? allowed : ['dispatch', 'site', 'driver', 'qc', 'boss'];
  }

  function switchRole(next: MobileRoleKey, targetTabKey?: string) {
    if (!ROLE_CONFIGS[next]) return;
    currentRole.value = next;
    uni.setStorageSync(ROLE_STORAGE_KEY, next);
    const tabs = ROLE_CONFIGS[next].tabs;
    activeTab.value = targetTabKey && tabs.some((t) => t.key === targetTabKey) ? targetTabKey : tabs[0].key;
  }

  function switchTab(tabKey: string) {
    if (activeTab.value === tabKey) return;
    activeTab.value = tabKey;
  }

  function setBadge(tabKey: string, count: number) {
    badges[tabKey] = count > 0 ? count : 0;
  }

  return {
    currentRole,
    activeTab,
    badges,
    roleMeta,
    currentTabs,
    resolveFromUser,
    switchRole,
    switchTab,
    setBadge
  };
});
