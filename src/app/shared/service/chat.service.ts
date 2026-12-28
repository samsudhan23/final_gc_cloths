import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { enviornment } from '../../../environment/environment';

export interface ChatMessage {
  _id?: string;
  conversation: string;
  sender?: any;
  senderRole?: string;
  senderName?: string;
  message: string;
  messageType?: string;
  imageUrl?: string | null;
  orderRef?: string | null;
  readBy?: string[];
  createdAt: string;
  seq?: number;
  clientId?: string;
}

export interface ChatConversation {
  _id: string;
  customer?: any;
  admin?: any;
  isGuest?: boolean;
  guestName?: string;
  guestEmail?: string;
  guestSessionId?: string;
  status: string;
  lastMessageText?: string;
  lastMessageAt?: string;
  unreadByCustomer?: number;
  unreadByAdmin?: number;
  orderRef?: string;
  updatedAt?: string;
}

const GUEST_KEY = 'gc_chat_guest_session';

@Injectable({ providedIn: 'root' })
export class ChatService implements OnDestroy {
  private baseUrl = enviornment.url.replace(/\/?$/, '/');
  private socketUrl = this.baseUrl.replace(/\/api\/?$/, '');
  private socket: Socket | null = null;
  private seen = new Set<string>();

  incoming$ = new Subject<ChatMessage>();
  readUpdate$ = new Subject<{ conversationId: string; role?: string }>();
  statusUpdate$ = new Subject<{ conversationId: string; status: string }>();
  typing$ = new Subject<{ conversationId: string; role: string; typing: boolean }>();
  inboxUpdate$ = new Subject<{ conversationId?: string }>();
  notify$ = new Subject<{ type: string; conversationId: string; preview?: string }>();
  unread$ = new BehaviorSubject<number>(0);
  supportOnline$ = new BehaviorSubject<boolean>(false);
  connected$ = new BehaviorSubject<boolean>(false);

  constructor(private http: HttpClient, private zone: NgZone) {}

  ngOnDestroy(): void {
    this.socket?.disconnect();
  }

  currentUser(): any {
    try {
      const userData = localStorage.getItem('user');
      if (userData) return JSON.parse(userData);
      return JSON.parse(localStorage.getItem('role') || 'null');
    } catch {
      return null;
    }
  }

  getToken(): string {
    try {
      return localStorage.getItem('token') || '';
    } catch {
      return '';
    }
  }

  get guestSessionId(): string {
    let id = localStorage.getItem(GUEST_KEY) || '';
    if (!id) {
      id = `g-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(GUEST_KEY, id);
    }
    return id;
  }

  private headers(extra: Record<string, string> = {}, json = true): HttpHeaders {
    const u = this.currentUser();
    const h: Record<string, string> = { ...extra };
    if (json) h['Content-Type'] = 'application/json';
    const token = this.getToken();
    if (token) h['Authorization'] = `Bearer ${token}`;
    if (u?.id || u?._id) {
      h['x-user-id'] = String(u.id || u._id);
    } else {
      h['x-guest-session'] = this.guestSessionId;
    }
    return new HttpHeaders(h);
  }

  private activeConversationId: string | null = null;

  initSocket(): Socket {
    if (this.socket) return this.socket;
    const u = this.currentUser();
    const token = this.getToken();
    this.socket = io(this.socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 20,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
      timeout: 10000,
      auth: {
        token: token || u?.token || '',
        userId: u?.id || u?._id || '',
        guestSessionId: u?.id || u?._id ? '' : this.guestSessionId
      }
    });
    const s = this.socket;
    s.on('connect', () =>
      this.zone.run(() => {
        this.connected$.next(true);
        // Re-join active thread after reconnect so replies keep arriving
        if (this.activeConversationId) {
          s.emit('chat:join', this.activeConversationId);
        }
      })
    );
    s.on('disconnect', () => this.zone.run(() => this.connected$.next(false)));
    s.on('chat:connected', (p: any) =>
      this.zone.run(() => this.supportOnline$.next(!!p?.supportOnline))
    );
    s.on('chat:message', (p: any) => {
      const m = p?.message;
      if (!m) return;
      if (m.conversation) {
        m.conversation = String(m.conversation._id || m.conversation);
      }
      const key = m._id || m.clientId;
      if (key && this.seen.has(key)) return;
      if (key) this.seen.add(key);
      this.zone.run(() => {
        this.incoming$.next(m);
        if (!this.isOwnMessage(m)) {
          this.unread$.next(this.unread$.value + 1);
        }
      });
    });
    s.on('chat:read', (p: any) => this.zone.run(() => this.readUpdate$.next(p)));
    s.on('chat:status', (p: any) => this.zone.run(() => this.statusUpdate$.next(p)));
    s.on('chat:typing', (p: any) => this.zone.run(() => this.typing$.next(p)));
    s.on('chat:inbox-update', (p: any) => this.zone.run(() => this.inboxUpdate$.next(p || {})));
    s.on('chat:presence', (p: any) =>
      this.zone.run(() => {
        if (p?.role === 'admin') this.supportOnline$.next(!!p.online);
      })
    );
    s.on('chat:notify', (p: any) => this.zone.run(() => this.notify$.next(p)));
    return s;
  }

  join(conversationId: string): void {
    this.activeConversationId = String(conversationId);
    const socket = this.initSocket();
    if (socket.connected) {
      socket.emit('chat:join', this.activeConversationId);
    }
  }

  emitTyping(conversationId: string, typing: boolean): void {
    this.socket?.emit('chat:typing', { conversationId, typing });
  }

  emitRead(conversationId: string): void {
    this.socket?.emit('chat:read', { conversationId });
  }

  isOwnMessage(m: ChatMessage): boolean {
    const u = this.currentUser();
    if (u?.id || u?._id) {
      return String(m.sender?._id || m.sender || '') === String(u.id || u._id) || m.senderRole === (u.role === 'admin' ? 'admin' : 'user');
    }
    return m.senderRole === 'guest';
  }

  noteOwnClientId(id?: string): void {
    if (id) this.seen.add(id);
  }

  refreshUnread(): void {
    this.getUnreadCounts().subscribe({
      next: (r: any) => {
        const u = this.currentUser();
        const count = u?.role === 'admin' ? r?.unreadCounts?.admin ?? r?.unread ?? 0 : r?.unreadCounts?.customer ?? r?.unread ?? 0;
        this.unread$.next(Number(count) || 0);
      },
      error: () => {}
    });
  }

  getConversations(params: Record<string, any> = {}): Observable<any> {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '') as any
    ).toString();
    return this.http.get(`${this.baseUrl}chat/conversations${qs ? '?' + qs : ''}`, {
      headers: this.headers()
    });
  }

  getConversation(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}chat/conversations/${id}`, { headers: this.headers() });
  }

  getMine(): Observable<any> {
    return this.http.get(`${this.baseUrl}chat/mine`, { headers: this.headers() });
  }

  createConversation(body: any = {}): Observable<any> {
    return this.http.post(`${this.baseUrl}chat/conversations`, body, { headers: this.headers() });
  }

  sendMessage(body: {
    conversationId?: string;
    message: string;
    clientId?: string;
    orderRef?: string;
    guestName?: string;
    guestEmail?: string;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}chat/messages`, body, { headers: this.headers() });
  }

  sendMessageWithFile(form: FormData): Observable<any> {
    return this.http.post(`${this.baseUrl}chat/messages`, form, {
      headers: this.headers({}, false)
    });
  }

  markAsRead(id: string): Observable<any> {
    return this.http.post(`${this.baseUrl}chat/conversations/${id}/read`, {}, { headers: this.headers() });
  }

  updateStatus(id: string, status: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}chat/conversations/${id}/status`,
      { status },
      { headers: this.headers() }
    );
  }

  getUnreadCounts(): Observable<any> {
    return this.http.get(`${this.baseUrl}chat/conversations/unread-counts`, {
      headers: this.headers()
    });
  }

  getSupportStatus(): Observable<any> {
    return this.http.get(`${this.baseUrl}chat/support-status`);
  }
}
