import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MessageSquare,
  Send,
  X,
  RotateCcw,
  Loader2,
  AlertCircle,
  Square,
  Wrench,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { getFreshIdToken } from '../lib/firebase';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

interface MechaproChatbotProps {
  appMode: 'customer' | 'agent';
  activeTab: string;
  bookingsCount: number;
  customerSignedIn: boolean;
  staffSignedIn: boolean;
  onRequireSignIn?: () => void;
}

const CUSTOMER_PROMPTS = [
  'My brakes squeak when slowing down — what should I book?',
  'How do I scan both sides of my Registration Card?',
  'What is included in a Periodic 60-Point Service?',
  'How are bookings, accounts, and data managed in Mechamo?',
];

const AGENT_PROMPTS = [
  'How are bookings, uploads, and staff access managed?',
  'Diagnostic checklist for a 4-wheeler AC not cooling',
  'How do I add new vehicle models or spare parts?',
  'Steps to calibrate an itemized repair estimate',
];

function formatTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Safely renders lightweight structured text (paragraphs, bullet lines, and **bold** inline segments)
 * purely through React nodes without raw HTML injection.
 */
function FormattedMessageText({ text }: { text: string }) {
  const renderInlineBold = (line: string, keyPrefix: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
    });
  };

  const lines = text.split('\n');

  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed break-words">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }

        const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="text-[#F5A623] mt-[2px] shrink-0" aria-hidden="true">
                •
              </span>
              <span>{renderInlineBold(bulletMatch[1], `b-${idx}`)}</span>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="font-mono-tech text-[11px] text-[#F5A623] mt-[2px] shrink-0 tabular-nums">
                {numberedMatch[1]}
              </span>
              <span>{renderInlineBold(numberedMatch[2], `n-${idx}`)}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineBold(line, `p-${idx}`)}</p>;
      })}
    </div>
  );
}

export function MechaproChatbot({
  appMode,
  activeTab,
  bookingsCount,
  customerSignedIn,
  staffSignedIn,
  onRequireSignIn,
}: MechaproChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');

  const threadEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const scrollToBottom = useCallback(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      const timer = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, scrollToBottom]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, scrollToBottom]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const resetChat = () => {
    stopGeneration();
    setMessages([]);
    setErrorMsg('');
    setLastFailedPrompt('');
    setInputValue('');
  };

  const isSignedIn = customerSignedIn || staffSignedIn;

  const sendMessage = async (rawText?: string) => {
    const content = (rawText ?? inputValue).trim();
    if (!content || isStreaming) return;

    setErrorMsg('');
    setLastFailedPrompt('');

    const idToken = await getFreshIdToken();
    if (!isSignedIn || !idToken) {
      setErrorMsg('Please sign in to use Mechamo Assistant.');
      return;
    }

    if (!rawText) {
      setInputValue('');
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: content,
      timestamp: formatTime(),
    };

    const assistantId = `model-${Date.now() + 1}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantId,
      role: 'model',
      text: '',
      timestamp: formatTime(),
    };

    // Snapshot previous history before appending current turn
    const historyPayload = messages
      .filter((m) => m.text.trim().length > 0)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          message: content,
          history: historyPayload,
          context: {
            appMode,
            activeTab,
            bookingsCount,
            customerSignedIn,
            staffSignedIn,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        if (response.status === 401) {
          throw new Error('Please sign in again to use Mechamo Assistant.');
        }
        if (response.status === 429) {
          throw new Error(
            errData.error || 'Chat usage limit reached. Please wait a bit before trying again.'
          );
        }
        throw new Error(
          errData.error || 'Could not reach the Mechamo Assistant. Please try again.'
        );
      }

      if (!response.body) {
        throw new Error('Streaming response unavailable. Please try again.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const eventChunk of events) {
          const line = eventChunk
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;

          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          const parsed = JSON.parse(jsonStr) as {
            text?: string;
            done?: boolean;
            error?: string;
          };

          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (parsed.text) {
            accumulatedText += parsed.text;
            const snapshot = accumulatedText;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: snapshot } : m))
            );
          }
        }
      }

      if (!accumulatedText.trim()) {
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        throw new Error('No response was returned. Please try asking again.');
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.filter((m) => !(m.id === assistantId && !m.text.trim()))
        );
      } else {
        const errMessage =
          err instanceof Error
            ? err.message
            : 'Unable to send message. Please try again.';
        setMessages((prev) =>
          prev.filter((m) => !(m.id === assistantId && !m.text.trim()))
        );
        setErrorMsg(errMessage);
        setLastFailedPrompt(content);
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const starterPrompts = appMode === 'agent' ? AGENT_PROMPTS : CUSTOMER_PROMPTS;

  return (
    <>
      {/* Compact Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          data-testid="mechamo-chat-launcher"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 bg-[#F5A623] hover:bg-[#E09619] text-black text-xs font-bold shadow-xl border border-[#FBBF24] inline-flex items-center gap-2 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 min-h-[44px] whitespace-nowrap"
          aria-label="Open Mechamo Assistant chat"
        >
          <span className="bg-black px-1 py-0.5 rounded-xs inline-flex items-center justify-center shrink-0">
            <BrandLogo size="xs" />
          </span>
          <span>Mechamo Assistant</span>
        </button>
      )}

      {/* Multi-Turn Chat Panel */}
      {isOpen && (
        <aside
          data-testid="mechamo-chat-panel"
          aria-label="Mechamo Assistant chat"
          className="fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-24px)] sm:w-[410px] h-[min(600px,calc(100vh-32px))] bg-[#14161A] border border-[#313744] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#101216] border-b border-[#252932] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="xs" />
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-white tracking-wide truncate">
                  Mechamo Assistant
                </h2>
                <p className="text-[11px] font-mono-tech text-[#8E96A4] truncate">
                  {appMode === 'agent'
                    ? 'Field Ops & Diagnostics Support'
                    : 'Vehicle Diagnostics & Booking Help'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={resetChat}
                  className="p-2 text-[#8E96A4] hover:text-white cursor-pointer transition-colors"
                  title="New conversation"
                  aria-label="Start new conversation"
                >
                  <RotateCcw size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 text-[#8E96A4] hover:text-white cursor-pointer transition-colors"
                title="Close chat"
                aria-label="Close Mechamo Assistant"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#111317]">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="p-3.5 bg-[#191C22] border border-[#262B34] space-y-1.5">
                  <p className="text-xs font-semibold text-white">
                    How can I help with your vehicle or booking today?
                  </p>
                  <p className="text-xs text-[#A1A7B3] leading-relaxed">
                    {appMode === 'agent'
                      ? 'Ask about troubleshooting vehicle symptoms, preparing itemized estimates, managing bookings, or adding catalog data.'
                      : 'Describe a vehicle symptom, ask about periodic service packages, RC card scanning, spare parts, or booking status.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="block text-[11px] font-mono-tech text-[#7C8594]">
                    Suggested questions
                  </span>
                  <div className="space-y-1.5">
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="w-full text-left px-3 py-2.5 bg-[#1A1D23] hover:bg-[#21252E] border border-[#2B303A] hover:border-[#F5A623]/60 text-xs text-[#D4D4D4] hover:text-white transition-colors cursor-pointer leading-snug"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isWaitingForFirstToken = !isUser && !msg.text && isStreaming;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] px-3.5 py-2.5 border ${
                        isUser
                          ? 'bg-[#1F190E] border-[#4A2C10] text-white'
                          : 'bg-[#1A1D23] border-[#262B34] text-[#E8E8E8]'
                      }`}
                    >
                      {isWaitingForFirstToken ? (
                        <div className="flex items-center gap-2 text-xs text-[#B0B7C3] py-0.5">
                          <Loader2 size={14} className="animate-spin text-[#F5A623]" />
                          <span>Thinking...</span>
                        </div>
                      ) : (
                        <FormattedMessageText text={msg.text} />
                      )}
                    </div>
                    <span className="mt-1 text-[10px] font-mono-tech text-[#666666] tabular-nums">
                      {isUser ? 'You' : 'Assistant'} · {msg.timestamp}
                    </span>
                  </div>
                );
              })
            )}

            {/* Inline Error State with Retry */}
            {errorMsg && (
              <div className="p-3 bg-[#24120A] border border-[#F5A623]/60 text-xs text-[#FFB366] space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle size={15} className="text-[#F5A623] shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(lastFailedPrompt)}
                    className="text-xs font-semibold text-white underline underline-offset-2 cursor-pointer"
                  >
                    Retry last message
                  </button>
                )}
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Composer Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-3 bg-[#101216] border-t border-[#252932] shrink-0"
          >
            {!isSignedIn && (
              <div className="mb-2.5 p-2.5 bg-[#1B160D] border border-[#F5A623]/40 flex items-center justify-between gap-2 text-[11px] text-[#E5B85B]">
                <span>Sign in required to chat (limit: 30/day).</span>
                {onRequireSignIn && (
                  <button
                    type="button"
                    onClick={() => onRequireSignIn()}
                    className="px-2.5 py-1 bg-[#F5A623] text-black font-bold uppercase tracking-wider shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                )}
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                data-testid="mechamo-chat-input"
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isSignedIn
                    ? 'Ask about symptoms, bookings, or parts...'
                    : 'Sign in to ask Mechamo Assistant...'
                }
                disabled={isStreaming || !isSignedIn}
                maxLength={2000}
                className="flex-1 resize-none bg-[#1A1D23] border border-[#2F3540] focus:border-[#F5A623] disabled:opacity-50 text-white placeholder-[#7C8594] px-3 py-2.5 text-xs outline-none max-h-28 min-h-[42px] leading-snug"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="px-3.5 py-2.5 bg-[#252932] hover:bg-[#333946] border border-[#4A5263] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[42px] shrink-0 whitespace-nowrap"
                  aria-label="Stop response"
                >
                  <Square size={12} className="fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  data-testid="mechamo-chat-send"
                  disabled={!inputValue.trim()}
                  className="px-3.5 py-2.5 bg-[#F5A623] hover:bg-[#E09619] disabled:opacity-40 text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer min-h-[42px] shrink-0 whitespace-nowrap transition-colors"
                  aria-label="Send message"
                >
                  <Send size={14} />
                  <span>Send</span>
                </button>
              )}
            </div>
          </form>
        </aside>
      )}
    </>
  );
}
