import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getMyStationScope } from '@/api/dispatch';
import { getStoredStationId, setStoredStationId } from '@/utils/auth';

export interface StationOption {
  stationId: string | number;
  stationCode?: string;
  stationName: string;
}

export const useStationStore = defineStore('station', () => {
  const currentStationId = ref<string>(getStoredStationId());
  const groupAccess = ref<boolean>(false);
  const stations = ref<StationOption[]>([]);
  const loaded = ref<boolean>(false);
  const switchVersion = ref<number>(0);

  const isGroupScope = computed(() => groupAccess.value && currentStationId.value === '0');

  const currentStationName = computed(() => {
    if (isGroupScope.value) return '集团总览';
    const hit = stations.value.find((s) => String(s.stationId) === currentStationId.value);
    if (hit) return hit.stationName;
    if (stations.value.length > 0) return stations.value[0].stationName;
    return currentStationId.value ? `站点 #${currentStationId.value}` : '未选站点';
  });

  const canSwitch = computed(() => stations.value.length + (groupAccess.value ? 1 : 0) > 1);

  function setStation(sid: string | number, bump = false) {
    const val = String(sid ?? '');
    currentStationId.value = val;
    setStoredStationId(val);
    if (bump) switchVersion.value += 1;
  }

  async function loadScope() {
    try {
      const res: any = await getMyStationScope();
      const scope = res?.data || {};
      groupAccess.value = Boolean(scope.groupAccess);
      stations.value = Array.isArray(scope.stations) ? scope.stations : [];

      const validIds = new Set(stations.value.map((s) => String(s.stationId)));
      if (groupAccess.value) validIds.add('0');

      const saved = getStoredStationId();
      if (saved && validIds.has(saved)) {
        setStation(saved, false);
      } else if (scope.defaultStationId != null && validIds.has(String(scope.defaultStationId))) {
        setStation(scope.defaultStationId, false);
      } else if (stations.value.length > 0) {
        // 移动端默认优先落具体站点，便于直接派车；需要跨站总览可一键切换集团视角
        setStation(stations.value[0].stationId, false);
      } else if (groupAccess.value) {
        setStation('0', false);
      }
      loaded.value = true;
    } catch {
      loaded.value = true;
    }
  }

  function switchStation(sid: string | number) {
    const next = String(sid);
    if (next === currentStationId.value) return;
    setStation(next, true);
  }

  function reset() {
    currentStationId.value = '';
    groupAccess.value = false;
    stations.value = [];
    loaded.value = false;
    setStoredStationId('');
  }

  return {
    currentStationId,
    groupAccess,
    stations,
    loaded,
    switchVersion,
    isGroupScope,
    currentStationName,
    canSwitch,
    loadScope,
    switchStation,
    reset
  };
});
