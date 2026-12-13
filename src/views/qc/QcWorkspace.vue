<template>
  <view class="sub-page">
    <TopNav :title="pageTitle" :refreshing="loading" @refresh="loadData" />

    <view class="scroll-content">
      <!-- ==================== TAB 1: 配比签发 ==================== -->
      <view v-if="activeTab === 'qc_recipe'">
        <view class="seg-bar">
          <view class="seg-pill" :class="recipeFilter === 'pending' ? 'seg-pill-active' : ''" @tap="recipeFilter = 'pending'">
            待签发 {{ pendingRecipes.length }}
          </view>
          <view class="seg-pill" :class="recipeFilter === 'all' ? 'seg-pill-active' : ''" @tap="recipeFilter = 'all'">
            当前生效 {{ recipes.length }}
          </view>
        </view>

        <view v-for="r in visibleRecipes" :key="String(r.prodRecipeId)" class="m-card">
          <view class="row-between">
            <view class="row-center tabular">
              <text class="pill pill-brand">{{ r.concreteMark || r.strengthGrade }}</text>
              <text class="qc-main">{{ r.prodRecipeNo || `配比#${r.prodRecipeId}` }}</text>
              <text class="pill pill-gray">V{{ r.versionNo || 1 }}</text>
            </view>
            <text class="pill" :class="r.runStatus === '0' ? 'pill-green' : r.runStatus === '2' ? 'pill-amber' : 'pill-red'">
              {{ r.runStatus === '0' ? '已签发' : r.runStatus === '2' ? '待签发' : '已暂停' }}
            </text>
          </view>

          <view class="qc-sub truncate">{{ r.recipeName || '-' }}</view>

          <view class="row-between qc-foot tabular">
            <text class="qc-meta">
              容重 {{ r.designUnitWeight || '-' }}kg · 水胶比 {{ r.waterBinderRatio || '-' }} · 砂率 {{ r.sandRatioPct != null ? `${r.sandRatioPct}%` : '-' }}
            </text>
            <view
              v-if="r.runStatus === '2' && !stationStore.isGroupScope"
              class="action-btn action-btn-primary"
              style="height: 32px; font-size: 12px;"
              @tap="handleIssue(r)"
            >
              一键签发
            </view>
          </view>
        </view>

        <view v-if="!loading && !visibleRecipes.length" class="empty-state">
          <AppIcon name="flask" :size="36" color="#cbd5e1" />
          <text class="empty-title">{{ recipeFilter === 'pending' ? '暂无待签发配比' : '暂无生效生产配比' }}</text>
        </view>
      </view>

      <!-- ==================== TAB 2: 试块 7d/28d 评定 ==================== -->
      <view v-else-if="activeTab === 'qc_specimen'">
        <view class="seg-bar">
          <view class="seg-pill" :class="specFilter === 'CURING' ? 'seg-pill-active' : ''" @tap="specFilter = 'CURING'">
            养护中 {{ curingCount }}
          </view>
          <view class="seg-pill" :class="specFilter === '' ? 'seg-pill-active' : ''" @tap="specFilter = ''">
            全部 {{ specimens.length }}
          </view>
          <view class="seg-pill" :class="specFilter === 'PASS' ? 'seg-pill-active' : ''" @tap="specFilter = 'PASS'">
            合格
          </view>
          <view class="seg-pill" :class="specFilter === 'FAIL' ? 'seg-pill-active' : ''" @tap="specFilter = 'FAIL'">
            不合格
          </view>
        </view>

        <view v-for="s in visibleSpecimens" :key="String(s.specimenId)" class="m-card">
          <view class="row-between">
            <view class="row-center tabular">
              <text class="pill pill-brand">{{ s.printStrength || s.strengthGrade }}</text>
              <text class="qc-main">{{ s.specimenNo }}</text>
            </view>
            <text
              class="pill"
              :class="s.evalStatus === 'PASS' ? 'pill-green' : s.evalStatus === 'FAIL' ? 'pill-red' : 'pill-amber'"
            >
              {{ s.evalStatus === 'PASS' ? '合格' : s.evalStatus === 'FAIL' ? '不合格' : '养护中' }}
            </text>
          </view>

          <view class="qc-sub truncate">{{ s.projectName || '-' }} · {{ s.pourPart || '-' }}</view>

          <view class="row-between qc-foot tabular">
            <view class="row-center">
              <text v-if="s.ageAlert" class="pill" :class="String(s.ageAlert).includes('急需') ? 'pill-red' : 'pill-amber'">
                {{ s.ageAlert }}
              </text>
              <text class="qc-meta">7d: {{ s.strength7dMpa || '-' }} · 28d: {{ s.strength28dMpa || '-' }} MPa</text>
            </view>
            <view
              class="action-btn action-btn-primary"
              style="height: 32px; font-size: 12px;"
              @tap="openEval(s)"
            >
              录抗压
            </view>
          </view>
        </view>

        <view v-if="!loading && !visibleSpecimens.length" class="empty-state">
          <AppIcon name="cube" :size="36" color="#cbd5e1" />
          <text class="empty-title">暂无试块留置记录</text>
        </view>
      </view>

      <!-- ==================== TAB 3: 出厂质量合格证 ==================== -->
      <view v-else>
        <view v-for="c in certs" :key="String(c.certId)" class="m-card">
          <view class="row-between">
            <view class="row-center tabular">
              <text class="pill pill-brand">{{ c.printStrength || c.strengthGrade }}</text>
              <text class="qc-main">{{ c.certNo }}</text>
            </view>
            <text class="qc-meta tabular">{{ c.issueDate || '-' }}</text>
          </view>
          <view class="qc-sub truncate">{{ c.projectName || '-' }} · {{ c.pourPart || '-' }}</view>
          <view class="row-between qc-foot tabular">
            <text class="qc-meta">供货 {{ c.totalVolume || 0 }}m³ · {{ c.specimenGroups || 0 }}组 · 均强 {{ c.avgStrengthMpa || '-' }}MPa · Sf {{ c.stdDevSf || '-' }}</text>
            <text class="qc-issuer">{{ c.issuerName || '-' }}</text>
          </view>
        </view>

        <view v-if="!loading && !certs.length" class="empty-state">
          <AppIcon name="shield" :size="36" color="#cbd5e1" />
          <text class="empty-title">暂无质量合格证记录</text>
        </view>
      </view>
    </view>

    <!-- 录入试块 7d/28d 抗压强度抽屉 -->
    <BottomSheet v-model:visible="evalOpen" title="录入试块抗压强度">
      <template #title-extra>
        <text v-if="evalTarget" class="pill pill-brand">{{ evalTarget.printStrength || evalTarget.strengthGrade }}</text>
      </template>

      <view v-if="evalTarget" class="eval-brief tabular">
        {{ evalTarget.specimenNo }} · {{ evalTarget.projectName }} · {{ evalTarget.pourPart }}
      </view>

      <view class="m-field">
        <text class="m-label">7 天抗压强度 (MPa)</text>
        <input v-model="evalForm.strength7dMpa" type="digit" class="m-input tabular" placeholder="如：28.5" />
      </view>
      <view class="m-field">
        <text class="m-label">28 天抗压强度 (MPa)（自动按 GB/T50107 评定）</text>
        <input v-model="evalForm.strength28dMpa" type="digit" class="m-input tabular" placeholder="如：38.2" />
      </view>
      <view class="m-field" style="margin-bottom: 0;">
        <text class="m-label">评定备注</text>
        <input v-model="evalForm.remark" class="m-input" placeholder="选填" />
      </view>

      <template #footer>
        <view class="cta-full" :class="{ 'cta-full-disabled': saving }" @tap="submitEval">
          {{ saving ? '评定保存中...' : '保存并自动评定' }}
        </view>
      </template>
    </BottomSheet>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import TopNav from '@/components/ui/TopNav.vue';
import AppIcon from '@/components/ui/AppIcon.vue';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import { evalSpecimen, issueProductionRecipe, listProductionRecipes, listQualityCerts, listSpecimens } from '@/api/qc';
import { useStationStore } from '@/stores/station';

const props = defineProps<{ activeTab: string }>();
const emit = defineEmits<{ (e: 'badge', payload: { key: string; count: number }): void }>();

const stationStore = useStationStore();

const loading = ref(false);
const saving = ref(false);
const recipeFilter = ref<'pending' | 'all'>('all');
const specFilter = ref('');
const recipes = shallowRef<any[]>([]);
const specimens = shallowRef<any[]>([]);
const certs = shallowRef<any[]>([]);
const evalOpen = ref(false);
const evalTarget = ref<any>(null);
const evalForm = reactive({ strength7dMpa: '', strength28dMpa: '', remark: '' });

const pageTitle = computed(() =>
  props.activeTab === 'qc_specimen' ? '试块评定' : props.activeTab === 'qc_cert' ? '质量合格证' : '配比签发'
);

const pendingRecipes = computed(() => recipes.value.filter((r) => r.runStatus === '2'));
const visibleRecipes = computed(() => (recipeFilter.value === 'pending' ? pendingRecipes.value : recipes.value));
const curingCount = computed(() => specimens.value.filter((s) => s.evalStatus === 'CURING').length);
const visibleSpecimens = computed(() =>
  specFilter.value ? specimens.value.filter((s) => s.evalStatus === specFilter.value) : specimens.value
);

async function loadData() {
  loading.value = true;
  try {
    const [rRes, sRes, cRes] = await Promise.all([
      listProductionRecipes({ pageNum: 1, pageSize: 50, isCurrentActive: '1' }),
      listSpecimens(),
      listQualityCerts()
    ]);
    recipes.value = rRes.data?.rows || [];
    specimens.value = sRes.data?.rows || [];
    certs.value = cRes.data?.rows || [];
    emit('badge', { key: 'qc_recipe', count: pendingRecipes.value.length });
    emit('badge', { key: 'qc_specimen', count: curingCount.value });
  } finally {
    loading.value = false;
  }
}

async function handleIssue(r: any) {
  await issueProductionRecipe(r.prodRecipeId);
  uni.showToast({ title: '配比已签发生效', icon: 'success' });
  loadData();
}

function openEval(s: any) {
  evalTarget.value = s;
  evalForm.strength7dMpa = s.strength7dMpa ? String(s.strength7dMpa) : '';
  evalForm.strength28dMpa = s.strength28dMpa ? String(s.strength28dMpa) : '';
  evalForm.remark = s.remark || '';
  evalOpen.value = true;
}

async function submitEval() {
  if (!evalTarget.value || saving.value) return;
  saving.value = true;
  try {
    await evalSpecimen(evalTarget.value.specimenId, {
      strength7dMpa: evalForm.strength7dMpa ? Number(evalForm.strength7dMpa) : undefined,
      strength28dMpa: evalForm.strength28dMpa ? Number(evalForm.strength28dMpa) : undefined,
      remark: evalForm.remark || undefined
    });
    uni.showToast({ title: '抗压评定已保存', icon: 'success' });
    evalOpen.value = false;
    loadData();
  } finally {
    saving.value = false;
  }
}

watch(() => stationStore.switchVersion, loadData);
onMounted(loadData);
</script>

<style scoped lang="scss">
.sub-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.qc-main {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.qc-sub {
  margin-top: 6px;
  font-size: 13px;
  color: #475569;
}
.qc-foot {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #f1f5f9;
}
.qc-meta {
  font-size: 11px;
  color: #64748b;
}
.qc-issuer {
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}
.eval-brief {
  font-size: 12px;
  color: #64748b;
  margin-bottom: 12px;
}
</style>
