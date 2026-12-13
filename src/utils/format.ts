export const POUR_METHOD_MAP: Record<string, string> = {
  '1': '泵送',
  '2': '自卸',
  '3': '塔吊',
  '4': '水下灌注'
};

export function pourMethodLabel(val?: string | null, customLabel?: string | null): string {
  if (customLabel && customLabel.trim()) return customLabel.trim();
  if (!val) return '';
  return POUR_METHOD_MAP[val] || val;
}

export const ORDER_STATUS_META: Record<string, { label: string; cls: string }> = {
  '0': { label: '待生产', cls: 'tag-info' },
  '1': { label: '生产中', cls: 'tag-warning' },
  '2': { label: '运输中', cls: 'tag-primary' },
  '3': { label: '工地内', cls: 'tag-primary' },
  '4': { label: '已回站', cls: 'tag-success' },
  '5': { label: '已签收', cls: 'tag-success' },
  '8': { label: '已合并', cls: 'tag-info' },
  '9': { label: '已作废', cls: 'tag-danger' }
};

export function orderStatusLabel(status?: string | null): string {
  return ORDER_STATUS_META[String(status ?? '')]?.label || '未知';
}

export function orderStatusClass(status?: string | null): string {
  return ORDER_STATUS_META[String(status ?? '')]?.cls || 'tag-info';
}

export const QUEUE_STATUS_META: Record<string, { label: string; cls: string }> = {
  '1': { label: '排队', cls: 'tag-success' },
  '2': { label: '生产', cls: 'tag-primary' },
  '3': { label: '在途', cls: 'tag-primary' },
  '4': { label: '工地', cls: 'tag-warning' },
  '5': { label: '回程', cls: 'tag-info' },
  '6': { label: '暂离', cls: 'tag-danger' }
};

export function queueStatusLabel(status?: string | null): string {
  return QUEUE_STATUS_META[String(status ?? '')]?.label || '离线';
}

export function queueStatusClass(status?: string | null): string {
  return QUEUE_STATUS_META[String(status ?? '')]?.cls || 'tag-info';
}

export function shortLineName(lineName?: string | null, lineId?: any): string {
  if (lineName) {
    const hashMatch = String(lineName).match(/(\d+)#/);
    if (hashMatch) return `${hashMatch[1]}#`;
    const lineMatch = String(lineName).match(/(\d+)(?:号线|线)/);
    if (lineMatch) return `${lineMatch[1]}#`;
    const nums = String(lineName).match(/\d+/g);
    if (nums && nums.length) return `${nums[nums.length - 1]}#`;
    return String(lineName).slice(0, 4);
  }
  return lineId ? `${lineId}#` : '-';
}

export function fmtTimeHM(dt?: string | null): string {
  if (!dt) return '-';
  const s = String(dt);
  if (s.length >= 16) return s.slice(11, 16);
  return s;
}

export function fmtDateMDHM(dt?: string | null): string {
  if (!dt) return '-';
  const s = String(dt);
  if (s.length >= 16) return s.slice(5, 16).replace('T', ' ');
  return s;
}

export function todayDateRange(): { beginTime: string; endTime: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const day = `${y}-${m}-${d}`;
  return { beginTime: `${day} 00:00:00`, endTime: `${day} 23:59:59` };
}
