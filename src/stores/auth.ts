import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getUserInfoApi, loginApi, logoutApi, type LoginPayload } from '@/api/auth';
import {
  clearAuthStorage,
  getStoredUser,
  getTenantId,
  getToken,
  setStoredUser,
  setTenantId,
  setToken
} from '@/utils/auth';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(getToken());
  const tenantId = ref<string>(getTenantId());
  const user = ref<any>(getStoredUser());
  const permissions = ref<string[]>([]);
  const roles = ref<string[]>([]);

  async function login(payload: LoginPayload) {
    const res = await loginApi(payload);
    const tk = res.data?.access_token || '';
    if (!tk) throw new Error('未获取到登录令牌');
    token.value = tk;
    tenantId.value = payload.tenantId || '000000';
    setToken(tk);
    setTenantId(tenantId.value);
    await fetchUserInfo();
  }

  async function fetchUserInfo() {
    if (!token.value) return null;
    try {
      const res = await getUserInfoApi();
      user.value = res.data?.user || null;
      roles.value = res.data?.roles || [];
      permissions.value = res.data?.permissions || [];
      setStoredUser(user.value);
      return user.value;
    } catch {
      return null;
    }
  }

  async function logout() {
    try {
      if (token.value) await logoutApi();
    } catch {
      // ignore network error on logout
    }
    token.value = '';
    user.value = null;
    roles.value = [];
    permissions.value = [];
    clearAuthStorage();
  }

  return {
    token,
    tenantId,
    user,
    roles,
    permissions,
    login,
    fetchUserInfo,
    logout
  };
});
