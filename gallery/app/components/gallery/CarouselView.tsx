'use client';

import { motion, AnimatePresence } from 'framer-motion';
import styles from './CarouselView.module.scss';

interface CarouselViewProps {
  photos: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  isAdmin?: boolean;
  onDownload?: (key: string) => void;
  onDelete?: (key: string) => void;
  onFavorite?: (key: string) => void;
}

export default function CarouselView({
  photos,
  selectedIndex,
  onSelect,
  isAdmin = false,
  onDownload,
  onDelete,
  onFavorite,
}: CarouselViewProps) {
  return (
    <div
      className={styles.container}
      style={{ perspective: '1200px' }}
    >
      <AnimatePresence>
        {photos.map((photoKey, index) => {
          // Calculate shortest path for circular carousel
          let diff = index - selectedIndex;
          const half = Math.floor(photos.length / 2);

          if (diff > half) diff -= photos.length;
          if (diff < -half) diff += photos.length;

          const absOffset = Math.abs(diff);

          if (absOffset > 4) return null;

          const isCenter = diff === 0;
          const direction = Math.sign(diff);

          const baseTranslateX = 220;
          const baseTranslateZ = -150;

          let x = 0;
          if (!isCenter) {
            x = direction * (baseTranslateX + (absOffset - 1) * 120);
          }

          const z = isCenter ? 0 : baseTranslateZ * absOffset;
          const rotateY = isCenter ? 0 : direction * -20;
          const opacity = isCenter ? 1 : Math.max(0, 1 - absOffset * 0.25);
          const zIndex = 100 - absOffset;

          return (
              <motion.div
                key={photoKey}
                className={styles.card}
                style={{
                  width: 'clamp(300px, 35vw, 460px)',
                  height: 'clamp(480px, 65vh, 760px)',
                  zIndex,
                  transformStyle: 'preserve-3d',
                }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ x, z, rotateY, opacity, scale: isCenter ? 1 : 0.95 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: 'tween', duration: 0.6, ease: [0.25, 0.1, 0.25, 1] }}
                onClick={() => onSelect(index)}
                drag={isCenter ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragEnd={(e, { offset }) => {
                  const swipe = offset.x;
                  if (swipe < -50) {
                    onSelect((index + 1) % photos.length);
                  } else if (swipe > 50) {
                    onSelect((index - 1 + photos.length) % photos.length);
                  }
                }}
              >
              {/* Dimmer overlay for inactive items */}
              {!isCenter && <div className={styles.dimmer} />}

              <img
                src={`/api/image?key=${encodeURIComponent(photoKey)}${absOffset > 1 ? '&thumb=true' : ''}`}
                alt={`Gallery photo ${index + 1}`}
                className={styles.photo}
                draggable={false}
                loading={absOffset <= 1 ? 'eager' : 'lazy'}
                decoding="async"
              />

              {/* Optional: Number Badge */}
              <div className={styles.numberBadge}>
                {index + 1} / {photos.length}
              </div>

              {/* Action Buttons on center card: Download for Guests & Admin; Favorite + Delete for Admin */}
              {isCenter && (
                <div
                  style={{
                    position: 'absolute',
                    top: '14px',
                    right: '14px',
                    display: 'flex',
                    gap: '6px',
                    zIndex: 25,
                  }}
                >
                  {onDownload && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDownload(photoKey);
                      }}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        background: 'rgba(12, 12, 16, 0.72)',
                        backdropFilter: 'blur(8px)',
                        border: '1px solid rgba(212, 175, 55, 0.45)',
                        color: '#fff',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                    >
                      ↓ Download
                    </button>
                  )}
                  {isAdmin && onFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFavorite(photoKey);
                      }}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '999px',
                        background: 'rgba(12, 12, 16, 0.72)',
                        backdropFilter: 'blur(8px)',
                        border: '1px solid rgba(212, 175, 55, 0.45)',
                        color: '#fff',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                    >
                      ♥
                    </button>
                  )}
                  {isAdmin && onDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(photoKey);
                      }}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '999px',
                        background: 'rgba(12, 12, 16, 0.72)',
                        backdropFilter: 'blur(8px)',
                        border: '1px solid rgba(255, 107, 107, 0.55)',
                        color: '#ffb3b3',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}

              {/* Details Overlay (Only active card) */}
              {isCenter && (
                <div className={styles.detailsOverlay}>
                  <p className={styles.detailsSubtitle}>
                    Santhosh &amp; Ambika
                  </p>
                </div>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Slider at the bottom */}
      <div className={styles.sliderWrap}>
        <input
          type="range"
          min={0}
          max={photos.length - 1}
          value={selectedIndex}
          onChange={(e) => onSelect(Number(e.target.value))}
          className={styles.slider}
        />
      </div>
    </div>
  );
}
