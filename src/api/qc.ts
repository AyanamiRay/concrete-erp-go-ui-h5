import { request } from '@/utils/request';

// 生产配比列表与签发
export const listProductionRecipes = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/production-recipe/list', method: 'GET', params });

export const issueProductionRecipe = (prodRecipeId: string | number) =>
  request({ url: '/erp/production-recipe/issue', method: 'POST', data: { prodRecipeId } });

// 混凝土试块留置与 7d/28d 评定
export const listSpecimens = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/quality/specimen/list', method: 'GET', params });

export const evalSpecimen = (
  specimenId: string | number,
  data: { strength7dMpa?: number; strength28dMpa?: number; remark?: string }
) => request({ url: `/erp/quality/specimen/${specimenId}/eval`, method: 'PUT', data });

// 出厂质量合格证
export const listQualityCerts = (params?: Record<string, any>) =>
  request<{ rows: any[]; total: number }>({ url: '/erp/quality/cert/list', method: 'GET', params });
