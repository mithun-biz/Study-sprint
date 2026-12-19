import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  IconBrain,
  IconChevronDown,
  IconChevronUp,
  IconClockPlay,
  IconPlus,
  IconRefresh,
  IconSend,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import { ExamItem, SessionModalPrefill, StudySession, UserSettings } from '../types/fovea';
import { computeRevisionPriorities } from '../utils/analytics';
import { playSoundEffect } from '../utils/audio';
import { getTodayLocal } from '../utils/dateUtils';
import { triggerHaptic } from '../utils/haptics';
import { generateStudyBotReply, StudyBotAction, StudyBotContext } from '../utils/studyBot';
import { ThemeIcon } from './ThemeIcon';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  highlights?: string[];
  action?: StudyBotAction;
}

interface FloatingStudyBotProps {
  sessions: StudySession[];
  exams: ExamItem[];
  checkInDates: string[];
  settings: UserSettings;
  tourHighlight?: boolean;
  onOpenLogModal: (prefill?: SessionModalPrefill) => void;
  onNavigateFocus: () => void;
}

const COMPACT_PROMPTS: string[] = [
  'Plan a 60 min session',
  'Which subject is my weakest?',
  'When am I most productive?',
  'Give me a weekly summary',
];

const WELCOME_MSG: ChatMessage = {
  id: 'welcome',
  sender: 'bot',
  text: 'Ask me for a timed study plan, subject comparisons, study habits, weakest topics, or exam pace.',
};

export function FloatingStudyBot({
  sessions,
  exams,
  checkInDates,
  settings,
  tourHighlight = false,
  onOpenLogModal,
  onNavigateFocus,
}: FloatingStudyBotProps) {
  const todayStr = getTodayLocal();
  const priorities = useMemo(
    () => computeRevisionPriorities(sessions, exams, todayStr),
    [sessions, exams, todayStr]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [showPriorities, setShowPriorities] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [botContext, setBotContext] = useState<StudyBotContext>({});
  const [quickPrompts, setQuickPrompts] = useState<string[]>(COMPACT_PROMPTS);
  const [input, setInput] = useState('');

  const feedRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // Focus input immediately on desktop pointer devices without forcing mobile soft keyboard open
    let focusTimer: number | null = null;
    if (window.matchMedia?.('(pointer: fine)').matches) {
      focusTimer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    }

    // Scroll to newest message whenever opened or priorities expand
    const scrollTimer = window.setTimeout(() => {
      if (feedRef.current) {
        feedRef.current.scrollTop = feedRef.current.scrollHeight;
      }
    }, 30);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (focusTimer) window.clearTimeout(focusTimer);
      window.clearTimeout(scrollTimer);
    };
  }, [isOpen, showPriorities]);

  const toggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (settings.soundEnabled && settings.uiSoundsEnabled) {
      playSoundEffect('toggle');
    }
    if (settings.hapticsEnabled) {
      triggerHaptic('toggle', true);
    }
  };

  const askQuestion = (promptText: string) => {
    const clean = promptText.trim();
    if (!clean) return;

    const reply = generateStudyBotReply(
      clean,
      sessions,
      exams,
      settings,
      todayStr,
      checkInDates,
      botContext
    );
    if (reply.nextContext) {
      setBotContext(reply.nextContext);
    }
    if (reply.suggestions && reply.suggestions.length > 0) {
      setQuickPrompts(reply.suggestions);
    }

    if (settings.soundEnabled && settings.uiSoundsEnabled) {
      playSoundEffect('bot');
    }
    if (settings.hapticsEnabled) {
      triggerHaptic('tick', true);
    }

    const nowId = String(Date.now());
    setMessages((prev) => [
      ...prev,
      { id: `u-${nowId}`, sender: 'user', text: clean },
      {
        id: `b-${nowId}`,
        sender: 'bot',
        text: reply.text,
        highlights: reply.highlights,
        action: reply.action,
      },
    ]);
    setInput('');
    window.setTimeout(() => {
      feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askQuestion(input);
  };

  const topPriority = priorities[0];

  return (
    <>
      {/* Expandable Floating StudyBot Panel */}
      {isOpen && (
        <section
          id="floating-studybot-panel"
          role="dialog"
          aria-label="StudyBot offline assistant"
          className="fovea-elevated fovea-bot-panel-enter fixed right-4 bottom-[138px] z-40 flex h-[min(540px,calc(100dvh-204px))] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden lg:right-6 lg:bottom-[92px] lg:h-[min(580px,calc(100dvh-132px))]"
          style={{
            border: '1px solid var(--border-strong)',
            boxShadow: '0 22px 48px -14px rgba(15, 23, 42, 0.28), var(--card-shadow)',
          }}
        >
          {/* Compact Panel Header */}
          <header
            className="flex shrink-0 items-center justify-between gap-2 px-4 py-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--primary-soft)' }}
              >
                <ThemeIcon icon={IconBrain} size={18} tone="primary" duotone />
              </div>
              <div className="min-w-0">
                <h2 className="font-display truncate text-sm font-bold leading-tight">
                  StudyBot
                </h2>
                <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Offline assistant
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([WELCOME_MSG]);
                    setBotContext({});
                    setQuickPrompts(COMPACT_PROMPTS);
                  }}
                  aria-label="Reset StudyBot chat"
                  title="Reset chat"
                  className="fovea-control fovea-focus-ring inline-flex h-8 items-center gap-1 px-2.5 text-[11px] font-medium whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <ThemeIcon icon={IconRefresh} size={13} tone="muted" />
                  Reset
                </button>
              )}

              {priorities.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPriorities((v) => !v)}
                  aria-expanded={showPriorities}
                  aria-label={`Toggle revision priorities (${priorities.length})`}
                  className="fovea-control fovea-focus-ring inline-flex h-8 items-center gap-1 px-2.5 text-[11px] font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: showPriorities ? 'var(--tertiary-soft)' : 'var(--bg-canvas)',
                    color: showPriorities ? 'var(--tertiary)' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <ThemeIcon
                    icon={IconSparkles}
                    size={13}
                    tone={showPriorities ? 'tertiary' : 'muted'}
                  />
                  <span>{priorities.length}</span>
                  <ThemeIcon
                    icon={showPriorities ? IconChevronUp : IconChevronDown}
                    size={12}
                    tone={showPriorities ? 'tertiary' : 'muted'}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimize StudyBot"
                className="fovea-control fovea-focus-ring flex h-8 w-8 items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ThemeIcon icon={IconX} size={15} tone="muted" />
              </button>
            </div>
          </header>

          {/* Compact #1 Priority Bar */}
          {topPriority && (
            <div
              aria-label="Revision priority summary"
              className="shrink-0 px-3.5 py-2.5"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 flex-1 truncate text-xs">
                  <span
                    className="font-mono-num mr-1.5 text-[11px] font-bold"
                    style={{ color: 'var(--tertiary)' }}
                  >
                    #1 Focus
                  </span>
                  <strong className="font-display font-bold">{topPriority.subject}</strong>
                  {topPriority.weakestTopic ? (
                    <span style={{ color: 'var(--text-muted)' }}> · {topPriority.weakestTopic}</span>
                  ) : null}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenLogModal({
                      subject: topPriority.subject,
                      topic: topPriority.weakestTopic,
                    });
                  }}
                  className="fovea-control fovea-focus-ring inline-flex h-7 shrink-0 items-center gap-1 px-2.5 text-[11px] font-semibold whitespace-nowrap"
                  style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                >
                  <ThemeIcon icon={IconPlus} size={12} tone="primary" />
                  Log
                </button>
              </div>

              {showPriorities && priorities.length > 1 && (
                <ol
                  className="mt-2 max-h-24 space-y-1.5 overflow-y-auto pt-2"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  {priorities.map((item, idx) => (
                    <li
                      key={item.subject}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="flex min-w-0 flex-1 items-center">
                        <span
                          className="font-mono-num mr-1.5 shrink-0 font-bold"
                          style={{ color: idx === 0 ? 'var(--tertiary)' : 'var(--primary)' }}
                        >
                          #{idx + 1}
                        </span>
                        <span className="font-display shrink-0 font-semibold">{item.subject}</span>
                        <span className="ml-1.5 truncate" style={{ color: 'var(--text-muted)' }}>
                          · {item.reason}
                        </span>
                      </div>
                      <span
                        className="font-mono-num shrink-0 font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {item.priorityScore}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {/* Chat Messages */}
          <div ref={feedRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`fovea-msg-enter flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className="max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed"
                  style={{
                    backgroundColor:
                      msg.sender === 'user' ? 'var(--primary)' : 'var(--bg-canvas)',
                    color: msg.sender === 'user' ? 'var(--on-primary)' : 'var(--text-primary)',
                    border: msg.sender === 'bot' ? '1px solid var(--border-subtle)' : 'none',
                  }}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>
                  {msg.highlights && msg.highlights.length > 0 && (
                    <div
                      className="font-mono-num mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-1.5 text-[11px] font-medium"
                      style={{
                        borderTop: '1px solid var(--border-subtle)',
                        color: 'var(--secondary)',
                      }}
                    >
                      {msg.highlights.map((h, i) => (
                        <span key={h}>
                          {i > 0 ? '· ' : ''}
                          {h}
                        </span>
                      ))}
                    </div>
                  )}
                  {msg.action && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          if (msg.action?.type === 'start_focus') {
                            onNavigateFocus();
                          } else {
                            onOpenLogModal({
                              subject: msg.action?.subject,
                              topic: msg.action?.topic,
                              minutes: msg.action?.minutes,
                            });
                          }
                        }}
                        className="fovea-control fovea-focus-ring inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor:
                            msg.action.type === 'start_focus'
                              ? 'var(--secondary-soft)'
                              : 'var(--primary-soft)',
                          color:
                            msg.action.type === 'start_focus'
                              ? 'var(--secondary)'
                              : 'var(--primary)',
                        }}
                      >
                        <ThemeIcon
                          icon={msg.action.type === 'start_focus' ? IconClockPlay : IconPlus}
                          size={13}
                          tone={msg.action.type === 'start_focus' ? 'secondary' : 'primary'}
                        />
                        {msg.action.label}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Single-Row Quick Prompts */}
          <div
            className="minutes-wheel flex shrink-0 items-center gap-1.5 overflow-x-auto px-3.5 py-2"
            style={{ borderTop: '1px solid var(--border-subtle)' }}
          >
            {quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="fovea-control fovea-focus-ring shrink-0 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap hover:-translate-y-0.5"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex shrink-0 items-center gap-2 px-3.5 py-2.5"
            style={{
              borderTop: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
            }}
          >
            <label htmlFor="studybot-question-input" className="sr-only">
              Ask StudyBot a question
            </label>
            <input
              ref={inputRef}
              id="studybot-question-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask StudyBot..."
              className="fovea-input h-10 min-w-0 flex-1 px-3 text-[13px]"
            />
            <button
              type="submit"
              aria-label="Send question to StudyBot"
              className="fovea-control fovea-focus-ring group inline-flex h-10 shrink-0 items-center gap-1 px-3 text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
            >
              <span className="inline-flex transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ThemeIcon icon={IconSend} size={15} tone="on-primary" />
              </span>
              Send
            </button>
          </form>
        </section>
      )}

      {/* Floating StudyBot Icon Launcher */}
      <button
        type="button"
        data-testid="floating-studybot-launcher"
        onClick={toggleOpen}
        aria-label={isOpen ? 'Close StudyBot' : 'Open StudyBot'}
        aria-expanded={isOpen}
        aria-controls="floating-studybot-panel"
        className={`fovea-control fovea-focus-ring group fixed right-4 bottom-[74px] z-40 flex h-[52px] w-[52px] items-center justify-center rounded-2xl transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.04] lg:right-6 lg:bottom-6 lg:h-14 lg:w-14 ${
          tourHighlight ? 'scale-110' : ''
        }`}
        style={{
          backgroundColor: isOpen ? 'var(--bg-elevated)' : 'var(--primary)',
          color: isOpen ? 'var(--primary)' : 'var(--on-primary)',
          border: isOpen ? '1.5px solid var(--primary)' : '1px solid rgba(255,255,255,0.16)',
          boxShadow: tourHighlight
            ? '0 0 0 5px var(--secondary-soft), 0 0 0 2px var(--secondary), 0 14px 30px -10px color-mix(in srgb, var(--primary) 55%, rgba(15, 23, 42, 0.35))'
            : isOpen
              ? '0 10px 26px -10px rgba(15, 23, 42, 0.25), var(--card-shadow)'
              : '0 14px 30px -10px color-mix(in srgb, var(--primary) 55%, rgba(15, 23, 42, 0.35)), var(--card-shadow)',
        }}
      >
        <span
          className={`inline-flex transition-transform duration-200 ${
            isOpen ? 'rotate-90 scale-95' : 'group-hover:scale-110'
          }`}
        >
          <ThemeIcon
            icon={isOpen ? IconX : IconBrain}
            size={isOpen ? 22 : 25}
            tone={isOpen ? 'primary' : 'on-primary'}
            duotone={!isOpen}
          />
        </span>

        {/* Subtle status dot when closed and priority insight is available */}
        {!isOpen && topPriority && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full"
            style={{
              backgroundColor: 'var(--secondary)',
              border: '2px solid var(--bg-canvas)',
            }}
          />
        )}
      </button>
    </>
  );
}
