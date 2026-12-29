import type { AppState, CheckinRecord, DanmakuBubble, RedemptionRecord, UserRole } from '../types';
import { createInitialState } from '../data/defaultState';
import { migrateAppState } from '../utils/stateMigration';
import { makeUniqueId } from '../utils/antiCheat';
import { isCloudConfigured, ROOM_ID, supabase } from './supabaseClient';

const LOCAL_STORAGE_KEY = `strawberry_wish_state_${ROOM_ID}`;
const CHANNEL_NAME = `strawberry_wish_sync_${ROOM_ID}`;

type StateListener = (state: AppState) => void;
type DanmakuListener = (bubble: DanmakuBubble) => void;
type SyncStatusListener = (ready: boolean) => void;

/**
 * 双端智能字段级合并（大幅降低两人同时操作时的互相覆盖风险）：
 * - 列表类（checkins / focusLogs / redemptions / mailboxNotes）按 id 并集保留，不丢任何一方的新增记录；
 * - checkins 保留已盖章 review，redemptions 保留已兑现 fulfilled；
 * - chests 保留已拆封 opened 状态；
 * - 其余标量字段以较新 updatedAt 为主。
 */
export function mergeStates(local: AppState, remote: AppState): AppState {
  const newer = remote.updatedAt >= local.updatedAt ? remote : local;
  const older = remote.updatedAt >= local.updatedAt ? local : remote;

  // 合并 checkins（保留 review 与 mastered）
  const checkinMap = new Map<string, CheckinRecord>();
  for (const item of [...older.checkins, ...newer.checkins]) {
    const prev = checkinMap.get(item.id);
    if (!prev) {
      checkinMap.set(item.id, item);
    } else {
      checkinMap.set(item.id, {
        ...prev,
        ...item,
        review: item.review || prev.review,
        mastered: Boolean(item.mastered || prev.mastered),
      });
    }
  }
  const mergedCheckins = Array.from(checkinMap.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 60);

  // 合并 focusLogs
  const logMap = new Map(older.focusLogs.map((l) => [l.id, l]));
  for (const l of newer.focusLogs) logMap.set(l.id, l);
  const mergedLogs = Array.from(logMap.values())
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, 80);

  // 合并 redemptions（保留 fulfilled 状态）
  const redMap = new Map<string, RedemptionRecord>();
  for (const r of [...older.redemptions, ...newer.redemptions]) {
    const prev = redMap.get(r.id);
    if (!prev) {
      redMap.set(r.id, r);
    } else {
      const fulfilled = r.status === 'fulfilled' ? r : prev.status === 'fulfilled' ? prev : r;
      redMap.set(r.id, fulfilled);
    }
  }
  const mergedRedemptions = Array.from(redMap.values()).sort((a, b) =>
    b.redeemedAt.localeCompare(a.redeemedAt)
  );

  // 合并 mailboxNotes（保留已读）
  const noteMap = new Map(older.mailboxNotes.map((n) => [n.id, n]));
  for (const n of newer.mailboxNotes) {
    const prev = noteMap.get(n.id);
    noteMap.set(n.id, prev ? { ...prev, ...n, read: Boolean(prev.read || n.read) } : n);
  }
  const mergedNotes = Array.from(noteMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  // 合并 chests（保留已拆封）
  const olderChestMap = new Map(older.chests.map((c) => [c.id, c]));
  const mergedChests = newer.chests.map((c) => {
    const prev = olderChestMap.get(c.id);
    return prev && prev.opened && !c.opened ? { ...c, opened: true, openedAt: prev.openedAt } : c;
  });

  return {
    ...newer,
    checkins: mergedCheckins,
    focusLogs: mergedLogs,
    redemptions: mergedRedemptions,
    mailboxNotes: mergedNotes,
    chests: mergedChests,
  };
}

class DataStore {
  private state: AppState;
  private stateListeners = new Set<StateListener>();
  private danmakuListeners = new Set<DanmakuListener>();
  private syncStatusListeners = new Set<SyncStatusListener>();
  private broadcastChannel: BroadcastChannel | null = null;
  private initialized = false;
  private cloudReady = !isCloudConfigured;
  private dirty = false;
  private syncTimer: number | null = null;
  private readonly clientId = makeUniqueId('cli');
  private recentLocalEventIds = new Set<string>();

  constructor() {
    this.state = this.loadFromLocal();
  }

  private loadFromLocal(): AppState {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        const { state, migrated } = migrateAppState(parsed);
        if (migrated) {
          this.saveToLocal(state);
        }
        return state;
      }
    } catch (err) {
      console.warn('[DataStore] 读取本地缓存失败，回退默认状态:', err);
    }
    return createInitialState();
  }

  private saveToLocal(next: AppState) {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('[DataStore] 写入本地缓存失败（可能接近存储配额）:', err);
    }
  }

  public getState(): AppState {
    return this.state;
  }

  public getSyncMode(): 'cloud' | 'local' {
    return isCloudConfigured ? 'cloud' : 'local';
  }

  public isCloudReady(): boolean {
    return this.cloudReady;
  }

  public subscribeSyncStatus(listener: SyncStatusListener): () => void {
    this.syncStatusListeners.add(listener);
    return () => this.syncStatusListeners.delete(listener);
  }

  private setCloudReady(ready: boolean) {
    this.cloudReady = ready;
    for (const fn of this.syncStatusListeners) {
      fn(ready);
    }
  }

  public async init() {
    if (this.initialized) return;
    this.initialized = true;

    // 1. 浏览器跨标签页即时同步
    if (typeof BroadcastChannel !== 'undefined') {
      this.broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
      this.broadcastChannel.onmessage = (event) => {
        const msg = event.data as
          | { type: 'STATE_UPDATE'; payload: AppState }
          | { type: 'DANMAKU'; payload: DanmakuBubble };
        if (msg.type === 'STATE_UPDATE' && msg.payload.updatedAt > this.state.updatedAt) {
          const { state: cleaned } = migrateAppState(msg.payload);
          this.state = cleaned;
          this.saveToLocal(this.state);
          this.emitState();
        } else if (msg.type === 'DANMAKU') {
          this.emitDanmaku(msg.payload);
        }
      };
    }

    // 监听 storage 事件兜底
    window.addEventListener('storage', (e) => {
      if (e.key === LOCAL_STORAGE_KEY && e.newValue) {
        try {
          const remote = JSON.parse(e.newValue) as AppState;
          if (remote.updatedAt > this.state.updatedAt) {
            const { state: cleaned } = migrateAppState(remote);
            this.state = cleaned;
            this.emitState();
          }
        } catch (err) {
          console.warn('[DataStore] storage 同步解析失败:', err);
        }
      }
    });

    // 页面离开前立刻冲洗待推送变更，防止 250ms 防抖窗口内关闭丢数据
    window.addEventListener('pagehide', () => {
      if (this.dirty && isCloudConfigured && supabase) {
        void this.pushToCloud(this.state);
      }
    });

    // 2. 若已配置 Supabase，拉取云端最新状态并开启 Realtime 订阅
    if (isCloudConfigured && supabase) {
      try {
        await this.pullFromCloud();
        this.subscribeCloudRealtime();
      } finally {
        this.setCloudReady(true);
      }
    } else {
      this.setCloudReady(true);
    }
  }

  public async refreshFromCloud() {
    if (!isCloudConfigured || !supabase) return;
    if (this.dirty) {
      await this.pushToCloud(this.state);
    }
    await this.pullFromCloud();
  }

  private async pullFromCloud() {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('strawberry_rooms')
      .select('state')
      .eq('room_id', ROOM_ID)
      .maybeSingle();

    if (!error && data?.state && Object.keys(data.state).length > 0) {
      const cloudState = data.state as Partial<AppState>;
      const { state: cleanedRemote, migrated } = migrateAppState(cloudState);

      // 若本地有尚未推送的离线修改，先按字段智能合并再回写，绝不暴力覆盖丢失离线成果
      const finalState = this.dirty
        ? { ...mergeStates(this.state, cleanedRemote), updatedAt: Date.now() }
        : cleanedRemote;

      if (migrated && !this.dirty) {
        finalState.updatedAt = Date.now();
      }

      this.state = finalState;
      this.saveToLocal(finalState);
      this.emitState();

      if (migrated || this.dirty) {
        await this.pushToCloud(finalState);
      }
    } else if (!error && !data) {
      await this.pushToCloud(this.state);
    }
  }

  private subscribeCloudRealtime() {
    if (!supabase) return;
    supabase
      .channel(`room:${ROOM_ID}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'strawberry_rooms',
          filter: `room_id=eq.${ROOM_ID}`,
        },
        (payload) => {
          const row = payload.new as { state?: AppState } | null;
          if (row?.state && row.state.updatedAt > this.state.updatedAt) {
            const { state: cleaned } = migrateAppState(row.state);
            this.state = this.dirty ? mergeStates(this.state, cleaned) : cleaned;
            this.saveToLocal(this.state);
            this.emitState();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'strawberry_events',
          filter: `room_id=eq.${ROOM_ID}`,
        },
        (payload) => {
          const row = payload.new as {
            id: string;
            sender_role: UserRole;
            event_type: string;
            payload: { text?: string; emoji?: string; clientId?: string; eventId?: string };
          } | null;
          if (!row) return;
          // 跳过本机刚发送的弹幕，彻底消除 Realtime 回推重复显示
          if (
            row.payload?.clientId === this.clientId ||
            (row.payload?.eventId && this.recentLocalEventIds.has(row.payload.eventId))
          ) {
            return;
          }
          if (row.event_type === 'danmaku' || row.event_type === 'pat') {
            this.emitDanmaku({
              id: row.id,
              text: row.payload.text || '专属陪伴官隔空摸了摸王木木的头～',
              emoji: row.payload.emoji || '🍓',
              sender: row.sender_role,
              createdAt: Date.now(),
            });
          }
        }
      )
      .subscribe();
  }

  private async pushToCloud(next: AppState) {
    if (!supabase) return;
    const { error } = await supabase.from('strawberry_rooms').upsert(
      {
        room_id: ROOM_ID,
        state: next,
        updated_at: new Date(next.updatedAt).toISOString(),
      },
      { onConflict: 'room_id' }
    );
    if (!error) {
      this.dirty = false;
    } else {
      console.warn('[DataStore] 云端同步失败，将在下次操作重试:', error.message);
    }
  }

  public update(updater: (prev: AppState) => AppState) {
    const updated = updater(this.state);
    if (updated === this.state) return;

    const next: AppState = {
      ...updated,
      updatedAt: Date.now(),
    };
    this.state = next;
    this.dirty = true;
    this.saveToLocal(next);
    this.emitState();

    // 同步到其他本地标签页
    this.broadcastChannel?.postMessage({ type: 'STATE_UPDATE', payload: next });

    // 防抖同步到云端 Supabase
    if (isCloudConfigured && supabase) {
      if (this.syncTimer) window.clearTimeout(this.syncTimer);
      this.syncTimer = window.setTimeout(() => {
        void this.pushToCloud(this.state);
      }, 250);
    }
  }

  public async sendDanmaku(sender: UserRole, text: string, emoji = '🍓') {
    const eventId = makeUniqueId('dm');
    const bubble: DanmakuBubble = {
      id: eventId,
      text,
      emoji,
      sender,
      createdAt: Date.now(),
    };

    this.recentLocalEventIds.add(eventId);
    if (this.recentLocalEventIds.size > 30) {
      const oldest = this.recentLocalEventIds.values().next().value;
      if (oldest) this.recentLocalEventIds.delete(oldest);
    }

    // 本地立刻显示并广播给同浏览器其他窗口
    this.emitDanmaku(bubble);
    this.broadcastChannel?.postMessage({ type: 'DANMAKU', payload: bubble });

    if (isCloudConfigured && supabase) {
      await supabase.from('strawberry_events').insert({
        room_id: ROOM_ID,
        sender_role: sender,
        event_type: 'danmaku',
        payload: { text, emoji, clientId: this.clientId, eventId },
      });
    }
  }

  public async uploadPhoto(dataUrl: string): Promise<{ url: string; cloudUploaded: boolean }> {
    if (!isCloudConfigured || !supabase) {
      return { url: dataUrl, cloudUploaded: false };
    }
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const filePath = `${ROOM_ID}/${makeUniqueId('photo')}.jpg`;
      const { error } = await supabase.storage.from('checkin-photos').upload(filePath, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      });
      if (error) {
        console.warn('[DataStore] 图片上传云端失败，暂降级本地显示:', error.message);
        return { url: dataUrl, cloudUploaded: false };
      }
      const { data } = supabase.storage.from('checkin-photos').getPublicUrl(filePath);
      return { url: data.publicUrl || dataUrl, cloudUploaded: Boolean(data.publicUrl) };
    } catch (err) {
      console.warn('[DataStore] 图片上传异常，暂降级本地显示:', err);
      return { url: dataUrl, cloudUploaded: false };
    }
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  public subscribeDanmaku(listener: DanmakuListener): () => void {
    this.danmakuListeners.add(listener);
    return () => this.danmakuListeners.delete(listener);
  }

  private emitState() {
    for (const fn of this.stateListeners) {
      fn(this.state);
    }
  }

  private emitDanmaku(bubble: DanmakuBubble) {
    for (const fn of this.danmakuListeners) {
      fn(bubble);
    }
  }
}

export const dataStore = new DataStore();
