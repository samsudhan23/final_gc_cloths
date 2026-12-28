import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { Subscription } from 'rxjs';
import { ChatConversation, ChatMessage, ChatService } from '../../../../shared/service/chat.service';
import { NotificationService } from '../../../../shared/service/notification.service';

@Component({
  selector: 'app-chat-support',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TagModule,
    SkeletonModule
  ],
  templateUrl: './chat-support.component.html',
  styleUrl: './chat-support.component.scss'
})
export class ChatSupportComponent implements OnInit, OnDestroy {
  @ViewChild('thread') thread?: ElementRef<HTMLDivElement>;

  conversations: ChatConversation[] = [];
  selected: ChatConversation | null = null;
  messages: ChatMessage[] = [];
  reply = '';
  search = '';
  statusFilter = 'all';
  loading = false;
  loadingThread = false;
  sending = false;
  supportOnline = false;
  isTyping = false;
  total = 0;

  statusOptions = [
    { label: 'All', value: 'all' },
    { label: 'Open', value: 'open' },
    { label: 'Pending', value: 'pending' },
    { label: 'Resolved', value: 'resolved' },
    { label: 'Closed', value: 'closed' }
  ];

  private subs = new Subscription();
  private typingTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private chat: ChatService,
    private notify: NotificationService
  ) {}

  ngOnInit(): void {
    this.chat.initSocket();
    this.loadConversations();
    this.chat.refreshUnread();

    this.subs.add(this.chat.supportOnline$.subscribe((v: boolean) => (this.supportOnline = !!v)));
    this.subs.add(this.chat.inboxUpdate$.subscribe(() => this.loadConversations(false)));
    this.subs.add(
      this.chat.notify$.subscribe((n: { type: string; conversationId: string; preview?: string }) => {
        if (n?.type === 'customer_message') {
          this.notify.info(n.preview || 'New customer message', { title: 'Support inbox' });
          this.chat.refreshUnread();
        }
      })
    );
    this.subs.add(
      this.chat.incoming$.subscribe((m: ChatMessage) => {
        if (this.selected && String(m.conversation) === String(this.selected._id)) {
          if (!this.messages.some((x) => x._id === m._id || (m.clientId && x.clientId === m.clientId))) {
            this.messages = [...this.messages, m];
            this.scrollThread();
          }
          if (m.senderRole !== 'admin') {
            this.chat.markAsRead(this.selected._id).subscribe({
              next: () => this.chat.refreshUnread(),
              error: () => {}
            });
          }
        }
        this.loadConversations(false);
      })
    );
    this.subs.add(
      this.chat.typing$.subscribe((t: { conversationId: string; role: string; typing: boolean }) => {
        if (this.selected && t.conversationId === this.selected._id && t.role !== 'admin') {
          this.isTyping = !!t.typing;
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.typingTimer) clearTimeout(this.typingTimer);
  }

  loadConversations(showLoader = true): void {
    if (showLoader) this.loading = true;
    this.chat
      .getConversations({
        status: this.statusFilter === 'all' ? undefined : this.statusFilter,
        search: this.search.trim() || undefined
      })
      .subscribe({
        next: (r: any) => {
          this.loading = false;
          this.conversations = r.conversations || [];
          this.total = r.total ?? this.conversations.length;
        },
        error: () => {
          this.loading = false;
          this.notify.error('Failed to load conversations');
        }
      });
  }

  selectConversation(conv: ChatConversation): void {
    this.selected = conv;
    this.loadingThread = true;
    this.messages = [];
    this.chat.getConversation(conv._id).subscribe({
      next: (r: any) => {
        this.loadingThread = false;
        this.selected = r.conversation || conv;
        this.messages = r.messages || [];
        this.chat.join(conv._id);
        this.chat.markAsRead(conv._id).subscribe({
          next: () => {
            this.chat.refreshUnread();
            this.loadConversations(false);
          },
          error: () => {}
        });
        this.scrollThread();
      },
      error: () => {
        this.loadingThread = false;
        this.notify.error('Failed to open conversation');
      }
    });
  }

  sendReply(): void {
    const text = this.reply.trim();
    if (!text || !this.selected || this.sending) return;
    this.sending = true;
    const clientId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.chat.noteOwnClientId(clientId);
    this.chat
      .sendMessage({
        conversationId: this.selected._id,
        message: text,
        clientId
      })
      .subscribe({
        next: (r: any) => {
          this.sending = false;
          this.reply = '';
          const msg = r.message || r;
          if (msg?._id && !this.messages.some((m) => m._id === msg._id)) {
            this.messages = [...this.messages, msg];
          }
          this.scrollThread();
          this.loadConversations(false);
        },
        error: (err: any) => {
          this.sending = false;
          this.notify.error(err?.error?.message || 'Failed to send reply');
        }
      });
  }

  setStatus(status: string): void {
    if (!this.selected) return;
    this.chat.updateStatus(this.selected._id, status).subscribe({
      next: (r: any) => {
        this.selected = { ...this.selected!, status: r.conversation?.status || status };
        this.notify.success(`Marked as ${status}`);
        this.loadConversations(false);
      },
      error: (err: any) => this.notify.error(err?.error?.message || 'Failed to update status')
    });
  }

  onReplyInput(): void {
    if (!this.selected) return;
    this.chat.emitTyping(this.selected._id, true);
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => {
      if (this.selected) this.chat.emitTyping(this.selected._id, false);
    }, 1200);
  }

  participantName(conv: ChatConversation): string {
    if (conv.customer?.name) return conv.customer.name;
    return conv.guestName || 'Guest';
  }

  participantContact(conv: ChatConversation): string {
    if (conv.customer) {
      return [conv.customer.email, conv.customer.phoneNumber].filter(Boolean).join(' · ');
    }
    return conv.guestEmail || 'Guest session';
  }

  statusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    if (status === 'resolved') return 'success';
    if (status === 'pending') return 'info';
    if (status === 'open') return 'warn';
    return 'secondary';
  }

  isAdminMessage(m: ChatMessage): boolean {
    return m.senderRole === 'admin';
  }

  formatTime(value?: string): string {
    if (!value) return '';
    return new Date(value).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private scrollThread(): void {
    setTimeout(() => {
      const el = this.thread?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 40);
  }
}
