import { request } from '@/utils/request';

// 项目与工地选项（工地端一键点选报料，免手打长文本）
export const optionProjects = (params?: Record<string, any>) =>
  request<any[]>({ url: '/erp/project/options', method: 'GET', params });

export const optionConstructions = (params?: Record<string, any>) =>
  request<any[]>({ url: '/erp/construction/options', method: 'GET', params });

// 工地端：报料下单 / 在途追踪 / 电子手写签收
export const listMobileSiteOrders = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/mobile/site-orders', method: 'GET', params });

export const createMobileSiteOrder = (data: Record<string, any>) =>
  request<{ mobileOrderId: string; requestNo: string }>({ url: '/erp/mobile/site-orders', method: 'POST', data });

export const listInTransitOrders = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/mobile/in-transit', method: 'GET', params });

export const mobileSignOrder = (
  orderId: string | number,
  data: { signVolume: number; signPerson: string; signatureDataUrl?: string }
) => request({ url: `/erp/mobile/sign/${orderId}`, method: 'POST', data });

// 司机端：近7日趟次、运输方量、预计运费与电子小票
export const getMobileDriverSummary = (params?: Record<string, any>) =>
  request<{ totalTrips: number; totalVolume: number; totalFreight: number; rows: any[] }>({
    url: '/erp/mobile/driver-summary',
    method: 'GET',
    params
  });
