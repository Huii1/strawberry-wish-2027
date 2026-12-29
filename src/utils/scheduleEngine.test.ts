import { describe, expect, it } from 'vitest';
import {
  calculateMonthlyBudget,
  canRedeemReward,
  computeNextStreak,
  getGaokaoCountdown,
  getPomodoroRewards,
  getScheduleContext,
} from './scheduleEngine';
import { createInitialState } from '../data/defaultState';

describe('scheduleEngine - 王木木真实住校与周末作息', () => {
  it('周一至周四白天处于住校免断签护盾模式', () => {
    const wedAfternoon = new Date('2027-01-06T14:30:00+08:00'); // 周三
    const ctx = getScheduleContext(wedAfternoon);
    expect(ctx.mode).toBe('boarding');
    expect(ctx.shieldActive).toBe(true);
    expect(ctx.isNightCheckinWindow).toBe(false);
  });

  it('周四 22:15 下晚自习后自动高亮 30 秒晚安轻打卡窗口', () => {
    const thuNight = new Date('2027-01-07T22:15:00+08:00'); // 周四
    const ctx = getScheduleContext(thuNight);
    expect(ctx.mode).toBe('boarding');
    expect(ctx.isNightCheckinWindow).toBe(true);
  });

  it('周五 15:30 仍在放学路上(住校护盾)，16:00 到家自动切周末黄金冲刺副本', () => {
    const fri1530 = new Date('2027-01-08T15:30:00+08:00');
    const fri1600 = new Date('2027-01-08T16:00:00+08:00');
    expect(getScheduleContext(fri1530).mode).toBe('boarding');
    expect(getScheduleContext(fri1600).mode).toBe('weekend_sprint');
  });

  it('周日 14:30 处于返校前周结算，15:00 返校自动切回住校护盾', () => {
    const sun1430 = new Date('2027-01-10T14:30:00+08:00');
    const sun1500 = new Date('2027-01-10T15:00:00+08:00');
    const before = getScheduleContext(sun1430);
    const after = getScheduleContext(sun1500);
    expect(before.mode).toBe('weekend_sprint');
    expect(before.isWeekendReturnSoon).toBe(true);
    expect(after.mode).toBe('boarding');
    expect(after.shieldActive).toBe(true);
  });

  it('住校免断签护盾覆盖 5 天间隔不归零', () => {
    expect(computeNextStreak(7, '2027-01-03', '2027-01-08')).toBe(8);
    expect(computeNextStreak(7, '2027-01-01', '2027-01-08')).toBe(1);
  });

  it('2027 高考倒计时精确计算剩余天数', () => {
    const sample = new Date('2027-01-01T09:00:00+08:00');
    const cd = getGaokaoCountdown(sample);
    expect(cd.days).toBe(157);
    expect(cd.isFinished).toBe(false);
  });

  it('多挡位番茄钟草莓币奖励随专注时长递增', () => {
    expect(getPomodoroRewards(8).coins).toBeLessThan(getPomodoroRewards(25).coins);
    expect(getPomodoroRewards(25).coins).toBeLessThan(getPomodoroRewards(45).coins);
    expect(getPomodoroRewards(45).coins).toBeLessThan(getPomodoroRewards(90).coins);
  });

  it('月度 100-200 元基金预算统计与限兑拦截准确', () => {
    const now = new Date('2027-01-10T12:00:00+08:00');
    const state = createInitialState(now);
    state.coins = 500;
    const chips = state.rewards.find((r) => r.id === 'rw-chips-pack')!;
    expect(canRedeemReward(state, chips, now).allowed).toBe(true);

    // 模拟本周已兑换 1 次薯片券
    state.redemptions.push({
      id: 'rd-1',
      rewardId: chips.id,
      rewardTitle: chips.title,
      rewardEmoji: chips.emoji,
      category: chips.category,
      costCoins: chips.costCoins,
      estimatedRmb: 15,
      source: 'shop',
      redeemedAt: now.toISOString(),
      monthKey: '2027-01',
      weekKey: '2027-W01',
      status: 'pending',
    });

    const again = canRedeemReward(state, chips, now);
    expect(again.allowed).toBe(false);

    const budget = calculateMonthlyBudget(state.redemptions, 150, now);
    expect(budget.usedEstimatedRmb).toBe(15);
    expect(budget.remainingRmb).toBe(135);
    expect(budget.isOverLimit).toBe(false);
  });
});
