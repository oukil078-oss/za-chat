'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { IconClose, IconDownload } from '@/components/ui/icons';

export function Lightbox({ url, onClose }: { url: string | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {url && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <div className="absolute top-4 right-4 flex gap-2">
            <a href={url} download target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="w-10 h-10 rounded-full glass flex items-center justify-center text-white">
              <IconDownload width={18} height={18} />
            </a>
            <button onClick={onClose} className="w-10 h-10 rounded-full glass flex items-center justify-center text-white">
              <IconClose width={18} height={18} />
            </button>
          </div>
          <motion.img
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.9 }}
            src={url}
            alt="preview"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full rounded-lg object-contain"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
