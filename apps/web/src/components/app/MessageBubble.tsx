'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Avatar } from '@/components/ui/Avatar';
import { VoicePlayer } from './VoicePlayer';
import { cn, formatBytes, formatTime } from '@/lib/utils';
import { useChat } from '@/store/chat';
import { toast } from '@/components/ui/Toast';
import {
  IconCheck,
  IconCheckDouble,
  IconReply,
  IconCopy,
  IconTrash,
  IconSmile,
  IconDownload,
  IconFile,
  IconMore,
} from '@/components/ui/icons';
import type { Message } from '@/lib/types';

const QUICK_EMOJI = ['❤️', '😂', '👍', '🔥', '😮', '😢', '🙏'];

export function MessageBubble({
  message,
  mine,
  showAvatar,
  isGroup,
  onReply,
  onImageClick,
  peerOnlineRead,
}: {
  message: Message;
  mine: boolean;
  showAvatar: boolean;
  isGroup: boolean;
  onReply: (m: Message) => void;
  onImageClick: (url: string) => void;
  peerOnlineRead?: boolean;
}) {
  const { toggleReaction, deleteMessage } = useChat();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  if (message.type === 'SYSTEM') {
    return (
      <div className="flex justify-center my-3">
        <span className="text-xs text-zinc-500 bg-white/[0.04] rounded-full px-3 py-1">{message.content}</span>
      </div>
    );
  }

  const deleted = message.deletedForAll;
  const reactionEntries = Object.entries(message.reactions || {});
  const isRead = message.readBy && message.readBy.length > 0;

  const copy = () => {
    if (message.content) navigator.clipboard.writeText(message.content);
    toast('Copied to clipboard', 'success');
    setMenuOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn('group flex gap-2 px-2', mine ? 'flex-row-reverse' : 'flex-row')}
    >
      {!mine && isGroup ? (
        <div className="w-8 shrink-0 self-end">
          {showAvatar && <Avatar name={message.sender?.displayName || '?'} src={message.sender?.avatarUrl} accent={message.sender?.accentColor} size={32} />}
        </div>
      ) : null}

      <div className={cn('max-w-[78%] sm:max-w-[68%] flex flex-col', mine ? 'items-end' : 'items-start')}>
        {!mine && isGroup && showAvatar && (
          <span className="text-xs font-medium text-brand-300 mb-0.5 px-1" style={{ color: message.sender?.accentColor || undefined }}>
            {message.sender?.displayName}
          </span>
        )}

        <div className={cn('relative flex items-center gap-1.5', mine ? 'flex-row-reverse' : 'flex-row')}>
          {/* hover actions */}
          {!deleted && (
            <div className={cn('opacity-0 group-hover:opacity-100 transition flex items-center gap-0.5', mine ? 'flex-row-reverse' : '')}>
              <button onClick={() => setShowEmoji((v) => !v)} className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400">
                <IconSmile width={16} height={16} />
              </button>
              <button onClick={() => onReply(message)} className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400">
                <IconReply width={16} height={16} />
              </button>
              <button onClick={() => setMenuOpen((v) => !v)} className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400">
                <IconMore width={16} height={16} />
              </button>
            </div>
          )}

          <div
            className={cn(
              'relative rounded-2xl px-3.5 py-2.5 text-sm break-words',
              mine
                ? 'bg-brand-600 text-white rounded-br-md shadow-[0_8px_24px_-16px_rgba(108,92,245,0.8)]'
                : 'bg-surface-3 text-zinc-100 rounded-bl-md',
              deleted && 'italic opacity-70',
            )}
          >
            {/* reply quote */}
            {message.replyTo && !deleted && (
              <div className={cn('mb-1.5 pl-2 border-l-2 text-xs rounded', mine ? 'border-white/40 text-white/80' : 'border-brand-400 text-zinc-400')}>
                {message.replyTo.content || (message.replyTo.type === 'IMAGE' ? '📷 Photo' : message.replyTo.type === 'VOICE' ? '🎤 Voice' : 'Attachment')}
              </div>
            )}

            {deleted ? (
              <span>This message was deleted</span>
            ) : (
              <>
                {/* attachments */}
                {message.attachments?.map((a) => (
                  <div key={a.id || a.url} className="mb-1.5">
                    {a.kind === 'IMAGE' && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.url}
                        alt={a.fileName}
                        onClick={() => onImageClick(a.url)}
                        className="rounded-xl max-w-full max-h-72 object-cover cursor-zoom-in"
                      />
                    )}
                    {a.kind === 'VOICE' && <VoicePlayer url={a.url} duration={a.durationSec} waveform={a.waveform} mine={mine} />}
                    {a.kind === 'FILE' && (
                      <a href={a.url} target="_blank" rel="noreferrer" className={cn('flex items-center gap-3 rounded-xl p-2.5 min-w-[200px]', mine ? 'bg-white/15' : 'bg-white/[0.04]')}>
                        <span className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', mine ? 'bg-white/20' : 'bg-brand-500/20 text-brand-300')}>
                          <IconFile width={18} height={18} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{a.fileName}</span>
                          <span className={cn('block text-xs', mine ? 'text-white/70' : 'text-zinc-500')}>{formatBytes(a.sizeBytes)}</span>
                        </span>
                        <IconDownload width={16} height={16} className={mine ? 'text-white/80' : 'text-zinc-400'} />
                      </a>
                    )}
                  </div>
                ))}

                {message.content && <span className="whitespace-pre-wrap">{message.content}</span>}

                <span className={cn('inline-flex items-center gap-1 ml-2 align-bottom text-[10px] float-right mt-1', mine ? 'text-white/70' : 'text-zinc-500')}>
                  {message.editedAt && <span className="italic">edited</span>}
                  {formatTime(message.createdAt)}
                  {mine && !message.pending && (isRead ? <IconCheckDouble width={14} height={14} className="text-sky-300" /> : <IconCheck width={13} height={13} />)}
                  {message.pending && <span className="opacity-60">·</span>}
                  {message.failed && <span className="text-rose-200">failed</span>}
                </span>
              </>
            )}

            {/* emoji picker */}
            {showEmoji && (
              <div className={cn('absolute z-20 -top-11 glass rounded-full px-2 py-1.5 flex gap-1 shadow-panel', mine ? 'right-0' : 'left-0')}>
                {QUICK_EMOJI.map((e) => (
                  <button
                    key={e}
                    onClick={() => {
                      toggleReaction(message.id, e);
                      setShowEmoji(false);
                    }}
                    className="text-lg hover:scale-125 transition"
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}

            {/* context menu */}
            {menuOpen && (
              <div className={cn('absolute z-20 top-8 glass rounded-xl py-1 shadow-panel min-w-[160px]', mine ? 'right-0' : 'left-0')}>
                <button onClick={copy} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-200 hover:bg-white/5">
                  <IconCopy width={15} height={15} /> Copy
                </button>
                <button onClick={() => { onReply(message); setMenuOpen(false); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-200 hover:bg-white/5">
                  <IconReply width={15} height={15} /> Reply
                </button>
                <button onClick={() => { deleteMessage(message.id, 'me'); setMenuOpen(false); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-200 hover:bg-white/5">
                  <IconTrash width={15} height={15} /> Delete for me
                </button>
                {mine && (
                  <button onClick={() => { deleteMessage(message.id, 'everyone'); setMenuOpen(false); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/10">
                    <IconTrash width={15} height={15} /> Delete for everyone
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* reactions */}
        {reactionEntries.length > 0 && (
          <div className={cn('flex flex-wrap gap-1 mt-1', mine ? 'justify-end' : 'justify-start')}>
            {reactionEntries.map(([emoji, data]) => (
              <button
                key={emoji}
                onClick={() => toggleReaction(message.id, emoji)}
                className={cn(
                  'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs border transition',
                  data.mine ? 'bg-brand-500/20 border-brand-500/40 text-brand-200' : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10',
                )}
              >
                <span>{emoji}</span>
                <span className="font-medium">{data.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
