import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Gift, Sparkles, Ticket, CheckCircle2, Clock } from 'lucide-react';
import type { AppState, GachaPrize, RewardCategory, RewardItem } from '../types';
import { canRedeemReward, formatWeekKey } from '../utils/scheduleEngine';

const GACHA_COST = 35;
const GACHA_WEEKLY_LIMIT = 3;

const CATEGORY_TABS: { key: RewardCategory; label: string; badge: string }[] = [
  { key: 'free_love', label: '甜蜜心动特权', badge: '随时兑' },
  { key: 'snack_treat', label: '馋嘴投喂小食', badge: '每周限兑' },
  { key: 'monthly_boss', label: '月度星光大赏', badge: '每月限定' },
];

interface RewardShopPageProps {
  state: AppState;
  onRedeem: (reward: RewardItem) => boolean;
  onPullGacha: (cost: number) => { ok: boolean; prize?: GachaPrize; reason?: string };
}

export function RewardShopPage({ state, onRedeem, onPullGacha }: RewardShopPageProps) {
  const [section, setSection] = useState<'shop' | 'bag'>('shop');
  const [category, setCategory] = useState<RewardCategory>('free_love');
  const [spinning, setSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<GachaPrize | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const gachaLockRef = useRef(false);
  const gachaTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (gachaTimerRef.current !== null) {
        window.clearTimeout(gachaTimerRef.current);
      }
      gachaLockRef.current = false;
    };
  }, []);

  const currentWeekKey = formatWeekKey();
  const pullsUsed = state.gachaWeekKey === currentWeekKey ? state.gachaPullsThisWeek : 0;
  const pullsLeft = Math.max(0, GACHA_WEEKLY_LIMIT - pullsUsed);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleGacha = () => {
    if (spinning || gachaLockRef.current) return;
    if (pullsLeft <= 0) {
      showToast('本周 3 次扭蛋已抽完，下周一刷新好运哟～');
      return;
    }
    if (state.coins < GACHA_COST) {
      showToast(`还需要 ${GACHA_COST - state.coins} 颗草莓币才能扭一次！`);
      return;
    }

    gachaLockRef.current = true;
    setSpinning(true);
    gachaTimerRef.current = window.setTimeout(() => {
      gachaTimerRef.current = null;
      const res = onPullGacha(GACHA_COST);
      setSpinning(false);
      gachaLockRef.current = false;
      if (!res.ok || !res.prize) {
        showToast(res.reason || '草莓币不足或本周扭蛋次数已用完哟～');
        return;
      }

      setWonPrize(res.prize);
      void confetti({
        particleCount: res.prize.rarity === 'legend' ? 110 : 65,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#FF5C93', '#FFE17D', '#C8A6FF', '#FFFFFF'],
      });
    }, 950);
  };

  const handleRedeemClick = (reward: RewardItem) => {
    const check = canRedeemReward(state, reward);
    if (!check.allowed) {
      showToast(check.reason || '暂不可兑换');
      return;
    }
    const ok = onRedeem(reward);
    if (!ok) {
      showToast('暂时无法兑换，请稍后再试哟～');
      return;
    }
    void confetti({
      particleCount: 65,
      spread: 65,
      origin: { y: 0.6 },
      colors: ['#FF5C93', '#FF9EBB', '#FFE17D'],
    });
    showToast(`兑换成功！已放进「我的卡包」，通知专属陪伴官兑现啦🍓`);
  };

  const filteredRewards = state.rewards.filter((r) => r.enabled && r.category === category);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed left-1/2 top-16 z-50 w-[90%] max-w-sm -translate-x-1/2 rounded-full border-2 border-[#FF8FB5] bg-white px-4 py-2.5 text-center text-xs font-black text-[#D93E74] shadow-lg">
          {toast}
        </div>
      )}

      {/* 顶部钱包余额 + 商城/卡包切换 */}
      <section className="card-kawaii flex items-center justify-between gap-2 p-4">
        <div className="min-w-0">
          <div className="whitespace-nowrap text-[11px] font-extrabold text-[#9A7281]">
            {state.settings.girlName}的小金库
          </div>
          <div className="font-cute mt-0.5 whitespace-nowrap text-2xl text-[#FF5C93]">🍓 {state.coins} 币</div>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            onClick={() => setSection('shop')}
            className={`whitespace-nowrap rounded-full px-3 py-2 text-xs font-black transition ${
              section === 'shop' ? 'bg-[#FF5C93] text-white shadow' : 'bg-[#FFF0F6] text-[#8C6573]'
            }`}
          >
            🎁 商城
          </button>
          <button
            type="button"
            onClick={() => setSection('bag')}
            className={`relative whitespace-nowrap rounded-full px-3 py-2 text-xs font-black transition ${
              section === 'bag' ? 'bg-[#FF5C93] text-white shadow' : 'bg-[#FFF0F6] text-[#8C6573]'
            }`}
          >
            🎟️ 卡包 ({state.redemptions.length})
          </button>
        </div>
      </section>

      {section === 'shop' ? (
        <>
          {/* 粉色萌系扭蛋盲盒机（浪漫神秘盲盒文案） */}
          <section className="card-kawaii relative overflow-hidden bg-gradient-to-br from-[#FFF0F6] via-white to-[#FFF7E2] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1">
                <div className="inline-flex items-center gap-1 rounded-full bg-[#FFE17D] px-2.5 py-0.5 text-[10px] font-black text-[#6B4423]">
                  <Sparkles className="h-3 w-3" /> 每周限扭 {GACHA_WEEKLY_LIMIT} 次 · 剩余 {pullsLeft} 次
                </div>
                <h2 className="font-cute mt-1.5 text-lg text-[#FF5C93]">🎀 粉色草莓扭蛋盲盒机</h2>
                <p className="mt-0.5 text-[11px] font-bold leading-relaxed text-[#8C6573]">
                  35 币扭一颗盲盒！藏着走心情话小作文、幸运草莓币、馋嘴小零食，还有甜甜的星光奶茶大惊喜哟✨
                </p>
                <button
                  type="button"
                  disabled={spinning}
                  onClick={handleGacha}
                  className="btn-kawaii mt-3 px-5 py-2.5 text-xs"
                >
                  <Gift className="h-4 w-4" />
                  {spinning ? '扭蛋咕噜咕噜滚动中…' : `扭一颗盲盒（${GACHA_COST} 🍓）`}
                </button>
              </div>

              {/* 可爱扭蛋机可视化图形 */}
              <motion.div
                animate={spinning ? { rotate: [-6, 6, -6, 6, 0], scale: [1, 1.06, 1] } : {}}
                transition={{ duration: 0.45, repeat: spinning ? Infinity : 0 }}
                className="flex h-28 w-24 shrink-0 flex-col items-center justify-between rounded-3xl border-2 border-[#FF9EBB] bg-white p-2 shadow-[0_5px_0_#FFD2E3]"
              >
                <div className="grid h-16 w-full grid-cols-3 place-items-center rounded-2xl bg-[#FFF0F6] p-1 text-base">
                  <span>🍓</span>
                  <span>🌸</span>
                  <span>👑</span>
                  <span>🍪</span>
                  <span>💌</span>
                  <span>🧋</span>
                </div>
                <div className="flex h-6 w-full items-center justify-center rounded-xl bg-[#FF6B9D] text-[10px] font-black text-white">
                  {spinning ? 'OPEN!' : 'PUSH'}
                </div>
              </motion.div>
            </div>
          </section>

          {/* 三大梦幻商城分类 */}
          <div className="grid grid-cols-3 gap-2">
            {CATEGORY_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setCategory(t.key)}
                className={`rounded-2xl border-2 px-2 py-2 text-center transition ${
                  category === t.key
                    ? 'border-[#FF5C93] bg-[#FFF0F6] shadow-[0_3px_0_#FF9EBF]'
                    : 'border-[#FFE4EE] bg-white'
                }`}
              >
                <div className="text-[11px] font-black text-[#5A3643]">{t.label}</div>
                <div className="mt-0.5 text-[10px] font-bold text-[#D93E74]">{t.badge}</div>
              </button>
            ))}
          </div>

          {/* 奖品卡片列表 */}
          <div className="space-y-2.5">
            {filteredRewards.map((item) => {
              const check = canRedeemReward(state, item);
              return (
                <div key={item.id} className="card-kawaii-soft flex items-center gap-3 p-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FFE0EC] bg-white text-2xl shadow-sm">
                    {item.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-black text-[#5A3643]">{item.title}</span>
                      {item.limitPeriod !== 'none' && (
                        <span className="rounded-full bg-[#FFF4D6] px-2 py-0.5 text-[10px] font-black text-[#9A580B]">
                          {item.limitPeriod === 'weekly' ? '周限' : '月限'} {check.usedCount}/{item.limitCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold leading-relaxed text-[#8C6573]">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRedeemClick(item)}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-black transition ${
                      check.allowed
                        ? 'btn-kawaii'
                        : 'border-2 border-[#EBD6DE] bg-[#F8EFF3] text-[#B395A1]'
                    }`}
                  >
                    🍓 {item.costCoins}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* 我的粉嫩电子卡包 */
        <div className="space-y-3">
          {state.redemptions.length === 0 ? (
            <div className="card-kawaii-soft p-8 text-center">
              <Ticket className="mx-auto h-9 w-9 text-[#FF9EBB]" />
              <p className="mt-2 text-xs font-bold text-[#9A7281]">
                卡包还是空空的～快去跑个番茄钟赚草莓币，换一张专属心动特权券或馋嘴投喂券吧！
              </p>
            </div>
          ) : (
            state.redemptions.map((r) => (
              <div
                key={r.id}
                className="card-kawaii-soft relative overflow-hidden border-l-8 border-l-[#FF6B9D] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{r.rewardEmoji}</span>
                    <div>
                      <div className="text-sm font-black text-[#5A3643]">{r.rewardTitle}</div>
                      <div className="text-[10px] font-bold text-[#9A7281]">
                        {r.source === 'gacha' ? '🎀 粉色扭蛋抽中' : `🍓 消耗 ${r.costCoins} 草莓币`} ·{' '}
                        {new Date(r.redeemedAt).toLocaleDateString('zh-CN')}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black ${
                      r.status === 'fulfilled'
                        ? 'bg-[#DFFBF0] text-[#177858]'
                        : 'bg-[#FFF4D6] text-[#9A580B]'
                    }`}
                  >
                    {r.status === 'fulfilled' ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> 已兑现
                      </>
                    ) : (
                      <>
                        <Clock className="h-3 w-3" /> 待陪伴官兑现
                      </>
                    )}
                  </span>
                </div>
                {r.boyNote && (
                  <div className="mt-2 rounded-xl bg-[#FFF5F9] px-3 py-1.5 text-[11px] font-bold text-[#7A4A5B]">
                    💌 陪伴官备注：{r.boyNote}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 扭蛋开奖弹窗 */}
      <AnimatePresence>
        {wonPrize && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#5A3643]/45 p-4 backdrop-blur-sm"
            onClick={() => setWonPrize(null)}
          >
            <motion.div
              initial={{ scale: 0.75, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0.85, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="card-kawaii w-full max-w-xs p-6 text-center"
            >
              <span
                className={`inline-block rounded-full px-3 py-1 text-[11px] font-black ${
                  wonPrize.rarity === 'legend'
                    ? 'bg-[#FFE17D] text-[#7A4B00]'
                    : wonPrize.rarity === 'rare'
                      ? 'bg-[#E9D8FF] text-[#6B3EA6]'
                      : 'bg-[#FFE4EE] text-[#D93E74]'
                }`}
              >
                {wonPrize.rarity === 'legend'
                  ? '👑 星光大惊喜降临！'
                  : wonPrize.rarity === 'rare'
                    ? '✨ 甜甜加餐惊喜！'
                    : '🌸 心动小确幸！'}
              </span>
              <div className="my-4 text-6xl">{wonPrize.emoji}</div>
              <h3 className="font-cute text-xl text-[#FF5C93]">{wonPrize.title}</h3>
              <p className="mt-2 text-xs font-bold leading-relaxed text-[#7A5260]">
                {wonPrize.description}
              </p>
              <button
                type="button"
                onClick={() => setWonPrize(null)}
                className="btn-kawaii mt-5 w-full py-2.5 text-sm"
              >
                {wonPrize.effect === 'voucher' ? '耶！收进我的卡包啦！' : '耶！收进我的小金库啦！'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
