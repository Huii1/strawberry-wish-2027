import type { AppState, DanmakuBubble, UserRole } from '../types';
import { createInitialState } from '../data/defaultState';
import { isCloudConfigured, ROOM_ID, supabase } from './supabaseClient';

const LOCAL_STORAGE_KEY = `strawberry_wish_state_${ROOM_ID}`;
const CHANNEL_NAME = `strawberry_wish_sync_${ROOM_ID}`;

type StateListener = (state: AppState) => void;
type DanmakuListener = (bubble: DanmakuBubble) => void;

class DataStore {
  private state: AppState;
  private stateListeners = new Set<StateListener>();
  private danmakuListeners = new Set<DanmakuListener>();
  private broadcastChannel: BroadcastChannel | null = null;
  private initialized = false;
  private syncTimer: number | null = null;

  constructor() {
    this.state = this.loadFromLocal();
  }

  private loadFromLocal(): AppState {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        const defaults = createInitialState();
        return {
          ...defaults,
          ...parsed,
          settings: { ...defaults.settings, ...(parsed.settings || {}) },
          liveFocus: { ...defaults.liveFocus, ...(parsed.liveFocus || {}) },
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return createInitialState();
  }

  private saveToLocal(next: AppState) {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota exceeded
    }
  }

  public getState(): AppState {
    return this.state;
  }

  public getSyncMode(): 'cloud' | 'local' {
    return isCloudConfigured ? 'cloud' : 'local';
  }

  public async init() {
    if (this.initialized) return;
    this.initialized = true;

    // 1. 浏览器跨标签页即时同步（电脑一左一右测试女友端+男友端立刻生效！）
    if (typeof BroadcastChannel !== 'undefined') {
      this.broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
      this.broadcastChannel.onmessage = (event) => {
        const msg = event.data as
          | { type: 'STATE_UPDATE'; payload: AppState }
          | { type: 'DANMAKU'; payload: DanmakuBubble };
        if (msg.type === 'STATE_UPDATE' && msg.payload.updatedAt > this.state.updatedAt) {
          this.state = msg.payload;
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
            this.state = remote;
            this.emitState();
          }
        } catch {
          // ignore
        }
      }
    });

    // 2. 若已配置 Supabase，拉取云端最新状态并开启 Realtime 订阅
    if (isCloudConfigured && supabase) {
      await this.pullFromCloud();
      this.subscribeCloudRealtime();
    }
  }

  private async pullFromCloud() {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('strawberry_rooms')
      .select('state')
      .eq('room_id', ROOM_ID)
      .maybeSingle();

    if (!error && data?.state && Object.keys(data.state).length > 0) {
      const defaults = createInitialState();
      const cloudState = data.state as Partial<AppState>;
      const merged: AppState = {
        ...defaults,
        ...cloudState,
        settings: { ...defaults.settings, ...(cloudState.settings || {}) },
        liveFocus: { ...defaults.liveFocus, ...(cloudState.liveFocus || {}) },
      };
      this.state = merged;
      this.saveToLocal(merged);
      this.emitState();
    } else if (!error && !data) {
      // 云端首次建房：写入初始甜蜜数据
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
            this.state = row.state;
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
            payload: { text?: string; emoji?: string };
          } | null;
          if (row && (row.event_type === 'danmaku' || row.event_type === 'pat')) {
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
    await supabase.from('strawberry_rooms').upsert(
      {
        room_id: ROOM_ID,
        state: next,
        updated_at: new Date(next.updatedAt).toISOString(),
      },
      { onConflict: 'room_id' }
    );
  }

  public update(updater: (prev: AppState) => AppState) {
    const next: AppState = {
      ...updater(this.state),
      updatedAt: Date.now(),
    };
    this.state = next;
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
    const bubble: DanmakuBubble = {
      id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      emoji,
      sender,
      createdAt: Date.now(),
    };

    // 本地立刻显示并广播给同浏览器其他窗口
    this.emitDanmaku(bubble);
    this.broadcastChannel?.postMessage({ type: 'DANMAKU', payload: bubble });

    if (isCloudConfigured && supabase) {
      await supabase.from('strawberry_events').insert({
        room_id: ROOM_ID,
        sender_role: sender,
        event_type: 'danmaku',
        payload: { text, emoji },
      });
    }
  }

  public async uploadPhoto(dataUrl: string): Promise<string> {
    if (!isCloudConfigured || !supabase) {
      return dataUrl;
    }
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const filePath = `${ROOM_ID}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
      const { error } = await supabase.storage.from('checkin-photos').upload(filePath, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      });
      if (error) return dataUrl;
      const { data } = supabase.storage.from('checkin-photos').getPublicUrl(filePath);
      return data.publicUrl || dataUrl;
    } catch {
      return dataUrl;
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
