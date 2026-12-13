import { request } from '@/utils/request';

// 经营总览与毛利报表
export const getReportOverview = (params?: Record<string, any>) =>
  request<any>({ url: '/erp/report/overview', method: 'GET', params });

export const getReportProfit = (params?: Record<string, any>) =>
  request<any>({ url: '/erp/report/profit-finance', method: 'GET', params });

// 审批待办与快捷通过/驳回
export const listAuditTodos = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/audit/todo/list', method: 'GET', params });

export const approveAudit = (data: { moduleCode: string; bizId: string | number; auditLogId?: string | number; comment?: string }) =>
  request({ url: '/erp/audit/approve', method: 'POST', data });

export const rejectAudit = (data: { moduleCode: string; bizId: string | number; auditLogId?: string | number; comment?: string }) =>
  request({ url: '/erp/audit/reject', method: 'POST', data });

// 料仓实时库存（低库存预警监控）
export const listWarehouses = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/warehouse/list', method: 'GET', params });
