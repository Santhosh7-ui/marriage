'use client';

import { motion, AnimatePresence } from 'framer-motion';
import styles from './GalleryPreview.module.scss';

interface GalleryPreviewProps {
  photoKey: string;
  title: string;
  date: string;
  totalPhotos: number;
  isAdmin?: boolean;
  onDownload?: (key: string) => void;
  onDelete?: (key: string) => void;
  onFavorite?: (key: string) => void;
}

export default function GalleryPreview({
  photoKey,
  title,
  totalPhotos,
  isAdmin = false,
  onDownload,
  onDelete,
  onFavorite,
}: GalleryPreviewProps) {
  const pillStyle: React.CSSProperties = {
    padding: '8px 14px',
    borderRadius: '999px',
    background: 'rgba(12, 12, 16, 0.72)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(212, 175, 55, 0.4)',
    color: '#fff',
    fontSize: '0.82rem',
    fontWeight: 500,
    cursor: 'pointer',
  };

  return (
    <div className={styles.container}>

      {/* Main Image View */}
      <div className={styles.maxWrap}>

        {/* The Big Selected Photo */}
        <div className={styles.photoCol}>
          <div className={styles.photoInner}>
            <AnimatePresence mode="wait">
              <motion.div
                key={photoKey}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.4 }}
                className={styles.photoCard}
              >
                <img
                  src={`/api/image?key=${encodeURIComponent(photoKey)}`}
                  alt={title}
                  className={styles.photo}
                  decoding="async"
                />

                {/* Photo Number Overlay */}
                <div className={styles.badge}>
                  {title} • {totalPhotos} Fotos
                </div>

                {/* Action Buttons: Download for Guests & Admin; Favorite + Delete for Admin only */}
                <div
                  style={{
                    position: 'absolute',
                    top: '14px',
                    right: '14px',
                    display: 'flex',
                    gap: '8px',
                    zIndex: 20,
                  }}
                >
                  {onDownload && (
                    <button
                      type="button"
                      style={pillStyle}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDownload(photoKey);
                      }}
                    >
                      ↓ Download
                    </button>
                  )}

                  {isAdmin && onFavorite && (
                    <button
                      type="button"
                      style={pillStyle}
                      onClick={(e) => {
                        e.stopPropagation();
                        onFavorite(photoKey);
                      }}
                    >
                      ♥ Favorite
                    </button>
                  )}

                  {isAdmin && onDelete && (
                    <button
                      type="button"
                      style={{ ...pillStyle, borderColor: 'rgba(255, 107, 107, 0.55)', color: '#ffb3b3' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(photoKey);
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

      </div>
    </div>
  );
}
