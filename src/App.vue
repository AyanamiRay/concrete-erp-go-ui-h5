<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { getToken } from '@/utils/auth';

onLaunch(() => {
  // 小程序/H5 首次启动检查登录态
  if (!getToken()) {
    setTimeout(() => {
      uni.reLaunch({ url: '/pages/login/index' });
    }, 50);
  }
});

onShow(() => {
  // 预留前台唤醒刷新钩子
});
</script>

<style lang="scss">
@import './styles/theme.scss';
</style>
