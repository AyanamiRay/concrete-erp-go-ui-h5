<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { getToken } from '@/utils/auth';

onLaunch(() => {
  // 登录态检查交由 pages/home/index 的 onShow 统一拦截，避免启动竞态触发路由 Promise 告警
});

onShow(() => {
  // 预留前台唤醒刷新钩子
});
</script>

<style lang="scss">
@import './styles/theme.scss';
</style>
