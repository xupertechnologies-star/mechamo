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
}

const CUSTOMER_PROMPTS = [
  'My brakes squeak when slowing down — what should I book?',
  'How do I scan both sides of my Registration Card?',
  'What is included in a Periodic 60-Point Service?',
  'How are bookings, accounts, and data managed in Mechapro?',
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
              <span className="text-[#FF7A00] mt-[2px] shrink-0" aria-hidden="true">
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
              <span className="font-mono-tech text-[11px] text-[#FF7A00] mt-[2px] shrink-0 tabular-nums">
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

  const sendMessage = async (rawText?: string) => {
    const content = (rawText ?? inputValue).trim();
    if (!content || isStreaming) return;

    setErrorMsg('');
    setLastFailedPrompt('');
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
        headers: { 'Content-Type': 'application/json' },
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
        throw new Error(
          errData.error || 'Could not reach the Mechapro Assistant. Please try again.'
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
          data-testid="mechapro-chat-launcher"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black text-xs font-bold shadow-xl border border-[#FF9B3D] inline-flex items-center gap-2 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 min-h-[44px] whitespace-nowrap"
          aria-label="Open Mechapro Assistant chat"
        >
          <MessageSquare size={16} className="shrink-0" />
          <span>Mechapro Assistant</span>
        </button>
      )}

      {/* Multi-Turn Chat Panel */}
      {isOpen && (
        <aside
          data-testid="mechapro-chat-panel"
          aria-label="Mechapro Assistant chat"
          className="fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-24px)] sm:w-[410px] h-[min(600px,calc(100vh-32px))] bg-[#111111] border border-[#2E2E2E] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#0D0D0D] border-b border-[#242424] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 bg-[#22160A] border border-[#FF7A00]/50 text-[#FF7A00] grid place-items-center shrink-0">
                <Wrench size={15} />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-white tracking-wide truncate">
                  Mechapro Assistant
                </h2>
                <p className="text-[11px] font-mono-tech text-[#888888] truncate">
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
                  className="p-2 text-[#888888] hover:text-white cursor-pointer transition-colors"
                  title="New conversation"
                  aria-label="Start new conversation"
                >
                  <RotateCcw size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 text-[#888888] hover:text-white cursor-pointer transition-colors"
                title="Close chat"
                aria-label="Close Mechapro Assistant"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#0F0F0F]">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="p-3.5 bg-[#151515] border border-[#262626] space-y-1.5">
                  <p className="text-xs font-semibold text-white">
                    How can I help with your vehicle or booking today?
                  </p>
                  <p className="text-xs text-[#999999] leading-relaxed">
                    {appMode === 'agent'
                      ? 'Ask about troubleshooting vehicle symptoms, preparing itemized estimates, managing bookings, or adding catalog data.'
                      : 'Describe a vehicle symptom, ask about periodic service packages, RC card scanning, spare parts, or booking status.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="block text-[11px] font-mono-tech text-[#777777]">
                    Suggested questions
                  </span>
                  <div className="space-y-1.5">
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="w-full text-left px-3 py-2.5 bg-[#161616] hover:bg-[#1E1E1E] border border-[#282828] hover:border-[#FF7A00]/60 text-xs text-[#D4D4D4] hover:text-white transition-colors cursor-pointer leading-snug"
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
                          ? 'bg-[#22160A] border-[#4A2C10] text-white'
                          : 'bg-[#161616] border-[#262626] text-[#E8E8E8]'
                      }`}
                    >
                      {isWaitingForFirstToken ? (
                        <div className="flex items-center gap-2 text-xs text-[#AAAAAA] py-0.5">
                          <Loader2 size={14} className="animate-spin text-[#FF7A00]" />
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
              <div className="p-3 bg-[#24120A] border border-[#FF7A00]/60 text-xs text-[#FFB366] space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle size={15} className="text-[#FF7A00] shrink-0 mt-0.5" />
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
            className="p-3 bg-[#0D0D0D] border-t border-[#242424] shrink-0"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                data-testid="mechapro-chat-input"
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about symptoms, bookings, or parts..."
                disabled={isStreaming}
                className="flex-1 resize-none bg-[#161616] border border-[#2C2C2C] focus:border-[#FF7A00] text-white placeholder-[#777777] px-3 py-2.5 text-xs outline-none max-h-28 min-h-[42px] leading-snug"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="px-3.5 py-2.5 bg-[#242424] hover:bg-[#303030] border border-[#444444] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[42px] shrink-0 whitespace-nowrap"
                  aria-label="Stop response"
                >
                  <Square size={12} className="fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  data-testid="mechapro-chat-send"
                  disabled={!inputValue.trim()}
                  className="px-3.5 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] disabled:opacity-40 text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer min-h-[42px] shrink-0 whitespace-nowrap transition-colors"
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
