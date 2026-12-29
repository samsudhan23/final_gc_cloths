import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
import { of } from 'rxjs';
import { ChatConversation, ChatMessage, ChatService } from '../../service/chat.service';
import { NotificationService } from '../../service/notification.service';
import { AppSettingsService } from '../../service/app-settings.service';
import {
  CHAT_FLOW,
  CHAT_FLOW_START,
  ChatFlowNode,
  ChatQuickReply
} from './chat-guided-flow';

export interface UiChatBubble {
  id: string;
  role: 'bot' | 'user' | 'system';
  text: string;
  time: string;
  /** Server-backed message (human agent thread) */
  server?: ChatMessage;
}

@Component({
  selector: 'app-chat-widget',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-widget.component.html',
  styleUrl: './chat-widget.component.scss'
})
export class ChatWidgetComponent implements OnInit, OnDestroy {
  @ViewChild('messagesContainer') messagesContainer?: ElementRef<HTMLDivElement>;
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  isOpen = false;
  isMinimized = false;
  isTyping = false;
  botTyping = false;
  sending = false;
  loading = false;
  showEmoji = false;
  showGuestForm = false;
  showOrderField = false;

  /** Guided menu mode vs live human agent */
  agentMode = false;
  currentNodeId = CHAT_FLOW_START;
  quickReplies: ChatQuickReply[] = [];

  supportOnline = false;
  unreadBadge = 0;
  inputMessage = '';
  orderRef = '';
  guestName = '';
  guestEmail = '';

  conversation: ChatConversation | null = null;
  /** Guided + human bubbles shown in the UI */
  uiMessages: UiChatBubble[] = [];

  readonly emojis = ['😀', '😊', '👍', '🙏', '❤️', '🎉', '😢', '🔥', '✅', '📦', '🚚', '💬'];

  private subs = new Subscription();
  private typingTimer: ReturnType<typeof setTimeout> | null = null;
  private remoteTypingTimer: ReturnType<typeof setTimeout> | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private guidedStarted = false;

  constructor(
    private chat: ChatService,
    private notify: NotificationService,
    private router: Router,
    public appSettings: AppSettingsService
  ) {}

  ngOnInit(): void {
    this.appSettings.loadPublic().subscribe();
    this.chat.initSocket();
    this.chat.refreshUnread();
    this.chat.getSupportStatus().subscribe({
      next: (r: any) => (this.supportOnline = !!r?.online),
      error: () => {}
    });

    this.subs.add(this.chat.supportOnline$.subscribe((v: boolean) => (this.supportOnline = !!v)));
    this.subs.add(this.chat.unread$.subscribe((v: number) => (this.unreadBadge = v || 0)));
    this.subs.add(
      this.chat.incoming$.subscribe((m: ChatMessage) => {
        if (!this.conversation || String(m.conversation) !== String(this.conversation._id)) {
          return;
        }
        if (this.uiMessages.some((x) => x.server?._id === m._id || (m.clientId && x.server?.clientId === m.clientId))) {
          return;
        }
        this.agentMode = true;
        this.quickReplies = CHAT_FLOW['agent'].options;
        this.pushServerBubble(m);
        this.scrollToBottom();
        if (this.isOpen && !this.isMinimized && !this.isMine(m)) {
          this.chat.markAsRead(this.conversation._id).subscribe({ error: () => {} });
          this.chat.emitRead(this.conversation._id);
        }
      })
    );
    this.subs.add(
      this.chat.typing$.subscribe((t: { conversationId: string; role: string; typing: boolean }) => {
        if (!this.conversation || t.conversationId !== this.conversation._id) return;
        if (t.role === 'admin') {
          this.isTyping = !!t.typing;
          if (this.remoteTypingTimer) clearTimeout(this.remoteTypingTimer);
          if (t.typing) {
            this.remoteTypingTimer = setTimeout(() => (this.isTyping = false), 3000);
          }
        }
      })
    );
    this.subs.add(
      this.chat.notify$.subscribe((n: { type: string; conversationId: string; preview?: string }) => {
        if (n?.type !== 'support_reply') return;
        if (this.conversation && String(n.conversationId) === String(this.conversation._id)) {
          this.reloadMessages();
        }
        if (!this.isOpen || this.isMinimized) {
          this.notify.info(n.preview || 'Support replied to your chat', {
            title: 'New support message'
          });
        }
      })
    );

    const user = this.chat.currentUser();
    this.showGuestForm = !user || (!user.id && !user._id);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.typingTimer) clearTimeout(this.typingTimer);
    if (this.remoteTypingTimer) clearTimeout(this.remoteTypingTimer);
    if (this.botTimer) clearTimeout(this.botTimer);
  }

  get composerEnabled(): boolean {
    // Free typing only after connecting to an agent (or while typing continues there)
    return this.agentMode;
  }

  toggleWidget(): void {
    if (this.isOpen) {
      this.closeWidget();
    } else {
      this.openWidget();
    }
  }

  openWidget(): void {
    this.isOpen = true;
    this.isMinimized = false;
    this.ensureConversationThenGuide();
  }

  minimizeWidget(): void {
    this.isMinimized = true;
  }

  restoreWidget(): void {
    this.isMinimized = false;
    this.scrollToBottom();
    if (this.conversation) {
      this.chat.markAsRead(this.conversation._id).subscribe({
        next: () => this.chat.refreshUnread(),
        error: () => {}
      });
    }
  }

  closeWidget(): void {
    this.isOpen = false;
    this.isMinimized = false;
    this.showEmoji = false;
  }

  ensureConversationThenGuide(): void {
    this.loading = true;
    this.chat
      .getMine()
      .pipe(
        timeout(15000),
        catchError(() => of(null))
      )
      .subscribe({
        next: (r: any) => {
          this.loading = false;
          if (r?.conversation) {
            this.conversation = r.conversation;
            this.chat.join(this.conversation!._id);
            this.chat.markAsRead(this.conversation!._id).subscribe({
              next: () => this.chat.refreshUnread(),
              error: () => {}
            });
            const serverMsgs: ChatMessage[] = r.messages || [];
            const hasHuman = serverMsgs.some((m) => m.senderRole === 'admin' || m.senderRole === 'user' || m.senderRole === 'guest');
            if (hasHuman && serverMsgs.length > 0) {
              this.agentMode = true;
              this.uiMessages = serverMsgs.map((m) => this.toUiBubble(m));
              this.quickReplies = CHAT_FLOW['agent'].options;
              this.scrollToBottom();
              return;
            }
          }
          // Guided menu (Airtel-style) — no need to wait for guest name
          this.startGuidedFlow(true);
        },
        error: () => {
          this.loading = false;
          this.startGuidedFlow(true);
        }
      });
  }

  createConversation(then?: () => void): void {
    const body: any = {};
    if (this.showGuestForm) {
      body.guestName = this.guestName.trim() || 'Guest';
      body.guestEmail = this.guestEmail.trim() || undefined;
    }
    if (this.orderRef.trim()) body.orderRef = this.orderRef.trim();

    this.chat.createConversation(body).subscribe({
      next: (r: any) => {
        this.conversation = r.conversation;
        if (this.conversation?._id) this.chat.join(this.conversation._id);
        then?.();
      },
      error: (err: any) => {
        this.notify.error(err?.error?.message || 'Unable to start chat');
      }
    });
  }

  saveGuestAndContinue(): void {
    if (this.showGuestForm && !this.guestName.trim()) {
      this.notify.warning('Please enter your name to continue');
      return;
    }
    this.createConversation(() => this.startGuidedFlow(true));
  }

  /** Click a quick-reply chip */
  onQuickReply(option: ChatQuickReply): void {
    if (this.botTyping || this.sending) return;

    this.pushUiBubble('user', option.label);

    if (option.action === 'main' || option.action === 'restart') {
      this.agentMode = false;
      this.goToNode(CHAT_FLOW_START, false);
      return;
    }

    if (option.action === 'navigate' && option.route) {
      this.botReply(
        `Opening that page for you… You can come back here anytime.`,
        [
          { id: 'main', label: '⟵ Main menu', action: 'main' },
          { id: 'agent', label: 'Talk to an agent', action: 'agent' }
        ],
        () => this.router.navigateByUrl(option.route!)
      );
      return;
    }

    if (option.action === 'agent') {
      this.connectToAgent(option.label);
      return;
    }

    if (option.next && CHAT_FLOW[option.next]) {
      this.goToNode(option.next, false);
      return;
    }
  }

  sendMessage(): void {
    const text = this.inputMessage.trim();
    if (!text || this.sending) return;

    // If still in guided mode and user typed anyway, treat as agent handoff
    if (!this.agentMode) {
      this.pushUiBubble('user', text);
      this.inputMessage = '';
      this.connectToAgent(text);
      return;
    }

    if (!this.conversation) {
      this.createConversation(() => this.sendMessage());
      return;
    }

    this.sendToServer(text);
  }

  onFileSelected(event: Event): void {
    if (!this.agentMode) {
      this.notify.info('Please connect to an agent first to send images.');
      return;
    }
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.conversation) return;
    if (!file.type.startsWith('image/')) {
      this.notify.warning('Only image attachments are allowed');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.notify.warning('Image must be under 5MB');
      input.value = '';
      return;
    }

    const form = new FormData();
    form.append('file', file);
    form.append('conversationId', this.conversation._id);
    form.append('message', this.inputMessage.trim() || '');
    form.append('clientId', `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    if (this.orderRef.trim()) form.append('orderRef', this.orderRef.trim());
    if (this.guestName.trim()) form.append('guestName', this.guestName.trim());
    if (this.guestEmail.trim()) form.append('guestEmail', this.guestEmail.trim());

    this.sending = true;
    this.chat.sendMessageWithFile(form).subscribe({
      next: (r: any) => {
        this.sending = false;
        const msg = r.message || r;
        if (msg?._id) this.pushServerBubble(msg);
        this.inputMessage = '';
        this.scrollToBottom();
        input.value = '';
      },
      error: (err: any) => {
        this.sending = false;
        input.value = '';
        this.notify.error(err?.error?.message || 'Failed to upload image');
      }
    });
  }

  insertEmoji(emoji: string): void {
    this.inputMessage += emoji;
    this.showEmoji = false;
  }

  onInputChange(): void {
    if (!this.conversation || !this.agentMode) return;
    this.chat.emitTyping(this.conversation._id, true);
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => {
      if (this.conversation) this.chat.emitTyping(this.conversation._id, false);
    }, 1200);
  }

  isMine(m: ChatMessage): boolean {
    return this.chat.isOwnMessage(m);
  }

  formatTime(value?: string): string {
    if (!value) return '';
    return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  isRead(m: ChatMessage): boolean {
    return (m.readBy || []).some((r) => String(r).startsWith('admin:'));
  }

  bubbleIsMine(b: UiChatBubble): boolean {
    if (b.role === 'user') return true;
    if (b.server) return this.isMine(b.server);
    return false;
  }

  private startGuidedFlow(reset: boolean): void {
    if (reset) {
      this.uiMessages = [];
      this.agentMode = false;
      this.guidedStarted = false;
    }
    if (this.guidedStarted && !reset) return;
    this.guidedStarted = true;
    this.goToNode(CHAT_FLOW_START, true);
  }

  private goToNode(nodeId: string, _isFirst = false): void {
    const node: ChatFlowNode | undefined = CHAT_FLOW[nodeId];
    if (!node) return;
    this.currentNodeId = nodeId;
    this.botReply(node.message, node.options);
  }

  private botReply(text: string, options: ChatQuickReply[], after?: () => void): void {
    this.quickReplies = [];
    this.botTyping = true;
    this.scrollToBottom();
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = setTimeout(() => {
      this.botTyping = false;
      this.pushUiBubble('bot', text);
      this.quickReplies = options;
      this.scrollToBottom();
      after?.();
    }, isFirstDelay(text));
  }

  private connectToAgent(contextLabel: string): void {
    this.agentMode = true;
    const handoff =
      `I'd like help with: ${contextLabel}` +
      (this.orderRef.trim() ? `\nOrder ID: ${this.orderRef.trim()}` : '');

    const afterReady = () => {
      this.botReply(CHAT_FLOW['agent'].message, CHAT_FLOW['agent'].options, () => {
        this.sendToServer(handoff, true);
      });
    };

    if (this.showGuestForm && !this.guestName.trim() && !this.conversation) {
      // Soft guest name — still allow agent without blocking
      this.guestName = this.guestName.trim() || 'Guest';
    }

    if (!this.conversation) {
      this.createConversation(afterReady);
    } else {
      afterReady();
    }
  }

  private sendToServer(text: string, silentOptimistic = false): void {
    if (!this.conversation) return;

    const clientId = `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (!silentOptimistic) {
      const optimistic: ChatMessage = {
        conversation: this.conversation._id,
        message: text,
        senderRole: this.chat.currentUser() ? 'user' : 'guest',
        senderName: this.chat.currentUser()?.name || this.guestName || 'You',
        createdAt: new Date().toISOString(),
        clientId,
        readBy: []
      };
      this.pushServerBubble(optimistic);
      this.inputMessage = '';
    } else {
      this.inputMessage = '';
    }
    this.showEmoji = false;
    this.sending = true;
    this.scrollToBottom();
    this.chat.noteOwnClientId(clientId);

    const payload: any = {
      conversationId: this.conversation._id,
      message: text,
      clientId
    };
    if (this.orderRef.trim()) payload.orderRef = this.orderRef.trim();
    if (this.showGuestForm) {
      payload.guestName = this.guestName.trim() || 'Guest';
      payload.guestEmail = this.guestEmail.trim() || undefined;
    }

    this.chat.sendMessage(payload).subscribe({
      next: (r: any) => {
        this.sending = false;
        const msg = r.message || r;
        const idx = this.uiMessages.findIndex((b) => b.server?.clientId === clientId);
        if (idx >= 0) {
          this.uiMessages[idx] = this.toUiBubble(msg);
        } else if (msg?._id) {
          this.pushServerBubble(msg);
        }
        if (r.conversation) this.conversation = r.conversation;
        this.scrollToBottom();
      },
      error: (err: any) => {
        this.sending = false;
        this.uiMessages = this.uiMessages.filter((b) => b.server?.clientId !== clientId);
        this.notify.error(err?.error?.message || 'Failed to send message');
      }
    });
  }

  private pushUiBubble(role: 'bot' | 'user' | 'system', text: string): void {
    this.uiMessages = [
      ...this.uiMessages,
      {
        id: `ui-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role,
        text,
        time: this.formatTime(new Date().toISOString())
      }
    ];
    this.scrollToBottom();
  }

  private pushServerBubble(m: ChatMessage): void {
    this.uiMessages = [...this.uiMessages, this.toUiBubble(m)];
  }

  private toUiBubble(m: ChatMessage): UiChatBubble {
    const mine = this.isMine(m);
    return {
      id: m._id || m.clientId || `s-${Date.now()}`,
      role: mine ? 'user' : 'bot',
      text: m.message || '',
      time: this.formatTime(m.createdAt),
      server: m
    };
  }

  private reloadMessages(): void {
    if (!this.conversation?._id) return;
    this.chat.getConversation(this.conversation._id).subscribe({
      next: (r: any) => {
        if (r?.messages) {
          this.agentMode = true;
          this.uiMessages = (r.messages as ChatMessage[]).map((m) => this.toUiBubble(m));
          this.quickReplies = CHAT_FLOW['agent'].options;
          this.scrollToBottom();
        }
        if (r?.conversation) this.conversation = r.conversation;
      },
      error: () => {}
    });
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.messagesContainer?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 40);
  }
}

function isFirstDelay(text: string): number {
  // Short typing delay so it feels responsive like Airtel bots
  return Math.min(1200, 400 + Math.min(text.length, 80) * 8);
}
