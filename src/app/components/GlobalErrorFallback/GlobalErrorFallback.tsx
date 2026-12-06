// 全局兜底页：子树渲染失败时提供刷新入口。
import styles from './GlobalErrorFallback.module.less';

interface GlobalErrorFallbackProps {
  /** 点击「刷新页面」时的回调。 */
  onReload: () => void;
}

function GlobalErrorFallback({ onReload }: GlobalErrorFallbackProps) {
  return (
    <div className={styles.globalErrorFallback} role="alert">
      <div className={styles.globalErrorCard}>
        <h1 className={styles.globalErrorTitle}>页面暂时出了点问题</h1>
        <p className={styles.globalErrorDescription}>
          当前页面渲染失败，请刷新页面后重试；如果问题持续出现，请重新登录后再试。
        </p>
        <button
          className={styles.globalErrorAction}
          type="button"
          onClick={onReload}
        >
          刷新页面
        </button>
      </div>
    </div>
  );
}

export default GlobalErrorFallback;
