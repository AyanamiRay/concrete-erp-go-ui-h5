import { request } from '@/utils/request';

export interface LoginPayload {
  username: string;
  password: string;
  tenantId?: string;
}

export function loginApi(data: LoginPayload) {
  return request<{ access_token: string; expire_in?: number }>({
    url: '/auth/login',
    method: 'POST',
    skipAuth: true,
    data: {
      tenantId: data.tenantId || '000000',
      username: data.username,
      password: data.password,
      grantType: 'password'
    }
  });
}

export function logoutApi() {
  return request({ url: '/auth/logout', method: 'POST', silent: true });
}

export function getUserInfoApi() {
  return request<{ user: any; roles: string[]; permissions: string[] }>({
    url: '/system/user/getInfo',
    method: 'GET'
  });
}
