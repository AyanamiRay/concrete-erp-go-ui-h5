import { clearAuthStorage, getApiBaseUrl, getStoredStationId, getToken } from './auth';

export interface RequestOptions {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params?: Record<string, any>;
  data?: any;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  silent?: boolean;
}

export interface ApiResult<T = any> {
  code: number;
  msg?: string;
  data: T;
}

function buildQueryString(params?: Record<string, any>): string {
  if (!params) return '';
  const parts: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    if (typeof v === 'object' && !Array.isArray(v)) {
      for (const [subK, subV] of Object.entries(v)) {
        if (subV === undefined || subV === null || subV === '') continue;
        parts.push(`${encodeURIComponent(`${k}[${subK}]`)}=${encodeURIComponent(String(subV))}`);
      }
    } else {
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
  }
  return parts.length ? `?${parts.join('&')}` : '';
}

let redirectingLogin = false;

export function request<T = any>(opts: RequestOptions): Promise<ApiResult<T>> {
  const base = getApiBaseUrl();
  const qs = buildQueryString(opts.params);
  const fullUrl = `${base}${opts.url}${qs}`;

  const header: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers || {})
  };
  if (!opts.skipAuth) {
    const token = getToken();
    if (token) {
      header.Authorization = `Bearer ${token}`;
    }
    const sid = getStoredStationId();
    if (sid) {
      header['X-Station-Id'] = sid;
    }
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: fullUrl,
      method: opts.method || 'GET',
      data: opts.data,
      header,
      timeout: 20000,
      success: (res) => {
        const body = (res.data || {}) as ApiResult<T>;
        const code = typeof body.code === 'number' ? body.code : res.statusCode;

        if (res.statusCode === 401 || code === 401) {
          clearAuthStorage();
          if (!redirectingLogin) {
            redirectingLogin = true;
            uni.showToast({ title: '登录已过期，请重新登录', icon: 'none' });
            setTimeout(() => {
              redirectingLogin = false;
              uni.reLaunch({ url: '/pages/login/index' });
            }, 600);
          }
          reject(new Error(body.msg || '未登录或会话过期'));
          return;
        }

        if (res.statusCode >= 200 && res.statusCode < 300 && (code === 200 || code === 0)) {
          resolve(body);
          return;
        }

        const errMsg = body.msg || `请求失败 (${res.statusCode})`;
        if (!opts.silent) {
          uni.showToast({ title: errMsg.slice(0, 32), icon: 'none', duration: 2400 });
        }
        reject(new Error(errMsg));
      },
      fail: (err) => {
        const msg = err?.errMsg || '网络连接失败，请检查后端服务地址';
        if (!opts.silent) {
          uni.showToast({ title: '网络连接失败', icon: 'none', duration: 2200 });
        }
        reject(new Error(msg));
      }
    });
  });
}
