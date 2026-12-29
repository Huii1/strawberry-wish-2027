import type { AppState, RewardItem } from '../types';
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_REWARDS,
  createInitialState,
} from '../data/defaultState';

const REMOVED_REWARD_IDS = new Set(['rw-avatar-decide']);

const DEFAULT_REWARD_MAP = new Map<string, RewardItem>(
  DEFAULT_REWARDS.map((item) => [item.id, item])
);

/**
 * 幂等数据迁移与清洗：
 * 1. 自动移除用户要求删掉的「情侣头像一周决定权 (rw-avatar-decide)」并补充新特权券「专属手写加油小卡片券 (rw-handwrite-card)」；
 * 2. 自动把内置默认奖品升级为最新去金额/去“0元”的浪漫文案（保留陪伴官修改过的上下架状态 enabled 及所有自定义奖品）；
 * 3. 清洗历史卡包中可能残留的含金额/概率字样的系统扭蛋文案（不破坏用户已兑换记录）；
 * 4. 补全防刷币所需的新字段（schemaVersion、liveFocus.sessionId、lastCompletedSessionId）。
 */
export function migrateAppState(
  raw: Partial<AppState> | null | undefined,
  now: Date = new Date()
): { state: AppState; migrated: boolean } {
  const defaults = createInitialState(now);
  if (!raw || Object.keys(raw).length === 0) {
    return { state: defaults, migrated: false };
  }

  const prevVersion = raw.schemaVersion ?? 1;
  const needsMigration =
    prevVersion < CURRENT_SCHEMA_VERSION ||
    Boolean(raw.rewards?.some((r) => REMOVED_REWARD_IDS.has(r.id))) ||
    Boolean(
      raw.rewards?.some(
        (r) =>
          DEFAULT_REWARD_MAP.has(r.id) &&
          (r.description.includes('¥') ||
            r.description.includes('0元') ||
            r.description.includes('100%'))
      )
    );

  // 合并奖品列表：过滤已废弃项 + 升级内置项文案 + 补齐新内置项 + 保留所有陪伴官自定义奖品
  const existingRewards = Array.isArray(raw.rewards) ? raw.rewards : defaults.rewards;
  const seenIds = new Set<string>();
  const cleanedRewards: RewardItem[] = [];

  for (const rw of existingRewards) {
    if (!rw || REMOVED_REWARD_IDS.has(rw.id) || seenIds.has(rw.id)) continue;
    seenIds.add(rw.id);
    const latestBuiltin = DEFAULT_REWARD_MAP.get(rw.id);
    if (latestBuiltin) {
      cleanedRewards.push({
        ...latestBuiltin,
        enabled: typeof rw.enabled === 'boolean' ? rw.enabled : latestBuiltin.enabled,
      });
    } else {
      cleanedRewards.push(rw);
    }
  }

  // 补齐新增的内置奖品（按同分类末尾动态插入，避免硬编码索引错位）
  for (const builtin of DEFAULT_REWARDS) {
    if (!seenIds.has(builtin.id)) {
      let lastSameCatIdx = -1;
      for (let i = 0; i < cleanedRewards.length; i += 1) {
        if (cleanedRewards[i].category === builtin.category) {
          lastSameCatIdx = i;
        }
      }
      const insertAt = lastSameCatIdx >= 0 ? lastSameCatIdx + 1 : cleanedRewards.length;
      cleanedRewards.splice(insertAt, 0, builtin);
      seenIds.add(builtin.id);
    }
  }

  // 柔和清洗已抽中旧扭蛋记录里的“10元/欧皇/隐藏款”旧标题，让卡包里也看不到金额与概率暗示
  const cleanedRedemptions = Array.isArray(raw.redemptions)
    ? raw.redemptions.map((rec) => {
        if (rec.rewardId === 'gp-5' && rec.rewardTitle.includes('10 元')) {
          return { ...rec, rewardTitle: '馋嘴加餐小零食券' };
        }
        if (rec.rewardId === 'gp-6' && (rec.rewardTitle.includes('欧皇') || rec.rewardTitle.includes('隐藏款'))) {
          return { ...rec, rewardTitle: '星光特别款 · 奶茶免单券' };
        }
        return rec;
      })
    : defaults.redemptions;

  const merged: AppState = {
    ...defaults,
    ...raw,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: {
      ...defaults.settings,
      ...(raw.settings || {}),
      girlPasscode: (raw.settings?.girlPasscode || defaults.settings.girlPasscode).trim() || '2027',
      boyPasscode: (raw.settings?.boyPasscode || defaults.settings.boyPasscode).trim() || '5200',
    },
    liveFocus: {
      ...defaults.liveFocus,
      ...(raw.liveFocus || {}),
      sessionId: raw.liveFocus?.sessionId ?? null,
    },
    lastCompletedSessionId: raw.lastCompletedSessionId ?? null,
    rewards: cleanedRewards,
    redemptions: cleanedRedemptions,
    focusLogs: Array.isArray(raw.focusLogs) ? raw.focusLogs : defaults.focusLogs,
    checkins: Array.isArray(raw.checkins) ? raw.checkins : defaults.checkins,
    chests: Array.isArray(raw.chests) && raw.chests.length > 0 ? raw.chests : defaults.chests,
    mailboxNotes: Array.isArray(raw.mailboxNotes) ? raw.mailboxNotes : defaults.mailboxNotes,
  };

  return { state: merged, migrated: needsMigration };
}
