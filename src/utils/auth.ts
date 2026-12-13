const TOKEN_KEY = 'concrete-erp-h5:token';
const TENANT_KEY = 'concrete-erp-h5:tenant-id';
const STATION_KEY = 'concrete-erp-h5:station-id';
const USER_KEY = 'concrete-erp-h5:user';
const API_BASE_KEY = 'concrete-erp-h5:api-base';

export function getToken(): string {
  return String(uni.getStorageSync(TOKEN_KEY) || '');
}
export function setToken(token: string) {
  if (token) uni.setStorageSync(TOKEN_KEY, token);
  else uni.removeStorageSync(TOKEN_KEY);
}

export function getTenantId(): string {
  return String(uni.getStorageSync(TENANT_KEY) || '000000');
}
export function setTenantId(tid: string) {
  uni.setStorageSync(TENANT_KEY, tid || '000000');
}

export function getStoredStationId(): string {
  return String(uni.getStorageSync(STATION_KEY) || '');
}
export function setStoredStationId(sid: string) {
  if (sid) uni.setStorageSync(STATION_KEY, sid);
  else uni.removeStorageSync(STATION_KEY);
}

export function getStoredUser<T = any>(): T | null {
  try {
    const raw = uni.getStorageSync(USER_KEY);
    if (!raw) return null;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}
export function setStoredUser(user: any) {
  if (user) uni.setStorageSync(USER_KEY, JSON.stringify(user));
  else uni.removeStorageSync(USER_KEY);
}

/**
 * 跨端 API 根地址：
 * - H5 开发态默认走 Vite 代理 /api -> http://127.0.0.1:8080
 * - 微信小程序(mp-weixin) 默认读取自定义配置或 http://127.0.0.1:8080（生产请配置 HTTPS 备案域名）
 */
export function getApiBaseUrl(): string {
  const custom = String(uni.getStorageSync(API_BASE_KEY) || '').trim();
  if (custom) return custom.replace(/\/+$/, '');
  // #ifdef H5
  return '/api';
  // #endif
  // #ifndef H5
  return 'http://127.0.0.1:8080';
  // #endif
}

export function setApiBaseUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  if (clean) uni.setStorageSync(API_BASE_KEY, clean);
  else uni.removeStorageSync(API_BASE_KEY);
}

export function clearAuthStorage() {
  uni.removeStorageSync(TOKEN_KEY);
  uni.removeStorageSync(USER_KEY);
  uni.removeStorageSync(STATION_KEY);
}
