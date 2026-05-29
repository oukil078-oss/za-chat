'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useChat } from '@/store/chat';
import { uploadFile } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import { cn, formatDuration } from '@/lib/utils';
import { IconSend, IconPaperclip, IconMic, IconCamera, IconSmile, IconClose, IconTrash, IconReply } from '@/components/ui/icons';
import type { Message } from '@/lib/types';

const EMOJIS = ['😀', '😂', '😍', '😎', '🥳', '😢', '😡', '👍', '🙏', '🔥', '❤️', '🎉', '✨', '💯', '👀', '🤝', '🚀', '☕', '🌙', '⚡'];

export function Composer({
  conversationId,
  replyTo,
  onClearReply,
  enterToSend = true,
}: {
  conversationId: string;
  replyTo: Message | null;
  onClearReply: () => void;
  enterToSend?: boolean;
}) {
  const { sendMessage, startTyping, stopTyping } = useChat();
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const typingRef = useRef(false);

  // voice recording
  const [recording, setRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setText('');
    onClearReply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const autoGrow = () => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  };

  const handleTyping = () => {
    if (!typingRef.current) {
      typingRef.current = true;
      startTyping(conversationId);
    }
    clearTimeout((handleTyping as any)._t);
    (handleTyping as any)._t = setTimeout(() => {
      typingRef.current = false;
      stopTyping(conversationId);
    }, 1500);
  };

  const send = () => {
    const content = text.trim();
    if (!content) return;
    sendMessage(conversationId, { content, replyToId: replyTo?.id });
    setText('');
    onClearReply();
    typingRef.current = false;
    stopTyping(conversationId);
    requestAnimationFrame(autoGrow);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && enterToSend) {
      e.preventDefault();
      send();
    }
  };

  const doUpload = async (file: File) => {
    setUploading(true);
    try {
      const result = await uploadFile(file);
      sendMessage(conversationId, {
        type: result.kind,
        replyToId: replyTo?.id,
        attachments: [{ kind: result.kind, url: result.url, fileName: result.fileName, mimeType: result.mimeType, sizeBytes: result.sizeBytes }],
      });
      onClearReply();
    } catch (e: any) {
      toast(e?.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) doUpload(file);
    e.target.value = '';
  };

  // ---- voice recording ----
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '' });
      chunksRef.current = [];
      mr.ondataavailable = (ev) => ev.data.size > 0 && chunksRef.current.push(ev.data);
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
      setRecordTime(0);
      recordTimerRef.current = setInterval(() => setRecordTime((t) => t + 1), 1000);
    } catch {
      toast('Microphone permission denied', 'error');
    }
  };

  const stopRecording = (cancel = false) => {
    const mr = mediaRecorderRef.current;
    clearInterval(recordTimerRef.current);
    setRecording(false);
    if (!mr) return;
    mr.onstop = async () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (cancel) return;
      const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
      if (blob.size < 800) return;
      const duration = recordTime;
      setUploading(true);
      try {
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type });
        const result = await uploadFile(file);
        sendMessage(conversationId, {
          type: 'VOICE',
          attachments: [{ kind: 'VOICE', url: result.url, fileName: result.fileName, mimeType: result.mimeType, sizeBytes: result.sizeBytes, durationSec: duration }],
        });
      } catch (e: any) {
        toast(e?.message || 'Could not send voice note', 'error');
      } finally {
        setUploading(false);
      }
    };
    mr.stop();
  };

  return (
    <div className="px-3 pb-3 pt-2 border-t border-white/[0.06] bg-surface-1/80 backdrop-blur-xl">
      <AnimatePresence>
        {replyTo && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-lg bg-white/[0.04] border-l-2 border-brand-400">
              <IconReply width={15} height={15} className="text-brand-300 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-brand-300 font-medium">Replying to {replyTo.sender?.displayName || 'message'}</p>
                <p className="text-xs text-zinc-400 truncate">{replyTo.content || 'Attachment'}</p>
              </div>
              <button onClick={onClearReply} className="text-zinc-500 hover:text-zinc-300">
                <IconClose width={16} height={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {recording ? (
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-surface-2">
          <button onClick={() => stopRecording(true)} className="w-9 h-9 rounded-full bg-rose-500/15 text-rose-300 flex items-center justify-center">
            <IconTrash width={17} height={17} />
          </button>
          <div className="flex items-center gap-2 flex-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-sm text-zinc-300 font-mono">{formatDuration(recordTime)}</span>
            <span className="text-xs text-zinc-500">Recording…</span>
          </div>
          <button onClick={() => stopRecording(false)} className="w-10 h-10 rounded-full bg-brand-500 text-white flex items-center justify-center">
            <IconSend width={17} height={17} />
          </button>
        </div>
      ) : (
        <div className="relative flex items-end gap-2">
          <AnimatePresence>
            {showEmoji && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute bottom-14 left-0 glass rounded-2xl p-3 grid grid-cols-10 gap-1 shadow-panel z-20 w-[340px] max-w-[calc(100vw-2rem)]"
              >
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => {
                      setText((t) => t + e);
                      textRef.current?.focus();
                    }}
                    className="text-xl hover:scale-125 transition p-1"
                  >
                    {e}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center gap-0.5 pb-1">
            <button onClick={() => setShowEmoji((v) => !v)} className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400">
              <IconSmile width={20} height={20} />
            </button>
            <button onClick={() => fileRef.current?.click()} className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400" title="Attach">
              <IconPaperclip width={20} height={20} />
            </button>
            <button onClick={() => cameraRef.current?.click()} className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400" title="Camera">
              <IconCamera width={20} height={20} />
            </button>
          </div>

          <div className="flex-1 bg-surface-2 rounded-2xl border border-white/[0.06] focus-within:border-brand-500/40 transition">
            <textarea
              ref={textRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                autoGrow();
                handleTyping();
              }}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder="Type a message…"
              className="w-full bg-transparent resize-none px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none max-h-[140px]"
            />
          </div>

          {uploading ? (
            <button className="w-11 h-11 rounded-full bg-surface-2 flex items-center justify-center text-brand-300 shrink-0">
              <Spinner size={18} />
            </button>
          ) : text.trim() ? (
            <button onClick={send} className="w-11 h-11 rounded-full bg-brand-600 hover:bg-brand-500 flex items-center justify-center text-white shrink-0 transition active:scale-95">
              <IconSend width={18} height={18} />
            </button>
          ) : (
            <button onClick={startRecording} className="w-11 h-11 rounded-full bg-brand-600 hover:bg-brand-500 flex items-center justify-center text-white shrink-0 transition active:scale-95" title="Record voice">
              <IconMic width={19} height={19} />
            </button>
          )}

          <input ref={fileRef} type="file" hidden onChange={onFilePick} accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.zip" />
          <input ref={cameraRef} type="file" hidden onChange={onFilePick} accept="image/*" capture="environment" />
        </div>
      )}
    </div>
  );
}
