import { request } from '@/utils/request';

// 站点授权范围
export const getMyStationScope = () => request({ url: '/erp/user-station/my-scope', method: 'GET' });

// 产线与车辆选项
export const optionProductionLine = (params?: Record<string, any>) =>
  request<any[]>({ url: '/erp/production-line/options', method: 'GET', params });
export const optionVehicle = (params?: Record<string, any>) =>
  request<any[]>({ url: '/erp/vehicle/options', method: 'GET', params });

// 生产任务
export const listTask = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/task/list', method: 'GET', params });
export const completeTask = (taskId: string | number) =>
  request({ url: `/erp/task/${taskId}/complete`, method: 'PUT' });
export const reopenTask = (taskId: string | number) =>
  request({ url: `/erp/task/${taskId}/reopen`, method: 'PUT' });

// 任务产线配比明细
export const listTaskRecipeLines = (taskId: string | number) =>
  request<any[]>({ url: `/erp/production-recipe/task/${taskId}/lines`, method: 'GET' });

// 搅拌车排队池
export const listVehicleQueueBoard = (params?: Record<string, any>) =>
  request<any[]>({ url: '/erp/vehicle-queue/board', method: 'GET', params });
export const requeueVehicle = (vehicleId: string | number) =>
  request({ url: `/erp/vehicle-queue/${vehicleId}/requeue`, method: 'PUT' });
export const pauseVehicleQueue = (vehicleId: string | number, pauseReason?: string) =>
  request({ url: `/erp/vehicle-queue/${vehicleId}/pause`, method: 'PUT', params: pauseReason ? { pauseReason } : undefined });

// 运输发车单
export const listTaskOrder = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/task-order/list', method: 'GET', params });
export const dispatchTaskOrder = (data: Record<string, any>) =>
  request({ url: '/erp/task-order/dispatch', method: 'POST', data });
export const batchDispatchTaskOrder = (data: Record<string, any>[]) =>
  request({ url: '/erp/task-order/batch-dispatch', method: 'POST', data });
export const advanceTaskOrderNode = (taskOrderId: string | number, targetOrderStatus: string) =>
  request({ url: `/erp/task-order/${taskOrderId}/node/${targetOrderStatus}`, method: 'PUT' });
